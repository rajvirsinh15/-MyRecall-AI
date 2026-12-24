# MyRecall · Chats and accounts

## Manage chats

Use the three dots next to an entry in Recent chats or Chat history. Rename changes the title. Delete chat shows a confirmation before permanently removing that thread from the active workspace. Clear all chat history deletes every conversation in that workspace, even those hidden by search. Search checks titles, questions and replies. Neither action deletes separately saved memories, files, tasks, exports or copies in another workspace. Use My memories to remove a saved fact too. Temporary chats are not saved to history.

## Choose one server

Run commands in the directory containing run.py. Use the same browser profile and http://127.0.0.1:8765. Stop the old server with Ctrl+C and close its tabs before switching modes. Ctrl+Shift+R refreshes the interface. The Groq key prompt is optional in both modes. Never paste this key into the login form.

- python run.py uses the existing browser collection. No Docker or new packages are required. The existing passphrase feature remains available.
- python accounts.py starts PostgreSQL with pgvector through Docker Compose and runs FastAPI on the host. Use Windows with Python 3.11 or 3.12 and Docker Desktop running Linux containers. The first launch needs network access for the database image and Python packages. The launcher generates a local database credential, creates .venv-accounts, installs requirements, applies Alembic migrations and prompts privately for the optional Groq key. Allow the first launch to finish. The database binds only to 127.0.0.1:55432.

Choose a unique username (3–40 letters, digits, dots, dashes or underscores) and password (12–256 characters). Select Create account the first time and Sign in on later visits. For Phase 4 recovery and session settings see [Account security](phase4.md). Sign out before leaving the computer.

## Copy existing data

A new account starts empty. Before saving anything, select Settings & backup → Copy browser data. Enter your browser passphrase only if you previously set one. Review the count and destination account before confirming. The import copies all items from this browser profile as one transaction up to 64 MB per request. Browser data stays in place. Imported notes and chat transcripts are readable by the PostgreSQL administrator. The browser passphrase does not encrypt the database. Skip import to keep the two workspaces separate. Deleting an imported conversation does not remove its browser original.

## Local security and storage

Keep private/postgres.key private and backed up securely with your database. It is separate from your Groq key and ignored by Git. Docker administrators can inspect database credentials and contents. Account passwords use Argon2id hashes. Server sessions store token digests and use HttpOnly SameSite cookies. Plain HTTP is restricted to loopback. This is for a trusted personal computer. Anyone with local browser access can register and use the active server's Groq quota. Protect your OS and browser profile. Do not publish or tunnel this service.

The Docker volume myrecall-data persists across restarts. Ctrl+C stops FastAPI. Run python accounts.py --stop to stop the database while keeping the volume. Never remove the volume unless you intend to lose its data. The installer backs up changed source files only. For code rollback, stop both services and run the same update ZIP with --rollback. Account data stays in PostgreSQL. Keep the database key.

## Development

backend/accounts.py manages scoped changes, sessions, revision checks and vector ranking. backend/api.py serves the app and the streaming API. migrations/versions holds the database schema. web/js/workspace.js implements sign-in, import and storage requests. web/js/app.js handles chat menus. The MiniLM browser worker produces 384-dimensional vectors. PostgreSQL ranks candidate passages by cosine distance; if ranking fails, the browser can use its own scores. This is intended for a small personal collection. Items load together at sign-in.

Run python -m unittest discover -s tests -v for the browser-mode backend tests. For an end-to-end check, create two accounts, save a disposable note and two chats in one account, delete one thread and reload. Verify that only one thread remains, that the other account starts empty and that the saved note is still searchable after clearing all chats.
