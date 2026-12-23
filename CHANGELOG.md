# Changelog

## 0.1.0

- Initial companion core: profile store, dynamic `companion-<id>` persona presets, chat/chatAndWait through DSH sessionController, `createTask` plus `companion_start_task`, whisper generation, HTTP action route, and `ctx.companion` service.
- Added administrative Host tool `companion_manage` mirroring the external action port for setup and integration checks (not in the companion chat allowlist).
- `companion_start_task` now falls back to the calling session cwd when neither the argument nor the companion profile has a cwd; chat accepts an explicit cwd override. Added `defaultCwd` config.
- Security/performance review: removed model-controlled `preset`/`cwd` from `companion_start_task`; dropped web tools from the companion chat allowlist; default whisper cooldown 60s plus a global serialized whisper gate; per-companion chat/preset locks; HTTP now requires `application/json`; store writes use 0600/0700 best effort and clean temp files.
- Added `docs/SECURITY_AUDIT.md` and `scripts/benchmark.mjs` (`npm run bench`).
- Twelve Node tests covering profile validation/persistence, preset composition and session reuse, task dispatch and the tool privilege boundary, cwd fallback, concurrent chat serialization, wait/timeout behavior, whisper model selection/clipping/throttling/serialization, and HTTP method/content-type dispatch.
