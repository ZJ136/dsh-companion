# Changelog

## 0.3.0

- Companion panel now loads the real, persisted DSH transcript and archived sessions through `getTranscript`; it no longer keeps chat messages only in React state. Earlier dsh-pet local messages remain visible as a labelled read-only legacy archive, and delegated tasks are listed separately.
- Add authenticated GET `/dsh-companion/attachment?id=...` for displaying transcript images from DSH attachment storage.
- Add image chat through `chat`/`chatAndWait` using validated persisted attachment refs. Models with image input receive normal image blocks. For a text-only model the companion retries on the same session without the image block, records the delivery, keeps the picture visible in transcript, and instructs the model to say honestly that it cannot see it; there is no native-model fallback.
- Add persistent whisper lifecycle: awaiting → answered / expired / archived, configurable reply window (default 15 minutes) and memory eligibility. Dream talk is recorded as non-promotable.
- A timely owner reply binds to its whisper. The companion writes an active pet-scoped relationship event to Memory Book, extracts conservative fact/preference candidates only from the owner’s reply (user scope), and honours explicit remember requests. Generation alone never writes a long-term fact.
- Profile form exposes memory eligibility and reply-window settings. Companion client shows photo attachments, whisper status and a contextual reply chip; timeout/expired cases do not capture memory.
- UX follow-up from independent review: show saved/bound conversation count and ids; require explicit “回这一句” in the panel (no auto-armed reply); memory wording follows the profile switch; add dialog initial focus, Tab trap/background inert/focus restoration, complete tab semantics and arrow navigation, IME-safe Enter handling, focus-visible styles and larger small targets.
- Companion tests: 23 passing, including transcript/legacy pagination, image route, image blocks, text-only fallback, whisper binding/expiry, memory scoping and evidence; client registration test now guards the review fixes.

## 0.2.2

- Add DSH `0.4.0-alpha.1` to `engines.dsh` so the bundle is no longer refused by the upgraded runtime; no runtime API change was needed.
- Re-verified on DSH 0.4.0-alpha.1: Companion dialog and profile list rendered; creating a temporary profile, dynamic `companion-<id>` preset registration, a real `chatAndWait` (`UPGRADE_OK`) and whisper generation all succeeded.
- Keep 0.2.1’s optional whisper instruction and UI behavior unchanged.

## 0.2.1

- Add optional `whisper(companionId, { instruction })` support (also accepted by the HTTP `whisper` action). It replaces the default whisper user prompt and uses a generic short-line system lead, so dsh-pet sleep-talk can route through companion whisper without losing its special instruction. `context` stays background-only and both inputs are bounded.
- Add a regression test for the custom instruction; 14 tests pass.

## 0.2.0

- Add a visible Client plugin: **伴侣** button in `conversation.composer.dock` opens a theme-token modal with **伴侣档案** and **对话** tabs. Profile creation/editing/deletion, chat via `chatAndWait`, whisper generation, cooldown/disabled/error status, and empty states are available in the UI.
- Add `client.js`, Client manifest (`dsh.client`, `./client` export), zh/en `dshCompanion` dictionaries, and a Node test for client registration, locale parity, and manifest metadata.
- Fix first-companion creation: with an empty store, clicking New now opens the profile form instead of staying on the empty state. Disable overlapping chat/whisper/save actions while one is running.
- Live UI validation on DSH 0.3.0-rc.4: created and saved a profile, got `UI_OK` from chat, rendered a whisper, saw the 60s cooldown on a second click, deleted the profile, and cleaned the temporary store/session.
- Update README/API/detail docs and bump to 0.2.0 (13 tests).

## 0.1.0

- Initial companion core: profile store, dynamic `companion-<id>` persona presets, chat/chatAndWait through DSH sessionController, `createTask` plus `companion_start_task`, whisper generation, HTTP action route, and `ctx.companion` service.
- Added administrative Host tool `companion_manage` mirroring the external action port for setup and integration checks (not in the companion chat allowlist).
- `companion_start_task` now falls back to the calling session cwd when neither the argument nor the companion profile has a cwd; chat accepts an explicit cwd override. Added `defaultCwd` config.
- Security/performance review: removed model-controlled `preset`/`cwd` from `companion_start_task`; dropped web tools from the companion chat allowlist; default whisper cooldown 60s plus a global serialized whisper gate; per-companion chat/preset locks; HTTP now requires `application/json`; store writes use 0600/0700 best effort and clean temp files.
- Added `docs/SECURITY_AUDIT.md` and `scripts/benchmark.mjs` (`npm run bench`).
- Twelve Node tests covering profile validation/persistence, preset composition and session reuse, task dispatch and the tool privilege boundary, cwd fallback, concurrent chat serialization, wait/timeout behavior, whisper model selection/clipping/throttling/serialization, and HTTP method/content-type dispatch.
