import { looksLikeKey } from "./api.js";
const $ = (s) => document.querySelector(s);
export function chooseFiles(notes, selection, modal, apply) {
  const files = notes.filter(
    (m) => m.name && m.text?.trim() && !looksLikeKey(m.text + " " + m.name),
  );
  modal(
    "Ask your files",
    '<p>Choose up to five saved files. Only their searchable text is used. With Groq enabled, the question, filenames and selected passages go to Groq.</p><input type="search" id="filter-files" aria-label="Search files" placeholder="Find a file"><div id="file-options"></div><p id="file-count" role="status"></p><div class="row"><button type="button" id="all-memory">All memories</button><button class="primary" id="use-files">Use selected files</button></div>',
  );
  const chosen = new Set(
    files.filter((f) => selection.includes(f.id)).map((f) => f.id),
  );
  function count() {
    $("#file-count").textContent = files.length
      ? chosen.size + " of 5 selected"
      : "No searchable files. Use the paperclip to upload a file and save it first.";
    $("#use-files").disabled = !chosen.size || chosen.size > 5;
  }
  function show() {
    const list = $("#file-options");
    list.replaceChildren();
    for (const f of files.filter((f) =>
      f.name.toLowerCase().includes($("#filter-files").value.toLowerCase()),
    )) {
      const label = document.createElement("label"),
        check = document.createElement("input");
      check.type = "checkbox";
      check.checked = chosen.has(f.id);
      check.onchange = () => {
        if (check.checked) chosen.add(f.id);
        else chosen.delete(f.id);
        count();
      };
      label.append(check, f.name);
      list.append(label);
    }
    count();
  }
  $("#filter-files").oninput = show;
  show();
  $("#all-memory").onclick = () => apply([]);
  $("#editor").onsubmit = (e) => {
    e.preventDefault();
    if (chosen.size && chosen.size <= 5) apply([...chosen]);
  };
}
function terms(text) {
  return new Set(
    (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [])
      .filter(
        (w) =>
          w.length > 1 &&
          !/^(what|how|where|when|which|file|files|the|their|with|and|compare|both|from|these|are|does|for|can|you|this|that|documents|about|summarize|please|them)$/.test(
            w,
          ),
      )
      .map((w) => (w.length > 4 ? w.replace(/s$/, "") : w)),
  );
}
// Overlap passages so short phrases crossing a boundary can still match.
export function passages(question, files) {
  const words = terms(question);
  return files.map((m) => {
    const parts = [];
    for (let start = 0; start < m.text.length; start += 530) {
      const part = m.text.slice(start, start + 620),
        tokens = terms(part);
      let score = 0;
      for (const w of words) if (tokens.has(w)) score += 1;
      parts.push({ score, start, part });
      if (start + 620 >= m.text.length) break;
    }
    const best = parts
      .sort((a, b) => b.score - a.score || a.start - b.start)
      .slice(0, 2)
      .sort((a, b) => a.start - b.start);
    const line = best
      .map((p, i) =>
        p.part.slice(i && p.start - best[0].start === 530 ? 90 : 0),
      )
      .join(
        best.length > 1 && best[1].start - best[0].start === 530 ? "" : " … ",
      );
    return { m, line: m.name.slice(0, 140) + " — " + line.trim() };
  });
}
export function correction(q) {
  if (
    q.length > 250 ||
    /[?\n]|\b(password|otp|token|secret|pin|if|maybe|might)\b/i.test(q)
  )
    return "";
  const match = q.match(
    /^(?:(?:actually|correction)[,:]?\s+)?(?:(?:change|update|set) my (target company|preferred city|name|target role) to|my (target company|preferred city|name|target role) (?:is now|has changed to|is))\s+([^.!?]+)[.!]?$/i,
  );
  if (!match) return "";
  return (
    "My " +
    (match[1] || match[2]).toLowerCase() +
    " is " +
    match[3].trim() +
    "."
  );
}
