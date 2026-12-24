# MyRecall 4.0 on your computer

## Upgrade from 3.1.2

Stop the server and close MyRecall windows. Use Settings & backup → Export JSON beforehand if you need a copy. Exports contain private data. Back up PostgreSQL separately if you use it. The update ZIP checks source versions and backs up only changed source files in a sibling ZIP. Run it from the existing folder containing accounts.py. The existing private/postgres.key and Docker volume belong together. Never delete either while the database is needed.

```powershell
python "$HOME\Downloads\MyRecall-Phase4-Update.zip"
python accounts.py
```

A clean installation can instead extract MyRecall-4.0.zip and run python accounts.py inside the extracted project. An existing Docker volume needs its original database key. Use the existing project for that case. If you keep multiple copies, only one server can listen on port 8765. The new database schema is applied on the first account launch. Code rollback alone cannot undo that change. Use a matched database backup when reverting a migrated installation.

## User access

Open http://127.0.0.1:8765/login in Chrome. Create an account or sign in with your earlier PostgreSQL username. Credentials are separate from the Groq API key. Use a unique 12–256 character password. The usual session lasts up to 8 hours. Stay signed in extends it to 7 days. Use Sign out at the bottom left. In Settings & backup → Account & security:

- Generate one recovery code and store it outside the app. Only its digest is retained. New codes invalidate earlier ones. A password reset or change signs out all sessions and clears the code. Generate a new one afterwards.
- Inspect session expirations, sign out other sessions, change password or delete this account. Account deletion permanently removes its database entries and vectors. Independent exports, browser copies, backups, audit events and submitted feedback remain.
- Send feedback only when you want the admin to read it. Never include private notes or credentials.

Use Forgot password with the saved recovery code or an enabled verified email address. Without either method, lost user passwords cannot be recovered by the app.

## Optional email codes

The default configuration uses local accounts and recovery codes. For SMTP with implicit TLS on port 465, set both variables in the terminal before launch. For example, use a Gmail account with two-step verification and an app password if your provider supports it.

```powershell
$env:MYRECALL_SMTP_HOST = "smtp.gmail.com"
$env:MYRECALL_SMTP_USER = "sender@example.org"
python accounts.py
```

Enter the SMTP app password only at the hidden prompt. With SMTP enabled, new accounts must verify an email. Codes expire after ten minutes or five incorrect attempts. Wait a minute to resend. Restarting clears pending codes. Existing accounts without email can still use recovery codes. Turning off SMTP returns registration to local mode and disables email resets.

## Administrator

Open http://127.0.0.1:8765/admin/login in a separate browser profile. There is one local administrator. Use the console password chosen on first launch. An admin session expires after 30 minutes. To replace the admin password on your own trusted computer, stop the server and run `python accounts.py --reset-admin`. This invalidates admin sessions. The admin page shows registered usernames, sign-in and suspension state, recent events, aggregate AI request attempts from the last 24 hours, system health and submitted feedback. AI counts include connection tests and failed requests. They do not represent billing. Suspending a user revokes sessions. Unsuspending requires a new sign-in. A tab can display previously downloaded content until it refreshes. The workspace checks its session every 30 seconds and on focus.

## Privacy and storage

User and admin cookies are independent. Sign out of both before leaving the computer. The admin panel cannot read user entries. Anyone with full access to the host, Docker or database can inspect unencrypted database contents or replace operator credentials. Use a trusted OS account. Local HTTP uses HttpOnly, SameSite=Strict cookies, loopback binding and origin checks. No internet hosting or public registration protection is provided. Authentication attempts are limited to 12 per minute across the process. Activity and feedback are stored locally.

Browser mode runs with `python run.py` and has no account login. Its browser data is separate and can be accessible to other users sharing this Chrome profile. Use separate OS/browser profiles. To copy your own collection into a new, empty account, select Settings & backup → Copy browser data in the original browser profile. The original stays in place. Cloud answers remain optional. Groq processes submitted prompts and selected context when enabled. There is no Google sign-in in this release.

Stop the Python server with Ctrl+C. Run `python accounts.py --stop` to stop the database container without removing its volume.
