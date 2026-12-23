# dsh-companion

Companion core for DeepSeek Harness: local persona profiles, DSH session chat, task-session dispatch, and a read-only whisper generator. It is the Host/business layer; a presentation shell such as a dsh-pet fork or a custom client can call it without reimplementing sessions, tools, or persona ownership.

Version 0.1.0 targets DSH `^0.3.0-rc.4` and is verified on DSH 0.3.0-rc.4.

## What is in this MVP

- Companion profiles stored locally (`$DSH_HOME/companion/companions.json` by default)
  - id, name, description, persona, instructions, task preset, optional cwd, whisper settings
- A dynamic DSH agent preset per companion: `companion-<id>`
  - persona prompt from the profile
  - explicit native-tool allowlist (Memory Book tools and `companion_start_task`; no web, shell, file, or admin tools)
  - Memory Book affect owner becomes `persona:companion-<id>`; factual memories stay shared
- Chat orchestration
  - `chat` opens or reuses the companion conversation session and queues the prompt
  - `chatAndWait` also waits for quiescence and returns the newest assistant text
- Task dispatch
  - `createTask` creates a new top-level DSH session with a chosen task preset and prompt
  - `companion_start_task` exposes the same operation to the agent using the companion's configured task preset/cwd (or the calling session cwd fallback); the model cannot choose a preset or cwd
- agent-visible task dispatch is permission-scoped: model-selected preset/cwd parameters were removed during the security review
  - `companion_manage` is an administrative Host tool for setup/integration checks; it is not included in the companion chat allowlist
- Whisper generation
  - a small one-shot `ctx.llm.stream` call with a persona/whisper prompt
  - no tools are offered to this call; no automatic memory write
  - optional explicit model or DSH default model; character limit and in-memory throttle
- External ports
  - Host service `ctx.companion`
  - authenticated DSH web route: `POST /dsh-companion` with an action payload
  - optional plugin config: `storeFile`, `defaultCwd`, `defaultTaskPreset`, `defaultCompanionId`, `presetOrder`

## Not included yet

This package is not a chat window, not a dsh-pet fork, and does not yet take over dsh-pet chat or whisper. dsh-pet 0.4.14 exposes balance/voice/speech/memory providers through `petApi7340`; its memory provider has a `generate` hook, but `ChatGenerateInput` lacks `petId`, and whisper/梦话 have no public generation hook. A small fork or upstream hook is still needed for the end-to-end adapter. A source clone is prepared at `dsh-pet-companion-fork/`; see `docs/DSH_PET_FORK.md` for the boundary.

## Install

Install this directory as a local DSH bundle through **Plugins → Add plugin**, or call `plugin_manager` with `install_bundle` and this directory as the target. After installation the Host plugin registers `ctx.companion`, `companion_start_task`, and `/dsh-companion`.

## Quick start over the HTTP port

All requests are same-origin POSTs to `/dsh-companion` with `Content-Type: application/json` (other content types get 415). The DSH web layer owns authentication: an unauthenticated request receives 401. Do not expose this route on an untrusted network.

Create a companion:

```json
{
  "action": "saveCompanion",
  "companion": {
    "id": "mei",
    "name": "小梅",
    "description": "一个安静、偶尔碎碎念的陪伴角色。",
    "persona": "说话温暖、简短，有点困。",
    "taskPreset": "standard",
    "whisper": { "enabled": true, "prompt": "像在耳边轻声说一句", "maxChars": 60 }
  }
}
```

Chat with it and wait for the reply:

```json
{ "action": "chatAndWait", "companionId": "mei", "text": "今天有点累。", "timeoutMs": 120000 }
```

Start a separate task session from the companion conversation:

```json
{ "action": "createTask", "companionId": "mei", "title": "整理本周笔记", "task": "整理本周的工作笔记，列出未完成事项和下一步建议。", "preset": "standard" }
```

Generate a short whisper (read-only, no tools):

```json
{ "action": "whisper", "companionId": "mei", "context": "窗外在下雨。" }
```

## Host service

```js
const companion = ctx.get("companion");
const saved = await companion.saveCompanion({ id: "mei", name: "小梅", persona: "说话温暖、简短。" });
const reply = await companion.chatAndWait("mei", "今天有点累。");
const task = await companion.createTask({ companionId: "mei", task: "整理本周笔记", title: "整理本周笔记" });
```

`ctx.companion` is the authoritative service; the HTTP route and agent tool call the same methods. See `docs/API.md` for every method, action, error code, and return shape.

## Storage and privacy

Default store: `$DSH_HOME/companion/companions.json`. Override with the plugin row config `storeFile` or the environment variable `DSH_COMPANION_FILE`. Writes are serialized and use a temp file plus rename. The store contains persona and whisper prompts, not API keys; do not put secrets in persona text. See `PRIVACY.md`.

## Tests

```sh
node --check index.js
node --test "test/*.test.mjs"
```

Twelve tests cover profile validation/persistence, dynamic persona presets, chat session reuse and concurrent-chat serialization, task dispatch and the agent-tool privilege boundary, chatAndWait/timeout behavior, whisper model selection/clipping/throttling and serialization, HTTP content-type/method guards, and cwd fallback.

`npm run bench` runs a synthetic in-process microbenchmark (fake session controller; no model network calls). On the baseline machine with 40 companions: listCompanions ~0.12 ms/op, getCompanion ~0.003 ms/op, warm chat ~0.004 ms/op, saveCompanion (JSON write) ~1.8 ms/op, createTask (new session + JSON write) ~1.9 ms/op. These are local indicative numbers, not end-to-end model latency.

## Files

- `index.js` — Host plugin: store, dynamic presets, chat/task/whisper services, `companion_start_task`, HTTP route.
- `docs/API.md` — stable v1 external contract.
- `docs/DETAIL.md` — plugin manager detail page.
- `docs/DSH_PET_FORK.md` — how a dsh-pet fork can attach without moving business logic into the fork.
- `docs/SECURITY_AUDIT.md` — scope, findings fixed in this review, and residual risks.
- `scripts/benchmark.mjs` — synthetic in-process microbenchmark (`npm run bench`).
- `test/companion.test.mjs` — Node test runner tests.

## Live validation

On this DSH 0.3.0-rc.4 installation the bundle was installed and activated, `companion_manage`/`companion_start_task` became available, and a temporary `selftest` profile was exercised end to end: `chatAndWait` returned a real reply from a `companion-selftest` session whose `memory_agent_context` reported `agentPreset: companion-selftest` and `affectOwner: persona:companion-selftest`; `whisper` returned a generated short line; `companion_start_task` created independent sessions and the calling-session cwd fallback was confirmed in the session header. The temporary profile, store, and test sessions were removed afterward. After the security/performance review the bundle was reloaded and re-tested: the live companion session request header contained only the allowed Memory Book tools + `companion_start_task` (no web/admin tools), an immediate second whisper was throttled, and task dispatch still used the configured preset and workspace cwd. The bundle remains installed for the next integration step.
