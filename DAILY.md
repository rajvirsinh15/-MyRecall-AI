# MyRecall AI 7.0

## Try the chat in two minutes

Open PowerShell in the extracted MyRecall-AI folder. Run `python run.py` and press Enter to use local mode. Open http://127.0.0.1:8765/ on the same computer. This browser-only trial supports chat reminders, the Today’s plan button and in-app controls. Keep the tab open. Use the account server below for phone delivery.

| Try typing | What happens |
| --- | --- |
| Remind me to call Mom daily | MyRecall asks for a time. Reply “tomorrow at 7 PM” and review the first date. |
| Remind me tomorrow at 5 PM | It asks what to remind you about. Reply “Send the invoice”. |
| Remind me in 2 minutes to check my email | Review and save a one-time alert. Times round up to the next minute. |
| मुझे रोज सुबह ७ बजे पानी पीने की याद दिलाना | Daily reminder at 7 AM |
| મને કાલે સાંજે ૭ વાગ્યે દવા લેવાની યાદ અપાવજો | Tomorrow at 7 PM |
| Today / आज के काम / આજનાં કામ | Today’s open tasks, sorted by time |

Use normal chat with no files selected. The parser supports common phrases, today, tomorrow, intervals, AM/PM and 24-hour time. For specific weekdays, unusual wording, or unclear dates, use Choose manually and select the first date in the calendar. Review the text, time, repeat interval and channels before saving. For free conversation in Hindi, Gujarati or English, configure Groq and enable it in chat. The interface is mainly in English. Groq receives the messages and selected context used for cloud replies. No live model is required for the examples above.

## Upgrade an existing installation

1. Keep the entire original folder and database. For browser-only data use Settings & backup → Export JSON. For account data run `python deploy.py laptop-backup` on Windows or `python3 deploy.py backup` on a hosted server while the original database is running. Protect the backups.
2. Stop the old app. For a hosted install use `python3 deploy.py stop`. Extract this release separately and merge the contents of MyRecall-AI into the original project directory, replacing source files. Keep existing private files, deployment settings, folder name and Docker volumes. Never delete the volumes or share a working folder.
3. Restart with the original launcher. On Windows use `python accounts.py --gmail` for email. For an existing deployment run `python3 deploy.py up` and `python3 deploy.py check`. The account server installs dependencies and runs migration 004_push on startup. Close old tabs and reopen. If rolling back, restore the matching backup.
4. For a new invite-only site follow DEPLOY.md. Use a trusted HTTPS domain, the single app worker, and a valid sender email. Permit outbound HTTPS to your users’ push services. The server generates its Web Push identity in PostgreSQL. Never share database credentials or backups. No paid push service or separate push key setup is needed.

## Give friends access

Invite each friend's email during hosted setup. Share just your HTTPS login link ending in /login. Each friend registers with their own invited email and enters their email code. They should choose Stay signed in for 7 days only on a private device. The default session is eight hours. Sign-out and expiry stop new push delivery. After a new login enable device alerts again. The host database administrator can read stored content.

## Enable and test closed-app alerts

1. On iPhone or iPad with iOS 16.4 or later, visit the HTTPS site in Safari, tap Share → Add to Home Screen, open that icon and sign in there. On Android, open the HTTPS site in a supported browser such as Chrome and install it if desired.
2. Open the sidebar → Phone & morning alerts. Choose a morning time before noon or clear it to disable the summary. Choose whether names appear in the summary. Tap Enable / save and allow notifications. Repeat for each device.
3. Reopen Phone & morning alerts and tap Test push. Check that the alert appears. If blocked, check device permissions, Focus mode, internet access and session expiry.
4. Create “Remind me in 3 minutes to call Mom”. Check Phone push and Show task text, save, close the app and wait. Use fictional data first. Turn off browser notifications on that task to avoid duplicate channels. New device subscriptions do not automatically change old tasks.
5. The morning summary defaults to 8 AM in the device time zone. It counts today’s open tasks, with up to four names when enabled. Tap to open Tasks. A missed summary may arrive later that morning. Re-save device settings after changing time zones.

## How controls work

- Snooze moves a one-time task by ten minutes from now, rounded to the next minute. For repeats, it creates a separate one-time copy and advances the series.
- Done completes one occurrence. End series stops future occurrences. Reschedule opens the date and time editor and changes the schedule from that date forward.
- Weekly repeats use the first date’s weekday. Monthly tasks clamp to the last valid day, then recover the original day. Imported calendars handle invalid dates according to their own rules and do not sync back.
- The operating system decides which notification buttons appear. Tap the notification to see all three actions in the app. Actions open or focus MyRecall and require a valid session. A cold start may ask for confirmation. If editing another item, finish it first.
- Show task text controls browser, Windows and phone previews. In-app cards, chat history, emails and calendar files can contain task text. Device notifications may be visible to anyone nearby. Already delivered alerts cannot be revoked.

## Delivery limits and checks

Push is best effort. The server checks about every ten seconds, retries transient failures during a 30-minute window and relies on the browser’s push provider. The phone may delay alerts. Keep the server online. Browser-only reminders require an awake tab. For consistent timing, keep the task and device time zones aligned. Use an independent alarm for critical deadlines.

With dependencies installed run `python -m unittest discover -s tests`, `node tests/daily.mjs` and `node tests/v7.mjs` (Node 24). The app itself does not require Node.
