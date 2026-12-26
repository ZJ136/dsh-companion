# dsh-companion external contract (v1)

`API_VERSION = 1`. The HTTP action names and Host service method names below are the stable boundary for UI shells such as the bundled Client panel and a dsh-pet fork. Additive fields may appear; existing fields keep their meaning. The bundled `client.js` uses the same-origin `POST /dsh-companion` action route.

Plugin row config: `storeFile` (path; default `$DSH_HOME/companion/companions.json`), `defaultCwd` (fallback for new chat sessions), `defaultTaskPreset` (default `standard`), `defaultCompanionId` (used when a tool cannot infer a companion), and `presetOrder` (dynamic preset roster order; default 60).

## Host service: `ctx.companion`

All methods are async unless noted. Every successful return includes `ok: true` and `apiVersion: 1`. Failures throw `CompanionError` with `code` in `INVALID`, `NOT_FOUND`, `UNAVAILABLE`, `PRESET_FAILED`, `STORE_CORRUPT`, `LLM_FAILED`.

| Method | Arguments | Result |
|---|---|---|
| `listModels` | — | `{ models: { provider, providerName, id, name, inputModalities: string[] }[], errors: { provider, error }[] }` — reads DSH registered providers and model capabilities; never returns credentials |
| `listCompanions` | `{ syncPresets?: boolean }` | `{ companions: Companion[] }` |
| `getCompanion` | `id` | `{ companion }` |
| `saveCompanion` | partial/full profile; omit `id` to create | `{ companion, created }` |
| `removeCompanion` | `id` | `{ removed: true, id }` |
| `getConversation` | `companionId` | `{ companionId, conversation: { sessionId, presetId, createdAt } | null }` |
| `resetConversation` | `companionId` | `{ reset: boolean }` — archives the mapping and drops the active binding; never deletes the DSH session |
| `getTranscript` | `{ companionId, limit?, before? }` | chronological persisted transcript from current + archived DSH sessions, or labelled legacy pet-local messages before the first canonical session, plus companion whispers; paged from the end with `olderCursor`/`hasMore` |
| `getAttachment` | `id` | `{ data: Buffer, mediaType }` for a DSH-stored `sha256:` image (also served by authenticated `GET /dsh-companion/attachment?id=...`) |
| `chat` | `(companionId, text, { signal?, cwd?, images?: AttachmentRef[], replyToWhisperId?: string \| null })` | `{ companionId, sessionId, presetId, owner, requestId, accepted, createdSession, imageDelivery, imageModel?, imageError? }` |
| `chatAndWait` | `(companionId, text, { signal?, timeoutMs?, cwd?, images?, replyToWhisperId? })` | chat result plus `{ reply, reason, timedOut, state }` |
| `createTask` | `{ companionId?, task, title?, preset?, cwd?, signal?, source? }` | `{ sessionId, companionId, preset, title, cwd, requestId, createdAt, source }` |
| `listTasks` | `{ companionId?, limit? }` | `{ tasks: Task[] }` newest first |
| `cancel` | `sessionId` | `{ sessionId, accepted }` |
| `whisper` | `(companionId, { context?, instruction?, kind?, signal? })` | `{ text, provider, model, maxChars, generatedAt, whisperId, kind, status, expiresAt }` or `{ skipped: true, reason: "disabled" or "throttled" }`; `kind` is `whisper`, `manual` or `sleep-talk`. `instruction` replaces the default short prompt for callers such as dsh-pet sleep talk |
| `health` | — | service availability, store path, counts |
| `handleAction` | HTTP payload | dispatches the actions below |
| `syncPresets` | — | re-registers dynamic presets from the store |
| `dispose` | — | unregisters all dynamic presets |

`companion_start_task` is an agent tool, not a service method. Its parameters are `task` (required), `title`, and `companionId` only; preset and cwd are deliberately not model inputs. The tool is reserved for explicit owner requests to get something done (files, commands, project inspection, long multi-step work or an artifact); casual chat, explanations, memory operations, whisper replies and hypothetical discussion stay in the companion. Ambiguous requests ask first. `title` is recommended; if omitted, `createTask` derives a short title from the brief. It calls `createTask({ ..., source: "agent" })`, which uses the companion's configured `taskPreset` and `cwd` (then `config.defaultTaskPreset`). If `companionId` is omitted it tries the current session's `companion-*` preset, then the only profile, then `config.defaultCompanionId`, then creates a companion-less task with `standard`. When the companion has no `cwd`, the tool passes the calling session's `header.cwd` as a fallback; `createTask` itself does not inspect caller context. The trusted HTTP/management port may still pass an explicit `preset`/`cwd` after user configuration.

