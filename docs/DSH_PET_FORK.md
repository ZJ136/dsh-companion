# Attaching a dsh-pet fork

This file records the boundary and the implemented first slice. The core 0.1.0 release did not modify dsh-pet; dsh-companion 0.2.1 was then paired with the source fork at `dsh-pet-companion-fork/` (branch `companion-adapter`, commit `5dbf9e3`, based on dsh-pet 0.4.14 `41adc39`). Fork-only changes are documented in `dsh-pet/COMPANION-ADAPTER.md`.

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

## Implemented first slice (fork commit 5dbf9e3)

- `petId` is optional on dsh-pet's `ChatGenerateInput` and `WhisperRequest`, and set at the pet chat, normal whisper and sleep-talk call sites.
- A pure Host bridge (`companion-bridge.ts`) softly resolves `ctx.get("companion", false)`, probes `getCompanion(petId)` and treats only `NOT_FOUND` / `INVALID` as “no matching profile”. No service, no matching profile or no pet id → dsh-pet's original path.
- Matching profile text chat → `chatAndWait(petId, rawUserText, { timeoutMs: 60000, signal })`. The **raw** user message is used, not the memory-provider-augmented `input.userText`; companion owns its own prompt and memory. Image chats are skipped to the native path because companion v1 has no image attachment input.
- If the matching profile exists but the companion lookup (non-NOT_FOUND) or chat fails, returns the structured `generate-error`; it does not silently fall back to the old persona. A successful Companion reply is still written by dsh-pet's own chat history/bubble path.
- Matching profile normal whisper and sleep talk → `companion.whisper(petId, { context?, instruction? })`. Meme descriptions become background context, the original selected `image` name is preserved in the result, and sleep talk passes `SLEEP_TALK_INSTRUCTION` via the 0.2.1 `instruction` option. Disabled/throttled or generation errors are failures, not a second native model call.
- The Client half is unchanged apart from its loader id (`@local/dsh-pet-companion`). The fork package/patch use a distinct identity so it can coexist installed with upstream, but must not be enabled at the same time as upstream.
- Existing dsh-pet memory provider recall/capture remains configured; only generation is redirected. When companion is used, recall-injected text is not forwarded as the user message, while capture still records the dsh-pet turn if the provider supports it.

### Live evidence

On DSH 0.3.0-rc.4, with upstream dsh-pet temporarily disabled and the fork active, a temporary companion `main` was created and then removed. Authenticated `POST /dsh-pet-7340/chat?pet=main&surface=desktop` returned `{ok:true,text:"PET_BRIDGE_OK"}`, the Host log recorded `对话由 dsh-companion 生成 pet=main`, and `getConversation` reported `presetId: companion-main`. `POST /dsh-pet-7340/whisper?pet=main&surface=desktop` returned 200 with text and an image; an immediate companion whisper returned `skipped:true, reason:"throttled", retryInMs:60000`. To avoid polluting Memory Book, the live test temporarily used dsh-pet's native memory provider and disabled automatic whispers; the original config was restored byte-for-byte, and only the two test chat turns were removed. The temporary companion, store and DSH session were removed; upstream dsh-pet was re-enabled and the fork left installed but disabled.

## Next steps after the first slice

- optional "new task" action → `createTask` and show the returned `sessionId` (not yet wired into dsh-pet UI)
- companion profile settings → `listCompanions` / `saveCompanion` from dsh-pet's settings page (the dsh-companion **伴侣** panel already provides these)
- optional upstream contribution: pass `petId` through chat-memory-provider `generate` and expose an optional whisper hook, then shrink the fork diff.

The 0.2.1 companion core and its **伴侣** panel remain installed and active; the fork is installed but disabled after validation, with original dsh-pet re-enabled.
