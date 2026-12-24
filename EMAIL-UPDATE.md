# Email update for MyRecall AI 7.0

Stop the Python app with Ctrl+C. Leave Docker running. Keep a copy of backend/reminders.py and backend/mail_codes.py outside the project. Extract this ZIP into the existing folder containing accounts.py. Merge backend and tests. This package contains no accounts, database, passwords or deployment configuration. It changes email formatting only.

Restart with python accounts.py --gmail and enter credentials at the terminal prompts. Open Settings & backup → Notifications → Send test email. The test has a delivery confirmation design. To see the task design, enter “Remind me in 2 minutes to prepare for NielsenIQ interview”, choose At due time, select Email reminder and save. Check the inbox and Spam. Test the signup code with a separate invited test account. Never share the code.

HTML email clients can vary. Plain-text copies are included. Task titles appear in the subject and body, up to 120 characters. The hosted app links to Tasks over HTTPS. Local emails explain where to open Tasks on the computer.

## Phase 8 after the email check

Use DEPLOY.md from the original project. If transferring the project, package a clean copy of 7.0 with this update applied. Never send your live private folder, backups or environment files. Use an HTTPS site and configure the invited addresses. Do not run setup again on an existing configured server. For an existing hosted installation, back up before applying the same source files and rebuilding with python3 deploy.py up.

1. On Android use Chrome → Install app. On iOS 16.4+ use Safari → Share → Add to Home Screen. Open the installed app, sign in on a private device and select Phone & morning alerts → Enable / save. Reopen the panel and use Test push.
2. Set a reminder three minutes ahead with Phone push and task previews enabled. Disable other channels for this test. Close the app normally and lock the phone. Check the task title and time, then tap to open it. If action buttons are hidden, use the task editor.
3. Set a morning summary before noon in the device time zone. Confirm the next summary includes the right count. Enable summary names only on a private device.
4. Test two different invited accounts with fictional tasks. Confirm each sees only their own tasks and alerts. Sign out of one account and confirm new alerts stop there. Enable the device again after signing back in.