`companion_manage` is an administrative agent tool that mirrors `handleAction` for setup and integration checks (actions: health, listModels, list/get/save/remove companion, get/reset conversation, chat, chatAndWait, createTask, listTasks, cancel, whisper). It is registered in the Host tool registry but deliberately absent from `COMPANION_CHAT_TOOLS`. It returns a JSON string of the action result.

## HTTP actions

`POST /dsh-companion`, `Content-Type: application/json`, JSON body `{ "action": "...", ... }`, maximum 1 MiB. Same-origin authentication is provided by DSH's web server (an unauthenticated local request receives 401). Other methods get 405 and other content types get 415, which also reduces simple cross-site form CSRF. Success is HTTP 200 with `{ "ok": true, ... }`; errors are `{ "ok": false, "error": "...", "code": "..." }` with 400/404/409/413/415/503/500.

| action | payload | result |
|---|---|---|
| `health` | `{ action }` | service flags and store path |
| `listModels` | `{ action }` | declared model input modalities and per-provider catalog errors |
| `listCompanions` | `{ action }` | `companions` |
| `getCompanion` | `{ action, id }` | `companion` |
| `saveCompanion` | `{ action, companion }` (or profile fields directly) | `companion`, `created` |
| `removeCompanion` | `{ action, id }` | `removed`, `id` |
| `getConversation` | `{ action, companionId }` | `conversation` or null |
| `resetConversation` | `{ action, companionId }` | `reset` |
| `getTranscript` | `{ action, companionId, limit?, before? }` | paged `messages`, `sessions`, `conversation`, `sources`, `hasMore`, `olderCursor`, `warnings` |
| `chat` | `{ action, companionId, text, cwd?, images?, replyToWhisperId? }` | accepted session/request ids, `surface` (`panel` or fallback `session`), `createdSession`, `replyToWhisperId`, `imageDelivery` (`none` / `native` / `vision` / `text-only`), plus `imageModel` or `imageError` when applicable |
| `chatAndWait` | `{ action, companionId, text, timeoutMs?, cwd?, images?, replyToWhisperId? }` | accepted ids plus `reply` |
| `createTask` | `{ action, companionId?, task, title?, preset?, cwd? }` | new `sessionId` and metadata |
| `listTasks` | `{ action, companionId?, limit? }` | `tasks` |
| `cancel` | `{ action, sessionId }` | `accepted` |
| `whisper` | `{ action, companionId, context? }` | text or skipped reason |

`chat` returns as soon as the prompt is accepted. For token-level UI streaming, follow the DSH session through the standard Session API (`sessionController.follow` / `session.follow`) or poll `chatAndWait` for a complete reply. `chatAndWait` reads the state cursor before queueing, calls `sessionController.wait` with `afterSeq`, and extracts the highest-sequence `assistant/message` text in the returned window.

## Companion profile

```json
{
  "id": "mei",
  "name": "小梅",
  "description": "",
  "persona": "说话温暖、简短。",
  "instructions": "",
  "taskPreset": "standard",
  "cwd": "C:\\optional\\workspace",
  "visionModel": null,
  "whisper": { "enabled": false, "prompt": "", "maxChars": 120, "minIntervalMs": 0 },
  "createdAt": 0,
  "updatedAt": 0
}
```

`id` must match `[a-z0-9][a-z0-9-]{0,23}`. Omitted on create → generated `c-xxxxxxxx`. Derived read-only fields: `presetId = companion-<id>` and `owner = persona:companion-<id>`. `visionModel` is `null` (no separate image model) or `{ provider, model }`; both non-empty strings are required together. It only affects image messages. `whisper.provider` and `whisper.model` must be set together; when omitted, the DSH `agentDefaultModel.currentSelection()` is used. `whisper.minIntervalMs` throttles in memory; it defaults to 60000 ms and is not a persistent scheduler. Whisper generation is also serialized by a single global gate, so concurrent callers cannot burst the model provider. On POSIX the store is written with mode 0600 in a 0700 directory (best effort; Windows uses its user profile ACLs).

## Dynamic preset

Each companion registers a DSH agent preset with id `companion-<id>` and name equal to the profile name. Its composition: `@deepseek-ai/dsh-persona` (complete prefix built from persona + collaboration rules), optional working-directory context, latest-reminder, `@deepseek-ai/dsh-tool-registry-native` allowlist, and the standard compaction group. The allowlist is exactly `COMPANION_CHAT_TOOLS`: `companion_start_task`, `memory_agent_context`, `memory_search`, `memory_recall`, `memory_unified_search`, `memory_remember`, `memory_provenance`, `memory_feedback`, `memory_source_feedback`, `memory_find_conflicts`, `memory_affect_get`, `memory_affect_mark`, `memory_affect_forget`. Web, shell, file, and `companion_manage` are excluded from a companion chat; task work runs in a separate session under the trusted task preset.

