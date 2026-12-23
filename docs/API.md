# dsh-companion external contract (v1)

`API_VERSION = 1`. The HTTP action names and Host service method names below are the stable boundary for UI shells such as the bundled Client panel and a dsh-pet fork. Additive fields may appear; existing fields keep their meaning. The bundled `client.js` uses the same-origin `POST /dsh-companion` action route.

Plugin row config: `storeFile` (path; default `$DSH_HOME/companion/companions.json`), `defaultCwd` (fallback for new chat sessions), `defaultTaskPreset` (default `standard`), `defaultCompanionId` (used when a tool cannot infer a companion), and `presetOrder` (dynamic preset roster order; default 60).

## Host service: `ctx.companion`

All methods are async unless noted. Every successful return includes `ok: true` and `apiVersion: 1`. Failures throw `CompanionError` with `code` in `INVALID`, `NOT_FOUND`, `UNAVAILABLE`, `PRESET_FAILED`, `STORE_CORRUPT`, `LLM_FAILED`.

| Method | Arguments | Result |
|---|---|---|
| `listCompanions` | `{ syncPresets?: boolean }` | `{ companions: Companion[] }` |
| `getCompanion` | `id` | `{ companion }` |
| `saveCompanion` | partial/full profile; omit `id` to create | `{ companion, created }` |
| `removeCompanion` | `id` | `{ removed: true, id }` |
| `getConversation` | `companionId` | `{ companionId, conversation: { sessionId, presetId, createdAt } | null }` |
| `resetConversation` | `companionId` | `{ reset: boolean }` — only drops the mapping, not the DSH session |
| `chat` | `(companionId, text, { signal?, cwd? })` | `{ companionId, sessionId, presetId, owner, requestId, accepted, createdSession }` |
| `chatAndWait` | `(companionId, text, { signal?, timeoutMs?, cwd? })` | chat result plus `{ reply, reason, timedOut, state }` |
| `createTask` | `{ companionId?, task, title?, preset?, cwd?, signal?, source? }` | `{ sessionId, companionId, preset, title, cwd, requestId, createdAt, source }` |
| `listTasks` | `{ companionId?, limit? }` | `{ tasks: Task[] }` newest first |
| `cancel` | `sessionId` | `{ sessionId, accepted }` |
| `whisper` | `(companionId, { context?, instruction?, signal? })` | `{ text, provider, model, maxChars, generatedAt }` or `{ skipped: true, reason: "disabled" or "throttled" }`; `instruction` replaces the default short prompt for callers such as dsh-pet sleep talk |
| `health` | — | service availability, store path, counts |
| `handleAction` | HTTP payload | dispatches the actions below |
| `syncPresets` | — | re-registers dynamic presets from the store |
| `dispose` | — | unregisters all dynamic presets |

`companion_start_task` is an agent tool, not a service method. Its parameters are `task` (required), `title`, and `companionId` only; preset and cwd are deliberately not model inputs. It calls `createTask({ ..., source: "agent" })`, which uses the companion's configured `taskPreset` and `cwd` (then `config.defaultTaskPreset`). If `companionId` is omitted it tries the current session's `companion-*` preset, then the only profile, then `config.defaultCompanionId`, then creates a companion-less task with `standard`. When the companion has no `cwd`, the tool passes the calling session's `header.cwd` as a fallback; `createTask` itself does not inspect caller context. The trusted HTTP/management port may still pass an explicit `preset`/`cwd` after user configuration.

`companion_manage` is an administrative agent tool that mirrors `handleAction` for setup and integration checks (actions: health, list/get/save/remove companion, get/reset conversation, chat, chatAndWait, createTask, listTasks, cancel, whisper). It is registered in the Host tool registry but deliberately absent from `COMPANION_CHAT_TOOLS`. It returns a JSON string of the action result.

## HTTP actions

