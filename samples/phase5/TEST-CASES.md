# Phase 5 acceptance tests

All companies, terms and people in these tests are fictional examples. The installer puts these files on disk without adding anything to your account. Use a separate test account if you want an empty workspace. Do not erase personal data.

## Start with an empty library

1. Open Chat → Ask your files. With no files available, expect instructions to upload one. Cancel.
2. Save a test note containing “My name is Mira. My target company is NielsenIQ. I study Python.” Send “Change my target company to Microsoft”. Expect a preview, with no change until you select Review update and Save. Start a new chat and ask “What do you know about me?” Expect Mira, Microsoft and Python.
3. Send “Change my target company to Pinebridge”. Select Keep current. The saved company should still be Microsoft.
4. Open the saved note from My memories. Expand Previous versions, select Restore this version for the original text, and Save. Check that NielsenIQ is back. Up to five earlier text versions are stored.

## Compare the two offers

5. In Chat use the paperclip to upload and save Riverstone.txt, Pinebridge.txt and Unrelated.txt one at a time. Avoid uploading this guide because it contains expected answers.
6. Start a new chat. Select Ask your files → Riverstone.txt and Pinebridge.txt → Use selected files. Ask “Compare the monthly stipends, cities and duration of these internships.” Local mode displays selected passages. With Groq enabled, expect a comparison that cites both sources. Verify Riverstone has INR 18,000 for six months in Vadodara and Pinebridge has INR 22,000 for four months in Ahmedabad.
7. Ask “Which internship lasts at least six months and pays at least INR 15,000 per month?” In Groq mode only Riverstone qualifies. Verify against the original file using Open source.
8. Ask “What is the sponsorship marker?” Neither selected document contains it. Check that ORANGE-731 and the unrelated sponsor payment do not appear. With Groq off, MyRecall returns passages for manual review.
9. Ask “Which internship provides accommodation?” Neither offer specifies accommodation. Check that Groq does not invent benefits. Check the files even if the response sounds confident.
10. Refresh the page and reopen the conversation. The two selected filenames should reappear. Click the filenames and choose All memories to leave file mode. A new chat also starts without file restrictions.
11. Optional, only on these test documents. Reopen the comparison chat with both sources selected. Open one fictional source, delete it, then ask again. Expect an unavailable-file warning until you choose sources again. Old chat answers may still quote the file. Deleting files and deleting chats are separate actions.
12. For a reminder test, save a task three minutes ahead with At due time, Windows laptop alert and Email reminder selected. Keep the server running and the laptop awake. Confirm the email and Windows popup separately. Check Settings & backup → Notifications for delivery status.

## Boundaries

File mode uses up to two relevant passages per file. It uses the current question and up to five selected files, without earlier chat turns. Repeat important details in follow-up questions. Each file needs searchable text. Groq receives filenames and excerpts when enabled. Model output can be wrong, so inspect the original sources. File selection persists after sending a question. Restoring a note only takes effect after Save.
