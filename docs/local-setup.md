# MyRecall 6.0

Read [Deploy MyRecall](../DEPLOY.md) for Docker and HTTPS. The following instructions cover the original laptop mode only.

A personal memory assistant with searchable notes, chat, files and reminders. Choose one server at a time. The two modes have separate storage.

## Accounts and administration on Windows

1. Install Python 3.11 or 3.12 and start Docker Desktop with Linux containers. Stop the previous server with Ctrl+C and close MyRecall tabs.
2. In the project folder run `python accounts.py`. The launcher installs the account dependencies and starts PostgreSQL. On first use choose a unique admin password at the hidden prompt. Press Enter at the Groq prompt to skip cloud answers.
3. Open [User sign in](http://127.0.0.1:8765/login) and create a personal account. Use a different password. Open Settings & backup → Account & security and generate a recovery code. Store it in a password manager.
4. Use the [Admin console](http://127.0.0.1:8765/admin/login) with the separate password. Sign out of each role separately.

See [Phase 4 setup](phase4.md) for existing databases, SMTP codes, local storage and privacy. This is a loopback-only project for a trusted machine. Do not publish it directly.

## Browser-only mode

Use Python 3.11 or newer and Edge or Chrome. Stop any previous MyRecall server with Ctrl+C and close its tabs. Extract the folder once. In PowerShell, open the directory containing run.py and run

```powershell
python run.py
```

Press Enter at the key prompt to work locally. For cloud answers, paste your Groq key at that hidden prompt and press Enter. The server opens http://127.0.0.1:8765. Keep the terminal running. Stop it with Ctrl+C. The same command works every time. No npm install, environment file or PowerShell policy change is needed.

For an upgrade, use the same browser profile and exact address as before. If another browser opens, close that tab and use the original browser. Keep existing site data. Use one tab at a time to avoid overlapping writes. If an old page appears, press Ctrl+Shift+R.

## First memory

Send “Remember my interview is Friday at 11 AM” and confirm Save. Ask “When is my interview?” Open the source to edit it or make a task. Local search supports MiniLM and keyword matching. Profile summaries and greetings run locally.

To install the PWA, use the browser’s install option when available. Cached pages support local search offline. Start the Python server for document parsing, cloud features and updates.

## Optional Groq setup

1. Open https://console.groq.com/keys in your own browser. Choose a dedicated project if available. Create a key named MyRecall-local with a suitable expiry. Limit permissions and usage where the console allows.
2. Save the key in a password manager. Enter it only at the hidden terminal prompt. Never put it in chat, a command, a screenshot, source code or a Git commit. Clear your clipboard and clipboard history after pasting.
3. Click Local mode, then Test & enable Groq. The server lists models and sends a short test prompt to up to four candidates. The terminal prints the working model. Model access and costs depend on your account. A new key in the same restricted project may produce the same error.
4. Ask a specific question about a saved note. Look for the Groq reply label. Refreshing resets chat to local mode. If a key leaks, revoke it in the console, stop the server and use a new key.

## Privacy

Use Settings & backup → Set a passphrase to encrypt the saved collection. Keep the passphrase in a password manager. There is no recovery. Read [Security](security.md) before saving sensitive information.

See [Maintenance](maintenance.md) for the source map, tests and update process.
