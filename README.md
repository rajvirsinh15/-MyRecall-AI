# MyRecall AI 7.0

Start with [the 7.0 setup guide](DAILY.md) for recurring reminders, multilingual chat, Web Push and morning summaries.

A personal memory assistant for searching notes, comparing documents and scheduling reminders. MyRecall can find a note about “automobile repairs” when you ask “When does the car need fixing?” You can open the source, correct the memory and turn it into a task.

**Try it locally with Python 3.11 or 3.12.** The browser demo works without a paid service, email account or API key.

## Quick start

From the project directory, run the following command in a terminal.

```powershell
python run.py
```

Press **Enter** at the optional Groq prompt. Open [MyRecall on your computer](http://127.0.0.1:8765) if the browser does not open automatically. Stop the server with **Ctrl+C** before switching modes.

1. Save “My automobile needs repairs on Friday.”
2. Start a new chat and ask “When does the car need fixing?”
3. Open the source and check the date. The first semantic search may take longer while the browser loads MiniLM.

## Features

- **Memory search** combines keywords with semantic similarity. Review suggested corrections and restore previous versions of a note.
- **Document comparison** lets you select up to five searchable files. Inspect the retrieved excerpts and follow citations back to the original entries.
- **Media capture** supports local English OCR for images and optional cloud transcription for voice notes.
- **Task reminders** support daily, weekly and monthly schedules, account Web Push, morning plans, browser notifications, calendar exports and, in account mode, email and Windows desktop alerts.
- **Account management** includes email verification, password recovery, revocable sessions and a separate administrator sign-in.

## How retrieval works

| Stage | Implementation |
| --- | --- |
| Text extraction | JavaScript handles text input. Python extracts text from PDF and Office documents. Tesseract.js reads text from images. |
| General recall | A browser worker runs a quantized all-MiniLM-L6-v2 encoder with ONNX Runtime Web. It produces 384-dimensional embeddings. The app merges semantic hits with keyword and context matches. |
| Account storage | FastAPI resolves the signed-in user. PostgreSQL stores entries and pgvector computes cosine similarity within that account. |
| Selected files | The app ranks overlapping 620-character passages by matching terms and selects up to two passages per file. This mode excludes prior chat turns. |
| Response | Local mode displays matching evidence. Optional Groq generation uses selected context and streams responses with source references. |

A source reference helps you verify a claim. A limited excerpt can omit important context, so check the original before acting on an answer.

## Try a document comparison

Upload the fictional [Riverstone](samples/phase5/Riverstone.txt) and [Pinebridge](samples/phase5/Pinebridge.txt) offers. Choose **Ask your files**, select both files and ask the following question.

> Which internship lasts at least six months and pays at least ₹15,000 per month?

Riverstone qualifies at ₹18,000 per month for six months. Pinebridge offers ₹22,000 per month for four months. Ask about free accommodation next. Neither offer mentions it. See the [sample test cases](samples/phase5/TEST-CASES.md) for more checks.

## Windows account mode

Start Docker Desktop with Linux containers and use Python 3.11 or 3.12. The launcher sets up dependencies and a PostgreSQL database. For email verification and reminders, configure a dedicated sender using the [email and notification guide](docs/notifications.md).

```powershell
python accounts.py --gmail
```

Follow the terminal prompts. Use a dedicated Gmail app password for the sender. Each user creates a separate MyRecall password. Open [user sign-in](http://127.0.0.1:8765/login) or [administrator sign-in](http://127.0.0.1:8765/admin/login). Browser-only and account workspaces use separate storage.

## Privacy and operating limits

- Keep credentials, database files, exports and backups outside Git. Use the hidden prompts for credentials. Review staged files before every push.
- Browser-only mode stores data in IndexedDB and supports an optional passphrase. Account data is readable by the database operator.
- Enabling Groq can send questions, excerpts, filenames and relevant chat context to the provider. Cloud transcription sends the selected media. Use fictional samples for demos.
- Browser alerts require an open tab. Windows and email jobs require a running account server and database. Windows alerts also require an awake Windows desktop.
- The Linux deployment is designed for an invite-only pilot. GitHub Pages cannot run FastAPI, PostgreSQL or the reminder worker. See [deployment and recovery](DEPLOY.md) for Docker Compose and HTTPS setup.

## Project layout

| Path | Purpose |
| --- | --- |
| [web/](web/) | Browser UI, PWA, local models, retrieval and notifications |
| [backend/](backend/) | Python API, accounts, model integration and reminder processing |
| [migrations/](migrations/) | Alembic schema changes |
| [deployment/](deployment/) | Reverse proxy, database initialization and recovery |
| [tests/](tests/) | Automated checks for conversation handling, file scope, provider errors and deployment helpers |

## Tests

Use an isolated Python environment for development.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

For local setup details, see [the setup guide](docs/local-setup.md). For data handling, see [security notes](docs/security.md). Bundled dependencies include license notices in [web/ml](web/ml/), [web/ocr](web/ocr/) and [vendor/pypdf](vendor/pypdf/).