`POST /dsh-companion`, `Content-Type: application/json`, JSON body `{ "action": "...", ... }`, maximum 1 MiB. Same-origin authentication is provided by DSH's web server (an unauthenticated local request receives 401). Other methods get 405 and other content types get 415, which also reduces simple cross-site form CSRF. Success is HTTP 200 with `{ "ok": true, ... }`; errors are `{ "ok": false, "error": "...", "code": "..." }` with 400/404/409/413/415/503/500.

| action | payload | result |
|---|---|---|
| `health` | `{ action }` | service flags and store path |
| `listCompanions` | `{ action }` | `companions` |
| `getCompanion` | `{ action, id }` | `companion` |
| `saveCompanion` | `{ action, companion }` (or profile fields directly) | `companion`, `created` |
| `removeCompanion` | `{ action, id }` | `removed`, `id` |
| `getConversation` | `{ action, companionId }` | `conversation` or null |
| `resetConversation` | `{ action, companionId }` | `reset` |
| `chat` | `{ action, companionId, text, cwd? }` | accepted session/request ids |
| `chatAndWait` | `{ action, companionId, text, timeoutMs?, cwd? }` | accepted ids plus `reply` |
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
  "whisper": { "enabled": false, "prompt": "", "maxChars": 120, "minIntervalMs": 0 },
  "createdAt": 0,
  "updatedAt": 0
}
```

`id` must match `[a-z0-9][a-z0-9-]{0,23}`. Omitted on create → generated `c-xxxxxxxx`. Derived read-only fields: `presetId = companion-<id>` and `owner = persona:companion-<id>`. `whisper.provider` and `whisper.model` must be set together; when omitted, the DSH `agentDefaultModel.currentSelection()` is used. `whisper.minIntervalMs` throttles in memory; it defaults to 60000 ms and is not a persistent scheduler. Whisper generation is also serialized by a single global gate, so concurrent callers cannot burst the model provider. On POSIX the store is written with mode 0600 in a 0700 directory (best effort; Windows uses its user profile ACLs).

## Dynamic preset

Each companion registers a DSH agent preset with id `companion-<id>` and name equal to the profile name. Its composition: `@deepseek-ai/dsh-persona` (complete prefix built from persona + collaboration rules), optional working-directory context, latest-reminder, `@deepseek-ai/dsh-tool-registry-native` allowlist, and the standard compaction group. The allowlist is exactly `COMPANION_CHAT_TOOLS`: `companion_start_task`, `memory_agent_context`, `memory_search`, `memory_recall`, `memory_unified_search`, `memory_remember`, `memory_provenance`, `memory_feedback`, `memory_source_feedback`, `memory_find_conflicts`, `memory_affect_get`, `memory_affect_mark`, `memory_affect_forget`. Web, shell, file, and `companion_manage` are excluded from a companion chat; task work runs in a separate session under the trusted task preset.

Changing name, description, persona, or instructions drops the stored conversation mapping; the next `chat` opens a fresh session under the new preset revision. Existing DSH sessions keep their started composition. Changing `taskPreset` or `cwd` only affects later `createTask` calls.

## Task sessions

`createTask` is also callable from the trusted HTTP/management port with explicit `preset`/`cwd`; the agent tool does not expose those fields.

`createTask` uses `sessionController.create({ agentPreset, cwd? })`, optionally `rename`, then `prompt` with a fresh request id. It records metadata only (no prompt body) in the local store; at most 200 task records are retained. The new session is a normal top-level DSH session, visible in the session list and independently stoppable. It is not a subagent child.

## Errors and guarantees

- `INVALID`: malformed profile, action, or input; HTTP 400
- `NOT_FOUND`: unknown companion; HTTP 404
- `UNAVAILABLE`: required DSH service (sessionController, agentPresets, llm, default model) missing; HTTP 503
- `PRESET_FAILED`: DSH refused dynamic preset activation; HTTP 409
- `STORE_CORRUPT`: unreadable or unsupported store file
- `LLM_FAILED`: whisper stream ended in error/empty text

All profile writes are serialized in one Host process and use temp+rename. Multi-process locking is not implemented for this MVP; keep one Host process per store file. The store is plain JSON, not encrypted.
