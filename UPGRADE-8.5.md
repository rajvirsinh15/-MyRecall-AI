# MyRecall AI 8.5

## Windows update from 8.0

Download MyRecall-8.5-Update.zip. Close your MyRecall windows and press Ctrl+C in the Python terminal. Leave Docker running. Use PowerShell in your existing project folder. Adjust the path if needed.

```powershell
Set-Location 'D:\MyRicall\MyRecall-AI'
Copy-Item .\web (".\web-before-85-" + (Get-Date -Format yyyyMMdd-HHmmss)) -Recurse -ErrorAction Stop
Expand-Archive "$HOME\Downloads\MyRecall-8.5-Update.zip" -DestinationPath . -Force -ErrorAction Stop
python accounts.py --gmail
```

Open http://127.0.0.1:8765/ and press Ctrl+F5. Check that the sidebar shows 8.5. Close all open tabs and installed app windows for this site if the old interface remains. Avoid clearing browser storage since it can contain browser-only records. To undo this UI update, stop the server and restore the backed-up web folder. This will not undo changes to your tasks or memories.

This package updates the web interface only and adds tests and documentation. No schema migration is needed from 8.0. Your backend, email templates, private keys and volumes remain in place. If you edited the web files yourself, compare them with the backup before merging.

For a new installation, use MyRecall-AI-8.5.zip and START-HERE.txt. For hosted upgrades follow DEPLOY.md and rebuild the web container. This update does not deploy a website.

## Try the changes

1. Use the top-left button to hide or show the sidebar. Navigation and recent chats scroll independently, keeping settings accessible at normal screen heights.
2. Check Agenda on Home or Dashboard. Upcoming shows the next three scheduled tasks. Overdue has its own tab. Select All tasks to open the complete list. Today's progress counts tasks due today, including overdue items from today. Completing a recurring occurrence in 8.5 counts towards that day's progress. Earlier releases did not record this completion date.
3. Use the circle to complete an occurrence, the clock to snooze a reminder for 10 minutes and the calendar to edit its date or time. A task with no alert channel has no snooze control. Changes to the date of a recurring task update its schedule. Snoozing a recurring task creates a separate one-time reminder.
4. The bell lists open reminders whose scheduled alert time has arrived. It is computed from the current workspace, not a provider delivery log. It includes existing overdue reminders. Open a reminder or use Mark all read. Dismissing a popup leaves the bell entry unread. Read state is local to this browser and account. Closing a task removes its due entry. Private reminders have their titles hidden in the bell. Device push permissions and morning summaries are still under Phone & morning alerts.
5. Suggestion buttons fill the composer for review. Send when ready. The microphone records a voice note. Existing user-renamed chat titles are preserved. New reminders use their task text as the conversation title. No extra model calls are required for the suggested prompts or titles.
6. For memory corrections and conversational follow-ups, see UPGRADE-8.0.md. For phone delivery and real-device testing, see DAILY.md.

The screenshots show sample data. No sample records are added to your account. The local UI tests used Chromium with simulated time and notifications. Run node tests/v85.mjs with Node 24 for the planner tests. Node is optional when running MyRecall.
