# MyRecall 4.2

Run the update from your existing 4.0 or 4.1 project with the server stopped. The code backup is separate from PostgreSQL. Back up the database before upgrading. The first account launch from 4.0 adds the reminder schedule table. Continue using the same Docker volume and private/postgres.key.

Start Docker Desktop, then run `python accounts.py --gmail`. Enter the sending mailbox and its dedicated Google app password at the hidden SMTP prompt. Only the operator sets up mail. Never give MyRecall a regular Gmail password. Another SMTP sender with TLS on port 465 can use the environment variables described in docs/phase4.md.

1. Open http://127.0.0.1:8765/login and select Create account.
2. Enter your email and request an eight-digit code. Check spam. Codes expire in ten minutes. Five incorrect attempts invalidate a code. Allow a minute between requests.
3. Verify the code, choose your username and set a unique MyRecall password of at least 12 characters. Complete this step within ten minutes.
4. Sign in with the verified email and MyRecall password. Use Forgot password to request a reset code or use your saved recovery code. Usernames remain visible on profiles. Admin access remains separate at /admin/login.

If you already have a username-only account, use Older account without email? and your original credentials. Open Settings & backup → Notifications and link your own mailbox with your current MyRecall password and a verification code. Then sign out and sign in by email. Do this before creating another account. Separate accounts cannot share a verified address.

With mail disabled, existing users can still sign in. New signup and email codes require a configured sender. The browser-only launcher run.py does not offer accounts.

To test, open Settings & backup → Notifications and use both test buttons. Save a task three minutes ahead with At due time, Windows laptop alert and Email reminder selected. See docs/notifications.md for privacy, retry and uptime details. These are task alerts, not automatic interpretation of chat messages.