Changing name, description, persona, or instructions drops the stored conversation mapping; the next `chat` opens a fresh session under the new preset revision. Existing DSH sessions keep their started composition. Changing `taskPreset` or `cwd` only affects later `createTask` calls.

## Task sessions

`createTask` is also callable from the trusted HTTP/management port with explicit `preset`/`cwd`; the agent tool does not expose those fields.

`createTask` uses `sessionController.create({ agentPreset, cwd? })`, optionally `rename`, then `prompt` with a fresh request id. It records metadata only (no prompt body) in the local store; at most 200 task records are retained. The new session is a normal top-level DSH session, visible in the session list and independently stoppable. It is not a subagent child.

## 0.5.0 panel-only daily threads

- A companion conversation record has `{ sessionId, presetId, createdAt, surface }`. `surface: "panel"` means the agent runs in a DSH `origin: "side"` Session created through `ctx.agents.create` with the companion preset mounted in setup; `surface: "session"` is the compatibility fallback when private threads are unavailable. A migrated record may also carry `parentSessionId` for diagnostics, and its transcript already includes the copied history, so the old source is not added to `conversationHistory` on a successful fork.
- `chat`/`chatAndWait` create a panel thread for a new mapping, reuse it on later messages, and report `surface` alongside `createdSession`. A legacy mapping without `surface` is migrated on its next message: `sessionController.forkSession(sourceId, plan)` uses `{ cut: { kind: "latest-completed-turn" }, meta: { origin: "side", parentSession: sourceId } }`; the new side child becomes current and the source is archived through `workspaceRegistry.archiveSession` (best effort). If forking fails, a blank hidden child becomes current and the legacy source is pushed into `conversationHistory`, so the panel still reads both the old transcript and new turns.
- `resetConversation` archives the current record in `conversationHistory` and expires awaiting whispers; legacy top-level records are also archived from the normal DSH sidebar. Hidden panel records are not archived in the DSH workspace, because DSH already excludes side-origin sessions from sidebar rows and search. They are still real persisted local Session logs and are not an ephemeral or encrypted channel.
- Work sessions are unchanged at the session layer: `createTask` still calls `sessionController.create`, which makes a normal visible top-level Session. The Client opens a task via the optional `uiWorkspace.openSession(sessionId)` service and refreshes `listTasks` after a completed chat.
- `health.services` now also reports `agents` and `workspaceRegistry` availability. The new `surface` field is additive; clients that ignore it retain their previous behavior.

## Errors and guarantees

- `INVALID`: malformed profile, action, or input; HTTP 400
- `NOT_FOUND`: unknown companion; HTTP 404
- `UNAVAILABLE`: required DSH service (sessionController, agentPresets, llm, default model) missing; HTTP 503
- `PRESET_FAILED`: DSH refused dynamic preset activation; HTTP 409
- `STORE_CORRUPT`: unreadable or unsupported store file
- `LLM_FAILED`: whisper stream ended in error/aborted/empty text, including its 30-second internal timeout

## 0.4.1 whisper and cross-plugin ownership

- `whisper` has a 30-second internal deadline. A caller `signal` is combined with it and accepted by the Host service; a timeout, abort, stream error or empty response throws `LLM_FAILED` without creating a whisper record or consuming the cooldown. Requests omit a small max-token cap, carry stable `sessionId: "dsh-companion"` / `purpose: "companion-whisper"`, and only disable reasoning when exact model metadata advertises `off` (an explicit profile `reasoningEffort` takes precedence).
- A companion-generated pet turn owns its semantic memory extraction. The pet bridge marks its successful internal result `companionManagedMemory: true`; this is not part of the public `{ok,text}` chat payload. The pet still persists its local transcript and notifies configured memory providers, while the Memory Book pet provider records only the episode for that flagged turn. Native pet turns and providers ignoring the optional hint keep their previous behavior. This prevents the same reply from producing duplicate candidates in `pet:<id>` and `user` scopes.

## 0.4.0 vision-model routing

