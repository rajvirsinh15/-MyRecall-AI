# Phase 1 · Conversations and memory

Start with python run.py in the project root. The original IndexedDB database, passphrase, local port and key prompt are unchanged. Close other tabs before upgrading. After startup, use Ctrl+Shift+R in the same browser profile. The first local vector search can be slower while MiniLM initializes.

## Try it locally

1. Save “My automobile needs repairs on Friday.” Ask “When does the car need fixing?” Look for MiniLM + keywords next to the answer. Keyword search remains available if the model fails.
2. Type “My target company is Acme.” Use Review suggested memory. A conflict with a saved target company opens a comparison. Cancel to preserve the old note, save separately, or review the updated note and click Save. Check previous versions in the editor. The comparison uses English patterns for names, target companies, cities, roles and preferences. It cannot detect every change or resolve contradictions automatically.
3. Ask about a relative whose name you have never saved. Missing facts should have no source card. Source cards link to current notes, which may change after a chat. A valid citation number is not proof the answer is correct.

## With Groq enabled

The model preference starts with openai/gpt-oss-20b. Check Local mode → Test & enable Groq after a restart or reload. Ask “Which internship should I prioritize?” and follow up with “What should I practice for it?” in the same chat. The assistant is prompted to distinguish facts from recommendations and ask for missing preferences. New chat resets prior turns. Previously saved memories are still searchable.

Streaming uses POST /chat with server-sent events. Only visible response text is forwarded. Cloud replies can use the current question, up to five matched excerpts and Groq exchanges from the last four turns. Local greetings, summaries and task lists are handled on device. Temporary chat disables history storage, not cloud processing. A normal chat stores what you type even when you decline the separate memory suggestion. Avoid typing secrets. Extraction uses English rules, and requires explicit confirmation before a new note is saved. Earlier conversations and the content of old source cards are not rewritten.

## Maintenance

- web/js/intelligence.js handles follow-ups, suggestions, conflict checks, ranking, streaming and citation filtering.
- web/js/encoder.js runs a WordPiece tokenizer and quantized all-MiniLM-L6-v2 in a worker. Mean-pooled 384-dimensional vectors are normalized and scored by cosine similarity. They stay in memory. To bound latency, semantic ranking considers up to 96 short segments from the start of up to 80 recent items. Keyword search still scans full text. Similarity can return false matches.
- backend/conversation.py builds prompts and parses token events. Tests run with python -m unittest discover -s tests -v. Browser chat uses /chat instead of the older /ask endpoint.
- web/ml contains the Xenova/all-MiniLM-L6-v2 quantized ONNX model and tokenizer from https://huggingface.co/Xenova/all-MiniLM-L6-v2 (revision 751bff37182d3f1213fa05d7196b954e230abad9, Apache 2.0) and ONNX Runtime Web 1.18.0 from npm (MIT). Licenses are included. The model SHA-256 is afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1.

## Rollback

Stop the server and close the application tabs. From the project root, run the original update ZIP with the --rollback argument. Keep the adjacent MyRecall-before-phase1.zip file. The installer checks the previous source hashes and refuses to overwrite unexpected edits. It backs up changed code only. Your browser data is separate and is never restored or erased by the installer.
