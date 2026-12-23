# Security and performance review — dsh-companion 0.1.0

Scope: `index.js`, dynamic `companion-<id>` presets, `companion_start_task` / `companion_manage`, the `/dsh-companion` HTTP route, profile store, chat/task session orchestration, and whisper generation. Reviewed against DSH 0.3.0-rc.4 on 2026-12-23.

## Checks

### HTTP boundary

- Unauthenticated request to the local DSH web port: `POST /dsh-companion` with `{"action":"health"}` returned **401 Unauthorized**. The route relies on DSH web auth and binds no separate listener.
- `POST` only (other methods 405); `Content-Type: application/json` required (otherwise 415); body capped at 1 MiB; JSON parse errors return 400 without stack traces.
- Error responses carry only `error` and a stable `code`, not internals. `Cache-Control: no-store` is set.

### Tool least privilege

- The dynamic companion preset uses `@deepseek-ai/dsh-tool-registry-native` with an explicit allowlist. It contains only `companion_start_task` and the Memory Book read/write/affect tools. Web, shell, file, and `companion_manage` are excluded.
- `companion_start_task` previously accepted model-supplied `preset` and `cwd`. A companion could then ask for a more privileged preset or an arbitrary directory. The tool schema no longer has those fields: it uses the user-configured `taskPreset` and profile `cwd`, with the calling session cwd as fallback. The trusted HTTP/management port may still set them after user configuration.
- `companion_manage` mirrors the trusted action port but is not in `COMPANION_CHAT_TOOLS`; a companion chat cannot call it. A standard unrestricted Host agent can call it (as it can call shell/file tools); avoid installing the bundle where untrusted principals can drive such agents.
- Dynamic presets are registered through `agentPresets.register` with `complete` persona text and the allowlist. Duplicate/colliding preset ids fail closed rather than overwrite one.

### Whisper

- One-shot `ctx.llm.stream` call only; no tool definitions are passed and no Memory Book write is performed.
- Context is clipped to 4000 characters; generated text is trimmed and clipped to 20–400 characters; max output tokens are capped at 512.
- `whisper.minIntervalMs` now defaults to 60000 ms (previous default 0). Calls are also serialized by one global gate, so concurrent callers cannot bypass the cooldown or burst the provider. The cooldown is in memory and resets on Host restart (not a persistent scheduler).
- Caller-supplied context is untrusted background data; it cannot grant tool capabilities because none are attached.

### State and input validation

- Companion id: `[a-z0-9][a-z0-9-]{0,23}`. Task preset: lowercase preset slug; text fields and contexts have explicit caps (persona/instructions 8000, task 20000, chat 16000, title 120, cwd 1024, description 500). No id/path traversal accepted.
- Task records store metadata only (no prompt body), capped at 200 entries. Prompt text stays in DSH session storage, governed by DSH.
- Store writes are serialized in-process and use a temp file plus rename; temporary files are removed on failure. On POSIX, the directory is created 0700 and files 0600 (best effort; Windows uses user profile ACLs).
- Unreadable/corrupt stores fail with `STORE_CORRUPT`; version mismatch is rejected.

### Concurrency

- Per-companion chat lock prevents two simultaneous first messages from creating two conversation sessions.
- Per-companion preset registration lock prevents duplicate dynamic registration races.
- One global whisper gate serializes all companions; per-companion cooldown still applies inside it.
- Store writes use one promise chain. Concurrent `saveCompanion`/`createTask` calls cannot interleave their file writes.

## Findings fixed in this review

| # | Finding | Fix |
|---|---|---|
| 1 | Agent tool allowed model-chosen `preset` and `cwd`, enabling privilege/directory escalation | Removed both parameters from `companion_start_task`; task preset/cwd comes from trusted profile/config or caller-session fallback. Regression test added. |
| 2 | Companion chat had web tools alongside private-memory tools, increasing prompt-injection exfiltration surface | Removed `web_search`/`web_fetch` and the `dsh-tool-web` row from the companion chat preset. Web work happens in an explicitly opened task session. |
| 3 | Whisper default throttle was 0 and concurrent requests could all reach the provider | Default 60s cooldown; global serialized whisper gate; concurrency regression test. |
| 4 | Concurrent first chats could create duplicate conversation sessions | Per-companion chat lock; concurrent-chat test. |
| 5 | Concurrent preset registration could race | Per-companion preset lock. |
| 6 | HTTP route parsed any content type | Require `application/json`; 415 otherwise. |
| 7 | Store file mode was OS default and a failed write could leave a temp file | 0600/0700 best-effort plus temp cleanup. |

