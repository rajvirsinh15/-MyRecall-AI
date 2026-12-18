# Personal use and security boundaries

The server listens only on 127.0.0.1. Do not port-forward, tunnel or expose it publicly. Host, origin and custom header checks help with browser requests. Other programs running on the same computer can still call the local service. Use a trusted computer and a private OS account. There is no multi-user login or security audit.

The hidden terminal prompt keeps the key out of commands and files. The Python process holds it while running. The app does not store it in the browser. Authorization uses HTTPS and the client rejects redirects. Some common key patterns are blocked in chat as a precaution. This check cannot recognize all secrets or inspect images and audio.

Local search reads the current browser profile's IndexedDB. By default the collection is unencrypted. A passphrase enables AES-GCM with PBKDF2-SHA256 and a random salt. Lock the app before leaving. This does not protect an open session or erase older copies. Clearing site data can permanently remove the collection. Export JSON creates a readable copy including chats and media with no built-in restore. Keep exports in protected storage outside the project.

In Groq mode the server sends questions and matching excerpts to Groq. It may send the question alone to expand a search. Temporary chat skips saving the conversation but follows the same cloud settings. The separate Extract text with Groq action sends the selected media after confirmation even in local mode. Local English OCR runs in the browser. Use trusted documents only. Review answers against original sources.

If a key is exposed, revoke it at https://console.groq.com/keys and stop the process. Remove any shared copies. Deleting a key from a later Git commit does not invalidate it or remove earlier revisions.
