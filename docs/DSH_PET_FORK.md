# Attaching a dsh-pet fork

This file records the intended boundary. No dsh-pet source was modified for 0.1.0.

## Current dsh-pet public surface

dsh-pet 0.4.14 provides `petApi7340` with `balance`, `voice`, `speech`, and `memory` registries. It does not expose chat, whisper, persona, or window-control hooks to other plugins. A fork or an upstream change is therefore required to reuse its bubbles, chat history, and whisper loop.

## Recommended fork shape

1. Fork the dsh-pet source repository (not the installed `lib/` build output). Code is MIT; artwork and memes have non-commercial/attribution terms — keep them out of reusable core packages.
2. Keep the fork as a **presentation adapter**. All companion state and actions stay in `ctx.companion`.
3. In the fork Host half, get the service with `ctx.get("companion")` and call `chat`, `chatAndWait`, `createTask`, `whisper`, or `handleAction`. Do not import `index.js` internals.
4. In the fork Client half, call the same Host service through its existing message channel or POST `/dsh-companion` from the same DSH page (same-origin cookies).
5. For chat, either stream the DSH session through the standard Session API or call `chatAndWait` for a complete bubble. For whisper, call `whisper(companionId, { context })`; it is already tool-free and character-limited.
6. Install the fork under a distinct package name and disable the original dsh-pet in the test profile: both may register `petApi7340` or render a pet window.

## Suggested first slice

- dsh-pet chat input → `ctx.companion.chatAndWait(companionId, text)` → render `reply` as a bubble
- idle whisper scheduler → `ctx.companion.whisper(companionId, { context })` → existing bubble/animation
- optional "new task" action → `createTask` and show the returned `sessionId`
- companion profile settings → `listCompanions` / `saveCompanion` (persona, name, whisper prompt)

Until the fork adapter exists, use `POST /dsh-companion` from an authenticated client or a small temporary client plugin to exercise the ports.
