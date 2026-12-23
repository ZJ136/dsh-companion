# dsh-companion

Companion plugin for DeepSeek Harness: local persona profiles, a visible chat/profile panel, DSH session chat, task-session dispatch, and a read-only whisper generator. The Host layer stays reusable by a dsh-pet fork or another client through `ctx.companion` and the HTTP port.

Version 0.2.2 targets DSH `^0.4.0-alpha.1` and is verified on DSH 0.4.0-alpha.1. (0.2.1 was the last build published for DSH 0.3.0-rc.4.)

## What is in this MVP

- Visible Client UI: a **伴侣** button in the conversation composer dock opens a panel with **伴侣档案** and **对话** tabs. It can create/edit/delete profiles and chat or generate a whisper without leaving the page. See “Client UI” below.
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
- Agent-visible task dispatch is permission-scoped: model-selected preset/cwd parameters were removed during the security review.
- `companion_manage` is an administrative Host tool for setup/integration checks; it is not included in the companion chat allowlist.
- Whisper generation
  - a small one-shot `ctx.llm.stream` call with a persona/whisper prompt
  - no tools are offered to this call; no automatic memory write
  - optional explicit model or DSH default model; character limit and in-memory throttle
  - optional `instruction` for callers that need a different short prompt (for example dsh-pet sleep talk); context stays bounded and is explicitly background
- External ports
  - Host service `ctx.companion`
  - authenticated DSH web route: `POST /dsh-companion` with an action payload
  - optional plugin config: `storeFile`, `defaultCwd`, `defaultTaskPreset`, `defaultCompanionId`, `presetOrder`

## Not included yet

This package is not a dsh-pet fork and does not yet take over dsh-pet chat or whisper. Its own in-DSH panel is a compact profile/chat surface, not a desktop-pet shell. dsh-pet 0.4.14 exposes balance/voice/speech/memory providers through `petApi7340`; its memory provider has a `generate` hook, but `ChatGenerateInput` lacks `petId`, and whisper/梦话 have no public generation hook. A small fork or upstream hook is still needed for the end-to-end adapter. A source clone is prepared at `dsh-pet-companion-fork/`; see `docs/DSH_PET_FORK.md` for the boundary.

## Client UI

After installation, a small **伴侣** button appears in the conversation composer dock (next to other plugin buttons). It opens a dialog with:

- **伴侣档案** — list, create, edit, save, and delete companions; fields include name, id, description, persona, instructions, task preset, cwd, whisper enable/prompt/character limit/cooldown. The derived preset id and affect owner are shown after save.
- **对话** — choose a companion, send a message (waits for `chatAndWait`), see the transcript, generate a **碎碎念**, or start a new conversation mapping. Disabled/throttled whispers and errors appear as status text; an empty store shows a first-run explanation.
- The panel uses DSH theme tokens and locale registration (`dshCompanion`, zh/en), closes with Escape or the Close button, and is a normal Client plugin (no injected global DOM, no iframe).

A successful live UI smoke on DSH 0.3.0-rc.4 created a profile, saved it, received `UI_OK` from a companion reply, generated a whisper, saw the cooldown notice on an immediate second click, and deleted the profile; the temporary store and session were then removed.

## Install

Install this directory as a local DSH bundle through **Plugins → Add plugin**, or call `plugin_manager` with `install_bundle` and this directory as the target. After installation the Host plugin registers `ctx.companion`, `companion_start_task`, and `/dsh-companion`; the Client module adds the **伴侣** dock entry.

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

Fourteen tests cover profile validation/persistence, dynamic persona presets, chat session reuse and concurrent-chat serialization, task dispatch and the agent-tool privilege boundary, chatAndWait/timeout behavior, whisper model selection/clipping/throttling/serialization and custom-instruction prompts, HTTP content-type/method guards, cwd fallback, and the Client module slot/locale registration.

`npm run bench` runs a synthetic in-process microbenchmark (fake session controller; no model network calls). On the baseline machine with 40 companions: listCompanions ~0.12 ms/op, getCompanion ~0.003 ms/op, warm chat ~0.004 ms/op, saveCompanion (JSON write) ~1.8 ms/op, createTask (new session + JSON write) ~1.9 ms/op. These are local indicative numbers, not end-to-end model latency.

## Files

- `index.js` — Host plugin: store, dynamic presets, chat/task/whisper services, `companion_start_task`, HTTP route.
- `client.js` — Client plugin: composer-dock **伴侣** button, profile editor, chat and whisper panel.
- `docs/API.md` — stable v1 external contract.
- `docs/DETAIL.md` — plugin manager detail page.
- `docs/DSH_PET_FORK.md` — how a dsh-pet fork can attach without moving business logic into the fork.
- `docs/SECURITY_AUDIT.md` — scope, findings fixed in this review, and residual risks.
- `scripts/benchmark.mjs` — synthetic in-process microbenchmark (`npm run bench`).
- `test/companion.test.mjs` — Host/service and HTTP tests.
- `test/client.test.mjs` — Client module registration, locale parity, and manifest test.

## Live validation

On this DSH 0.3.0-rc.4 installation the bundle was installed and activated, `companion_manage`/`companion_start_task` became available, and a temporary `selftest` profile was exercised end to end: `chatAndWait` returned a real reply from a `companion-selftest` session whose `memory_agent_context` reported `agentPreset: companion-selftest` and `affectOwner: persona:companion-selftest`; `whisper` returned a generated short line; `companion_start_task` created independent sessions and the calling-session cwd fallback was confirmed in the session header. The temporary profile, store, and test sessions were removed afterward. After the security/performance review the bundle was reloaded and re-tested: the live companion session request header contained only the allowed Memory Book tools + `companion_start_task` (no web/admin tools), an immediate second whisper was throttled, and task dispatch still used the configured preset and workspace cwd. The 0.2.0 Client UI was then validated live: the **伴侣** dock button opened the panel, a profile was created through the form and saved, a chat returned `UI_OK`, a whisper rendered, an immediate second whisper showed the cooldown, and deletion returned to the empty state. The temporary store and chat session were removed; the bundle remains installed for the next integration step. Finally, 0.2.1 was validated through the dsh-pet fork (`companion-adapter` branch): a live pet chat returned `PET_BRIDGE_OK` from a `companion-main` conversation session, and a live whisper consumed companion's 60-second cooldown. Test profiles, store, chat session and two test memory turns were removed; original dsh-pet was re-enabled. See `docs/DSH_PET_FORK.md`.
