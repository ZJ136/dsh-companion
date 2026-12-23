# Attaching a dsh-pet fork

This file records the intended boundary. No dsh-pet source has been modified for the 0.1.0 core release. A shallow source clone of dsh-pet 0.4.14 (`main` at 41adc39) is prepared at `dsh-pet-companion-fork/` for the next adapter branch.

## Current dsh-pet public surface

dsh-pet 0.4.14 provides `petApi7340` with `balance`, `voice`, `speech`, and `memory` registries. The memory registry is more capable than a storage-only hook: a `ChatMemoryProvider` may supply `recall`, `capture`, and `generate`. A provider selected by a pet's `memory.provider` can therefore take over that pet's **chat reply generation** without a fork. Two limits prevent it from being the whole integration by itself:

- `ChatGenerateInput` does not carry `petId`. A single global provider cannot reliably map a reply to a companion (a per-pet provider id is possible but needs configuration for each pet).
- There is no public whisper/梦话 generation hook; `generateWhisper` and its scheduler are internal. Persona is still read from dsh-pet config, not from companion profiles.

A small fork (or upstream hook) is still the clean way to pass `petId` through chat and to route whisper/梦话 through the companion service while reusing dsh-pet's bubbles, chat history, and scheduler.

## Recommended fork shape

1. Fork the dsh-pet source repository (not the installed `lib/` build output). Code is MIT; artwork and memes have non-commercial/attribution terms — keep them out of reusable core packages.
2. Keep the fork as a **presentation adapter**. All companion state and actions stay in `ctx.companion`.
3. In the fork Host half, get the service with `ctx.get("companion")` and call `chat`, `chatAndWait`, `createTask`, `whisper`, or `handleAction`. Do not import `index.js` internals.
4. In the fork Client half, call the same Host service through its existing message channel or POST `/dsh-companion` from the same DSH page (same-origin cookies).
5. For chat, either stream the DSH session through the standard Session API or call `chatAndWait` for a complete bubble. For whisper, call `whisper(companionId, { context })`; it is already tool-free and character-limited.
6. Install the fork under a distinct package name and disable the original dsh-pet in the test profile: both may register `petApi7340` or render a pet window.

## Planned minimal fork patch

- Add optional `petId` to the Host chat generation path and to `ChatGenerateInput`. When `ctx.get("companion")` exists and a companion profile matches that pet id, `generateReply` calls `chatAndWait(petId, userText, { timeoutMs })` and returns `{ ok: true, text }`; otherwise it keeps the existing dsh-pet/provider path.
- Add optional `petId` to `WhisperRequest` and set it at the normal-whisper and sleep-talk call sites. When a matching companion exists, `generateWhisper` calls `ctx.companion.whisper(petId)`; if the companion has whisper disabled/throttled, return a structured failure rather than silently falling back to a second model call. No companion profile → keep the existing path.
- The Client half stays unchanged: dsh-pet already renders the returned reply and its scheduler already shows whisper bubbles. No new Client RPC is required for the first test.
- Add a config flag (or distinct package name) so the fork is explicitly opt-in; install under a distinct package name and disable the original dsh-pet in the test profile.

## Suggested first slice

- dsh-pet chat input → `ctx.companion.chatAndWait(companionId, text)` → render `reply` as a bubble
- idle whisper scheduler → `ctx.companion.whisper(companionId, { context })` → existing bubble/animation
- optional "new task" action → `createTask` and show the returned `sessionId`
- companion profile settings → `listCompanions` / `saveCompanion` (persona, name, whisper prompt)

Until the fork adapter exists, use `POST /dsh-companion` from an authenticated client or a small temporary client plugin to exercise the ports.