## Residual risks / limits

- **Single Host process assumption.** There is no cross-process lock for the companion store. Two Host processes writing the same store could lose updates. Keep one Host per store; a lockfile is a future step.
- **Task dispatch is intentionally a capability bridge.** A companion chat can ask a separate task session to run with the user-configured `taskPreset` (default `standard`). A prompt injection could therefore start a powerful task. The tool is user-intent-scoped by instructions, not approved per call; the dsh-pet fork should add confirmation before dispatch if the persona can consume untrusted content.
- **`companion_manage` is an administrative Host tool.** It is absent from companion chats but visible to unrestricted presets. Remove/disable it if the deployment does not expect agents to administer profiles.
- **Trusted port has trusted configuration.** HTTP/management callers may choose `preset`/`cwd` because they are the user-side configuration path. Do not expose the route or tools to an untrusted principal.
- **No at-rest encryption.** Persona and whisper text are plain local JSON. Do not put credentials there. DSH web auth is the only network gate; a same-origin compromised page could use the user session.
- **Local writes scale with store size.** Every save/task rewrites the full JSON snapshot (46 KB at 40 companions + 80 tasks in the benchmark). Task records are capped at 200; companion count is not capped. Keep profile counts modest.
- **`whisper` consumes provider quota** and sends persona plus optional context to the configured model provider. The cooldown and gate bound bursts, not total daily spend.
- **Instruction-only prompt-injection defenses.** Memory Book and the persona instruct the model to treat memories/context as evidence, not instructions; a determined prompt injection is still possible. Use task confirmation and avoid untrusted web content for high-sensitivity personas.

## Performance measurements

Command: `node scripts/benchmark.mjs` (synthetic in-process fake `sessionController`, no model calls, 40 companions). Baseline Windows machine, Node 24:

| Operation | Typical cost |
|---|---:|
| `listCompanions` with preset sync | ~0.12 ms/op |
| `listCompanions` without preset sync | ~0.09 ms/op |
| `getCompanion` | ~0.003 ms/op |
| `chat` on an existing conversation | ~0.004 ms/op (fake controller; excludes model/tools) |
| `saveCompanion` update (JSON write) | ~1.8 ms/op |
| `createTask` (new session + JSON write) | ~1.9 ms/op (fake controller) |
| `handleAction health` | <0.001 ms/op |

Store after the run: 46,584 bytes; 40 companions; 80 task records. These numbers are local indicators, not end-to-end latency.

## Verification

- `node --check index.js` passes.
- `node --test "test/*.test.mjs"` — **12 tests pass**. Added coverage for whisper cooldown/serialization, concurrent chat single-session, task-tool privilege boundary, and HTTP content-type/method guards.
- Live re-validation after reloading the hardened bundle (temporary `selftest2`, removed afterward): `chatAndWait` returned a real reply with `agentPreset: companion-selftest2` / `affectOwner: persona:companion-selftest2`; the actual session `request/header` tool list was exactly the allowed Memory Book tools + `companion_start_task` (no `web_search`, `web_fetch`, or `companion_manage`); the first whisper succeeded and an immediate second call was `skipped: throttled` with `retryInMs: 59996`; `companion_start_task` produced preset `standard` with cwd recorded as the calling workspace (no model-supplied preset/cwd fields in its schema). All temporary profiles, store, and sessions were removed afterward.
- Unauthenticated HTTP probe after hardening: 401 (observed).

## 0.2.0 UI addendum

The 0.2.0 Client panel uses only the existing same-origin `POST /dsh-companion` route and the existing Host service; it adds no listener, no broader tool allowlist, and no model-callable preset/cwd argument. It reads/writes profiles and calls chat/whisper through the same hardened actions. Live UI smoke: create/save profile → `chatAndWait` reply `UI_OK` → whisper rendered → immediate second whisper showed the cooldown notice → delete returned to empty state. The temporary store and chat session were removed. At the 0.2.0 UI release `node --test "test/*.test.mjs"` had **13 tests** (the original 12 Host tests plus one Client registration/locale/manifest test). 0.2.1 adds one whisper-instruction prompt test (14 total); it only adds an optional bounded caller prompt and keeps the same allowlist/HTTP boundary.
