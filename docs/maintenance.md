# Maintaining MyRecall

Keep one working directory. Use Git history for revisions. To start a local history from this directory, run git init, review git status, then stage only the paths below after checking for personal data.

```powershell
git init
git add .gitignore README.md run.py accounts.py requirements.txt compose.yaml migrations backend web docs tests vendor
git diff --cached --stat
git commit -m "Organize MyRecall application and tests"
```

A commit stays on your computer until you configure a remote and push. Never include a browser profile, exported notes, credentials or personal files in the repository.

| Change | File |
| --- | --- |
| Startup and hidden input | run.py |
| Browser routes and request checks | backend/server.py |
| Chat model order and vision model | backend/models.py |
| Cloud requests, prompts, transcription and errors | backend/groq.py |
| PDF and Office readers | backend/documents.py |
| Layout and colors | web/index.html and web/style.css |
| UI events, editor, tasks and chat | web/js/app.js |
| Local ranking, synonyms and profile rules | web/js/search.js |
| Browser requests and key pattern check | web/js/api.js |
| Encryption and IndexedDB writes | web/js/storage.js |
| Uploads and calendar files | web/js/media.js |
| Icons and wave | web/js/graphics.js |
| Cached app assets | web/sw.js |
| Offline provider and route tests | tests/test_gateway.py |

## Verify a change

Run the suite from the project root. The tests simulate provider replies without using credentials.

```powershell
python -m unittest discover -s tests -v
```

Restart Python after backend changes. For web changes, update cacheName in web/sw.js and add new public files to its list. Close previous tabs and use Ctrl+Shift+R. Never cache API requests or personal data. Keep the port, IndexedDB name, object store and record format stable unless you implement a migration.

Before a release, try saving, editing and searching a disposable note, importing a trusted file and reloading after locking. Check local mode without a key. Check the Groq badge with a non-sensitive fact only if cloud access is available.

## Included dependencies

The vendor/pypdf directory contains pypdf 6.21.4 with its license. web/ocr contains Tesseract.js 6.0.1, tesseract.js-core 6.0.0 and English best_int data from @tesseract.js-data/eng 1.0.0 with license files. Keep third-party code separate from feature edits. Track upstream advisories, review licenses and retest imports and screenshot OCR when updating these libraries.
