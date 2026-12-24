# MyRecall AI 8.0 · Memory centre

## Windows upgrade from 7.5

Use MyRecall-8.0-Update.zip for an existing 7.5 installation. It contains web files, a test and this guide. Your existing email templates, private folder and PostgreSQL schema stay in place. The full MyRecall-AI-8.0.zip is for fresh installs and hosted builds.

Close all MyRecall tabs. Press Ctrl+C in the Python terminal and leave Docker running. Run the following in PowerShell. Adjust the archive path if you saved it elsewhere.

```powershell
Set-Location 'D:\MyRicall\MyRecall-AI'
Copy-Item .\web (".\web-before-80-" + (Get-Date -Format yyyyMMdd-HHmmss)) -Recurse -ErrorAction Stop
Expand-Archive "$HOME\Downloads\MyRecall-8.0-Update.zip" -DestinationPath . -Force -ErrorAction Stop
python accounts.py --gmail
```

Reopen http://127.0.0.1:8765/ and press Ctrl+F5. Look for 8.0 in the sidebar. If the old interface remains, close all other tabs and installed windows and reopen. Do not clear browser storage. To revert the interface, stop the app and restore the backed-up web folder. This does not undo changes you made to saved notes.

## Try a memory correction

1. Save “My target company is Microsoft. I live in Vadodara.” as a test note in an empty test workspace. For real data, start with your existing notes instead.
2. Ask “What is my target company?” and open the cited note.
3. In the same chat, type “Change it to NielsenIQ”. Review the comparison, then review the full note. Choose Save to confirm, or Keep current to decline.
4. Ask “What was it before?” and then “Where do I live?” The previous version should contain Microsoft, and the home city should still be Vadodara. Open the note’s Previous versions section to review or restore one of the last five edits.
5. Ask “What is my target company?” then “Remind me about that tomorrow at 7 PM”. Review the text and time before saving.

## What the app recognises

The memory centre groups common English statements about name, home city, preferred city, target company, employer, current role, target role, minimum stipend, university, course, favourite car and favourite food. Start a note with “My target role is …” or “I live in …”. Keep one statement per sentence. A note can contain multiple sentences. The centre reads saved notes on demand and does not create a separate profile database.

The centre flags conflicting values and notes with matching text after case, spacing and trailing punctuation are normalised. Tap each source to review, edit or delete it. Nothing merges automatically. Some notes can be missed, especially complex or non-English wording. Use My memories for the complete list. Hindi and Gujarati reminder commands remain available.

Contextual changes use the most recent compatible answer in the same chat. Deleted, edited, ambiguous or file-only sources cannot be used for a shortcut correction. Name the detail explicitly if the context is missing. Previous chats can still quote earlier values. Editing a note does not erase old chat messages. Use chat history controls if needed.

## Optional suggestions

Schedule an interview, meeting, exam or presentation between 90 minutes and 72 hours ahead. Return to New chat. A suggestion can open a preparation reminder one hour before the event, or one day before when the event is more than 26 hours away. Review the proposed time, change it or dismiss the suggestion. No alert is scheduled until you save. A saved preparation reminder is a separate task, so reschedule it separately if the event moves. Conflicting notes and duplicate reviews appear first. Dismissal is stored per browser and workspace. Suggestions refresh when you return to the home screen and do not run in the background.

Ask “When is my next interview?” and “How long until then?” for a scheduled task with a date and time. These lookups use the device clock and local time. The new structured lookups run locally. Existing cloud chat still sends selected context to Groq when enabled. No hosting changes or mobile push configuration are included.

## Tests

Run node tests/v8.mjs with Node 24. The application itself does not need Node. For the full app, also see DAILY.md and DEPLOY.md.
