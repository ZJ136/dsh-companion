# Privacy

dsh-companion stores data locally. The default store is `$DSH_HOME/companion/companions.json`; it contains companion ids, names, descriptions, persona/instruction text, optional working directories, task preset ids, whisper settings, conversation session mappings, and metadata for up to 200 task sessions. It does not store prompt bodies for tasks and does not store API keys.

`chat`, `chatAndWait`, `createTask`, and `cancel` call DSH session services. Conversation and task content is then governed by DSH session storage and the configured model provider, not by this plugin. `whisper` sends the companion persona/whisper prompt, the optional caller-supplied context, and a short instruction to the configured model provider; it does not attach tools or write to Memory Book.

The HTTP port is registered on DSH’s own authenticated web server at `/dsh-companion` and is intended for same-origin DSH clients. It does not open a separate network listener. The plugin has no telemetry.

Removing a companion deletes its profile, conversation mapping, and task metadata from this store, but does not delete DSH session logs, Memory Book memories, or affect markers already created. Remove those separately through DSH/Memory Book if desired. The store is plain JSON and is not encrypted.
