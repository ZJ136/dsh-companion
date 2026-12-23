# Companion core

Companion core is the Host layer for building a pet-like agent: it stores local companion profiles and lets a front end chat through real DSH sessions, dispatch work into new top-level sessions, and generate short whisper lines.

Each profile has a name, persona, optional instructions, a task preset, optional working directory, and whisper settings. Creating or updating a profile registers a DSH agent preset `companion-<id>` with the persona and a least-privilege tool allowlist (Memory Book and `companion_start_task`; web, shell, file, and admin tools are excluded from companion chat). Memory Book affect ownership becomes `persona:companion-<id>`, while factual memories remain shared.

External integrations use the `ctx.companion` Host service or the same-origin `POST /dsh-companion` route. `chat` queues a prompt into the companion conversation and returns session/request ids; `chatAndWait` waits for quiescence and returns the newest assistant text. `createTask` and the agent tool `companion_start_task` create a separate DSH session with a selected preset and initial prompt; the tool defaults cwd to the calling session cwd when the companion has none. An administrative `companion_manage` tool mirrors the same actions for setup and integration checks.

Whisper generation is a small one-shot model call with no tools. It can use a configured provider/model or the DSH default model, enforces a character limit and optional in-memory throttle, and does not write memories. The bundled Client UI adds a **伴侣** composer-dock button with profile management, chat, and whisper controls. A dsh-pet fork remains separate; the core ports are ready for that adapter.

Data lives in `$DSH_HOME/companion/companions.json` unless `storeFile`/`DSH_COMPANION_FILE` overrides it. See the package README and `docs/API.md` for the complete contract and limits.