- `listModels` is additive and reads `ctx.llm.listProviders()` + `ctx.llm.listModels(provider)`. Each model reports its declared `inputModalities`; UI and callers must treat a missing `image` declaration as text-only. Provider catalog failures are returned in `errors` without hiding working providers.
- When a chat carries validated images and the profile has `visionModel`, the plugin resolves exact model metadata. Only a model declaring `image` input is called. It invokes `ctx.llm.stream` directly with the real `{ type: "image", attachment: ref }` blocks, a companion vision purpose identity, reasoning disabled only when the model declares an `off` effort, and a 60-second deadline. This mirrors the original dsh-pet image call rather than going through `sessionController.prompt` for this auxiliary step. No image model is auto-selected, and text-only chat never calls it.
- If the auxiliary call succeeds, its output is bounded to 8000 characters and sent into the existing companion session as a single text part clearly labeled as a model-generated observation, not the owner’s words or instructions; picture text is treated only as visible content. The companion keeps its own model, persona, tools, memory, session and normal text chat. If capability lookup fails, the model is text-only, the stream errors/times out, or it returns no text, the plugin proceeds to the pre-existing native image path; if that path rejects images as unsupported, it retries honestly as text-only. Vision failures do not throw from `chat`.
- Successful deliveries are recorded in `imageDeliveries` with `kind: "vision"`, `rawText` (the labeled observation prompt), original visible `text`, validated `images`, and `visionModel`. Failed text-only deliveries use `kind: "text-only"` and may include a bounded `visionError`. Transcript projection restores the owner’s original text and images, adding `imageDelivery: "vision"` + `visionModel`, or `imageFallback: true` for fallback. The internal observation prompt is never shown as user text. Raw session logs still contain it.
- Cost/privacy: selecting a different model/provider can change billing and sends the images plus the owner’s own text for that turn (not an internal whisper-reply prefix) to that provider. The UI lists only declared image-capable models and discloses this; the profile stores only the provider/model identifiers, not credentials.

## 0.3.0 persistence and whisper semantics

- Chat with a valid `images` array sends `{type:"image",attachment:ref}` blocks after the text part. These references must already exist in DSH attachment storage. If the current session model rejects images as unsupported (`MODEL_DOES_NOT_SUPPORT_IMAGES`), the same companion request retries as text-only with a clear note that the model cannot see the picture. The refs are recorded in `imageDeliveries` and projected onto the original visible user text. Other attachment validation failures still propagate.
- `whisper.memoryEnabled` defaults to `true`; `whisper.replyWindowMs` defaults to 900000 (range 60000–7200000). Existing profiles pick up these defaults without migration. A successfully generated non-dream whisper is saved in `whispers`. Up to six awaiting whispers per companion coexist; a new whisper keeps older awaiting ones through their own `expiresAt` and only overflow beyond six expires the oldest. Timeout is checked lazily on read/chat. Sleep talk is saved as `archived` with `expiresAt:null` and can never bind to replies.
- A `chat` call binds to the explicitly named awaiting whisper, or — when `replyToWhisperId` is omitted — to the newest awaiting whisper inside the window. Pass `replyToWhisperId:null` to suppress binding. The prompt includes a recognizable quotation of the whisper; transcript projection hides that internal prefix and shows the owner’s original reply with `replyToWhisperId`. Expired/archived whispers never bind.
- On an accepted reply the chosen whisper becomes `answered` with `answeredAt`, `replyText`, `replyPrompt`, `replySessionId`, `memoryIds` and `memoryStatus`; any sibling awaiting whispers for that companion become `expired` at the same moment, so later ordinary messages cannot bind to them. If Memory Book is available, an active `event` entry in `scope:"pet:<companionId>"` records the exchange and dual-source evidence (`companion-whisper`, `companion-reply`). Only the owner’s reply is scanned for memory facts: explicit Chinese/English “remember” becomes an active note; conservative Chinese/English preference/fact/relation phrases become `candidate` entries in `scope:"user"`. Trivial replies create no semantic candidate. Memory failures do not roll back the sent chat.
- `conversationHistory` keeps up to 50 archived mappings per companion when resetting, changing persona/name/instructions, or replacing a preset session. `getTranscript` reads current and archived DSH sessions via `sessionQuery.readSession` without activating them, filters to user-source messages and non-empty assistant text, ignores reminders/reasoning/tool-only turns, and reads optional legacy pet records from `config.petMemoryFile` (default `$DSH_HOME/dsh-pet/memory.json`) only when older than the earliest canonical mapping.

All profile writes are serialized in one Host process and use temp+rename. Multi-process locking is not implemented for this MVP; keep one Host process per store file. The store is plain JSON, not encrypted.

## 0.5.3 default-model following

- Before every daily companion prompt, `chat`/`chatAndWait` reads the shared `agentDefaultModel.currentSelection()` (the latest model selection saved by DSH) and applies `{ sessionId, provider, model, reasoningEffort? }` to the current companion thread through `sessionController.selectModel`. This covers reused, reset-created and migrated threads; a newly created thread already receives the same selection through `ctx.agents.create` agent options. DSH session events record a `model/selection` entry when the effective selection changes.
- The alignment happens before the waiting cursor is captured and before `controller.prompt`, so `chatAndWait` observes the reply for that same turn. It does not create another thread, reset context, expire whispers or change the companion profile. A failed or unavailable default-model/session-selection service is logged as a warning and the message continues on the thread’s current model rather than failing. Delegated work sessions are unchanged.
- In the companion profile, `visionModel` remains an optional, separate image-reading override; text-chat model selection follows DSH’s latest default unless a future explicit profile override is added.
