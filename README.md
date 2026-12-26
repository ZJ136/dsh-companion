# dsh-companion

Companion plugin for DeepSeek Harness: local persona profiles, persistent panel-only daily chat, separate visible work sessions, image input, and whispers that can become memories when the owner answers them. The Host layer is shared by the bundled panel and the dsh-pet fork through `ctx.companion`.

Version 0.5.3 targets DSH `^0.4.0-alpha.1` and is verified on DSH 0.4.0-alpha.2. (0.2.1 was the last build published for DSH 0.3.0-rc.4.)

## DSH companion plugin suite — designed to work together

This repository is one of **three companion plugins for DeepSeek Harness** maintained under ZJ136. Each plugin works on its own; together they form an optional desktop-companion → shared-session → long-term-memory stack:

| Repository | Responsibility | How it fits the suite |
| --- | --- | --- |
| [dsh-pet-companion](https://github.com/ZJ136/dsh-pet-companion) | Fork of dsh-pet for desktop pets, animations, bubbles, voice and the desktop helper | Optional desktop front end. For a pet with a matching companion id it forwards text, images and whispers here; without a matching profile it keeps the upstream native path. |
| **[dsh-companion](https://github.com/ZJ136/dsh-companion) (this repository)** | Companion personas, panel-only daily threads, answerable whispers, vision-model bridge and the companion panel | The middle layer. Owns the real conversation, persona and tools, uses Memory Book tools, and turns timely whisper replies into a relationship memory plus conservative candidates. |
| [dsh-memory-book](https://github.com/ZJ136/dsh-memory-book) | Local-first shared long-term memory, read-only unified search, candidates, evidence and a separate affect partition | Shared memory base. Supplies factual/affect tools to companion sessions and keeps native pet support. Companion-owned turns still become episodes, without extracting the same preference or “remember” request twice. |

Coordination uses optional DSH host services, not hard dependencies: the companion panel works without a pet; without Memory Book, chat still works but relationship-memory capture reports unavailable; the pet keeps its native path when no companion profile matches; Memory Book also works independently. For the full stack, enable all three and use the same id for the pet and its companion profile (for example `main`).

Verified compatible versions: `dsh-companion 0.5.3` + `dsh-memory-book 3.7.3` + `dsh-pet-companion 0.4.14-companion.8` on DSH `0.4.0-alpha.2`. The `.7` pet fork excludes `origin: "side"` companion threads from work-status tracking and system notifications; see [Live validation](#live-validation). See the [pet adapter notes](https://github.com/ZJ136/dsh-pet-companion/blob/main/dsh-pet/COMPANION-ADAPTER.md), [Memory Book](https://github.com/ZJ136/dsh-memory-book#readme), and the [API contract](https://github.com/ZJ136/dsh-companion/blob/main/docs/API.md).

## What is in this MVP

- Visible Client UI: a **伴侣** button in the conversation composer dock opens a panel with **伴侣档案** and **对话** tabs. The chat tab reads the companion’s real DSH agent history (including hidden panel-only threads), includes earlier pet-local records as read-only history, renders images and whispers, opens at the newest messages, auto-follows new replies, preserves the viewport while loading older records, and lists delegated work sessions with an **Open work session** action.
- Companion profiles stored locally (`$DSH_HOME/companion/companions.json` by default)
  - id, name, description, persona, instructions, task preset, optional cwd, optional vision model, whisper settings
- A dynamic DSH agent preset per companion: `companion-<id>`
  - persona prompt from the profile
  - explicit native-tool allowlist (Memory Book tools and `companion_start_task`; no web, shell, file, or admin tools)
  - Memory Book affect owner becomes `persona:companion-<id>`; factual memories stay shared
- Chat orchestration
  - `chat` opens or reuses one persistent **panel-only** daily thread per companion and queues the prompt. It is a real DSH agent (persona, Memory Book tools, affect and history) created with `origin: "side"` through `ctx.agents.create` + `agentPresets.mount`; DSH excludes side-origin sessions from sidebar rows and content search. The companion panel reads the thread through the normal DSH session query.
  - Daily chat follows DSH’s latest default model on every message. Before prompting an existing, reused or migrated companion thread, the plugin reads `agentDefaultModel.currentSelection()` and applies it through `sessionController.selectModel`. A model chosen in any DSH session updates that shared default, so the companion uses it on its next message without resetting the conversation, losing history or expiring whispers. New threads already receive the current selection at creation. If applying it fails, a warning is logged and the existing thread continues on its present model.
  - If the Host lacks the private-thread APIs or refuses creation, `chat` falls back to an ordinary session and reports `surface: "session"`; a successful panel thread reports `surface: "panel"`. Existing clients that ignore the new field keep working.
  - Legacy daily chats that were ordinary top-level DSH sessions migrate on their next message: `forkSession` copies their completed history into a hidden side child, the old source is archived so it leaves the normal sidebar, and the store switches to the child. If forking is unavailable, a blank hidden child becomes current and the old visible session stays in companion history so its transcript is not lost.
  - image chat accepts validated persisted DSH attachment references. With an optional per-companion `visionModel`, images are sent as real image blocks directly through DSH’s LLM layer to that model only when it declares `image` input; a 60-second call produces a labeled observation for the companion’s own session, so text chat keeps the current model, persona, tools and history. Without a configured vision model the existing native image-block path is used when the session model supports it. Any unavailable/failed vision result falls back to the same honest text-only note and keeps the pictures visible in the transcript
  - earlier conversations are archived in companion history across reset/preset changes and stay readable in the transcript; resets and persona changes also archive any legacy top-level source from the normal DSH list
  - `chatAndWait` also waits for quiescence and returns the newest assistant text
- Task dispatch
  - `createTask` creates a new top-level DSH session with a chosen task preset and prompt; when no title is supplied, a short title is derived from the brief
  - `companion_start_task` exposes the same operation to the agent using the companion's configured task preset/cwd (or the calling session cwd fallback); the model cannot choose a preset or cwd
  - The collaboration prompt keeps casual conversation, emotional support, ordinary questions, memory operations and whisper replies in the companion thread. Only explicit requests to actually do something (files, commands, project inspection, long multi-step work or an artifact) are delegated. Ambiguous requests get a clarification first; the brief carries only what the work needs rather than the whole private chat.
  - Work sessions remain normal visible top-level DSH sessions. The panel refreshes its task list after a reply and offers an **Open work session** button that selects the task in DSH (`uiWorkspace.openSession`).
- Agent-visible task dispatch is permission-scoped: model-selected preset/cwd parameters were removed during the security review.
- `companion_manage` is an administrative Host tool for setup/integration checks; it is not included in the companion chat allowlist.
- Whisper generation and memory lifecycle
  - a small one-shot `ctx.llm.stream` call with a persona/whisper prompt, a 30-second timeout and caller cancellation; no tiny max-token cap truncates reasoning models, and `reasoningEffort: off` is sent only when the model advertises it
  - no tools are offered to this call; generation alone never writes a long-term fact
  - successful whispers are recorded and shown in chat; regular/manual whispers wait for a reply for a configurable window (default 15 minutes), while dream talk is marked non-promotable. In the companion panel the owner explicitly chooses “回这一句” before a message is treated as that reply. A new whisper no longer cancels older awaiting ones: up to six awaiting whispers per companion coexist for their full individual reply windows, and only overflow beyond that cap expires the oldest. With the pet’s default five-minute periodic whisper and the companion’s fifteen-minute window, the latest three opportunities remain answerable instead of the previous one being cut to about five minutes.
  - a timely owner reply binds to the whisper, saves an active pet-scoped relationship event in Memory Book, and conservatively extracts durable preference/fact candidates only from the owner’s words; explicit “记住/remember” replies become active notes. The owner may explicitly answer an older awaiting whisper still inside its window; once one reply is accepted, sibling awaiting whispers expire so a later ordinary message cannot be misattributed to them. Captured relationship memories live independently of the raw whisper log and follow Memory Book retention.
  - optional explicit model or DSH default model; character limit and in-memory throttle
  - optional `instruction` for callers that need a different short prompt (for example dsh-pet sleep talk); context stays bounded and is explicitly background
- External ports
  - Host service `ctx.companion`
  - authenticated DSH web route: `POST /dsh-companion` with an action payload
  - `listModels` reads DSH’s registered providers and each model’s declared `inputModalities` for the vision-model selector; catalog errors are reported per provider
  - optional plugin config: `storeFile`, `defaultCwd`, `defaultTaskPreset`, `defaultCompanionId`, `presetOrder`

## Not included yet

This package is not itself a dsh-pet fork. The companion-enabled fork at `../dsh-pet-companion-fork/dsh-pet` (version `0.4.14-companion.8`) now routes text chat, image chat, manual/periodic whispers and sleep talk through this service. With a matching companion profile there is no native-model fallback. The older upstream boundary notes in `docs/DSH_PET_FORK.md` describe the initial `.1` bridge; the current behavior is recorded in the fork’s `COMPANION-ADAPTER.md`.

## Client UI

After installation, a small **伴侣** button appears in the conversation composer dock (next to other plugin buttons). It opens a dialog with:

- **伴侣档案** — list, create, edit, save, and delete companions; fields include name, id, description, persona, instructions, task preset, cwd, vision model, whisper enable/prompt/character limit/cooldown. Text chat intentionally has no separate model field: it follows the latest DSH default model automatically, while the vision-model selector is separate and lists only models that declare image input and explains that selecting another model/provider may add cost and sends pictures to it. The derived preset id and affect owner are shown after save.
- **对话** — choose a companion, send a message (waits for `chatAndWait`), see the transcript, generate a **碎碎念**, start a new daily conversation, or open a delegated work session from its task card. Daily chat no longer shows raw DSH session ids; the panel explains that this thread stays in the companion while action requests get separate work sessions. The transcript keeps chronological order but opens scrolled to the latest message, follows new replies and the pending user message, and holds the current reading position when older records are prepended. Disabled/throttled whispers and errors appear as status text; an empty store shows a first-run explanation.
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

Thirty-eight tests cover profile validation/persistence (including vision-model validation/clearing), dynamic persona presets, hidden versus fallback chat-thread creation, hidden thread reuse/reset, following a changed DSH default model on an existing thread and graceful fallback when that model cannot be applied, legacy chat migration and history preservation, concurrent-chat serialization, task dispatch and the agent-tool privilege boundary, prompt/work-routing boundaries, chatAndWait/timeout behavior, whisper model selection/clipping/throttling/serialization and custom-instruction prompts, HTTP content-type/method guards, cwd fallback, model catalog capabilities, direct vision-model image blocks, labeled observation injection, transcript projection, honest vision-failure fallback, whisper cancellation/error recovery, workspace coordination against the real Memory Book core (tool-name/owner contract, duplicate-free episode/candidate/relation capture), and the Client module slot/locale/task-navigation registration. The two cross-plugin coordination tests skip cleanly when the sibling checkout is absent.

`npm run bench` runs a synthetic in-process microbenchmark (fake session controller; no model network calls). On the baseline machine with 40 companions: listCompanions ~0.12 ms/op, getCompanion ~0.003 ms/op, warm chat ~0.004 ms/op, saveCompanion (JSON write) ~1.8 ms/op, createTask (new session + JSON write) ~1.9 ms/op. These are local indicative numbers, not end-to-end model latency.

## Files

- `index.js` — Host plugin: store, dynamic presets, chat/task/whisper services, `companion_start_task`, HTTP route.
- `companion-transcript.js` — pure helpers for DSH transcript projection, legacy pet history, whisper/reply memory candidates and relationship memory text.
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

On 2026-12-24, companion 0.4.0 was verified on DSH 0.4.0-alpha.1 with a generated 960×540 test image containing a red circle, a blue square, a green triangle and the text `VISION TEST 7Q`. The current custom token route declares text-only input, while the built-in `deepseek-account / deepseek-flash` route declares `[text,image]`. A temporary companion configured with that vision model sent the real image block through `ctx.llm.stream`; the vision model correctly reported all three shapes and the exact text, and the companion reply was returned in about 2.6 seconds. The stored transcript projected the owner’s original text and image with vision attribution while hiding the internal observation prompt. A selected text-only model was never sent images in tests, and failing vision requests fell back honestly. The temporary companion, its session, its projection cache and the synthetic attachment were removed after verification.

On 2026-12-24 the coordination optimization was also verified with the real Memory Book core: the same owner reply previously produced two identical candidates in `pet:main` and `user`; after the ownership hint the turn yields one episode, one relationship event and one `user` candidate, with no duplicate pet-scope candidate. A slow/failing third-party recall is no longer invoked for companion-owned pet turns, and a cancelled whisper stream records no whisper and leaves the cooldown/serial gate usable.

On 2026-12-24, companion 0.5.0 was live-validated on DSH 0.4.0-alpha.1. A temporary companion’s first real greeting returned `surface: "panel"` and created its thread through the hidden path; the persisted DSH header recorded `origin: "side"`, the companion preset and the default workspace, with no parent. The second message reused the same thread (`createdSession: false`), and after reloading the companion plugin a third message still used the same hidden thread and returned a real reply. The companion transcript read all four projected messages with no warnings. The temporary profile, hidden QA session and its projection cache were removed; the real `main` profile and its existing conversation mapping were left unchanged.
On 2026-12-26, companion 0.5.3 was verified on DSH 0.4.0-alpha.2. An existing companion conversation was aligned from its stale provider to the current default `deepseek-account / deepseek-flash` through `sessionController.selectModel`, without resetting the thread. A temporary companion then completed two real chat rounds on the same panel-only thread (new reply followed by a reused-thread reply); the DSH header recorded the default provider/model and the temporary companion, hidden session and cache were removed. The main conversation’s history and awaiting whispers were preserved.
