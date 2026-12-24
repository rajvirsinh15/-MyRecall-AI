# MyRecall AI 7.5

The home screen uses your display name, local date, next three scheduled tasks and three recent notes or files. Open your profile to change your display name or theme. Chat accepts reminders, questions and memories. Use Ask files to limit a question to selected documents. On a phone, the bottom bar opens Chat, Tasks, Memories and Dashboard. The top-left menu still opens all other controls.

The Tasks screen opens on unfinished tasks, ordered by deadline with undated tasks last. Today includes unfinished items due today. Overdue includes unfinished items past their scheduled time. Done shows completed tasks and All shows everything. Search works within a filter.

## Existing 7.0 installation on Windows

Use MyRecall-7.5-Update.zip in the existing folder containing accounts.py. This patch replaces web/index.html, web/style.css, web/sw.js, web/js/app.js and web/js/graphics.js. It does not include backend changes or database migrations. If you have local front-end edits, compare your backup before merging. Leave the private folder and Docker volumes in place.

Close MyRecall tabs. Stop the Python server with Ctrl+C. In PowerShell run these commands from the project folder. Change the path if needed.

```powershell
Set-Location 'D:\MyRicall\MyRecall-AI'
Copy-Item .\web (".\web-before-75-" + (Get-Date -Format yyyyMMdd-HHmmss)) -Recurse -ErrorAction Stop
Expand-Archive "$HOME\Downloads\MyRecall-7.5-Update.zip" -DestinationPath . -Force -ErrorAction Stop
python accounts.py --gmail
```

Reopen http://127.0.0.1:8765/ and press Ctrl+F5. Look for 7.5 in the sidebar. If the version still looks old, close every tab and installed app window for this site and reopen. Avoid clearing site data because browser-only memories may be stored there. To undo this patch, stop the server and restore the backed-up web folder.

## New installation or hosted deployment

The full MyRecall-AI-7.5.zip includes the HTML email templates. See START-HERE.txt for Windows and DEPLOY.md for HTTPS. Do not apply the smaller update over a fresh full 7.5 install. For a hosted upgrade, preserve private settings and database volumes, make a backup and rebuild the app container. The UI update does not publish a website or configure push.

## Check the update

1. Confirm existing notes are visible. Add a reminder in chat and save it. Verify its time in Your agenda or Tasks.
2. Try Today, Overdue, Done and All. Complete a one-time reminder and verify it moves to Done.
3. Switch the theme and check a chat, a file and a memory. Reload to check the saved appearance.
4. For HTTPS phone setup and device delivery tests, follow DAILY.md. Screenshots use fictional test records. No sample items are inserted by this release.
