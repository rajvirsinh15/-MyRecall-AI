import { account, headers, vectorScores } from "./workspace.js";
import { retrieve } from "./search.js";
import { looksLikeKey } from "./api.js";
let worker;
function similarity(query, lines) {
  return new Promise((resolve, reject) => {
    worker ??= new Worker("/js/encoder.js");
    const fail = () => {
      clearTimeout(timer);
      worker?.terminate();
      worker = null;
      reject(Error("MiniLM unavailable"));
    };
    const timer = setTimeout(fail, 30000);
    worker.onerror = fail;
    worker.onmessage = ({ data }) => {
      clearTimeout(timer);
      if (data.error) fail();
      else resolve(data);
    };
    worker.postMessage({ query, lines, database: !!account });
  });
}
export function related(q) {
  return /^(?:and |what about|how about|why\b|which one|where (?:is it|was that)|tell me more|explain (?:that|it)|make |rewrite |summari[sz]e (?:that|it)|can you (?:expand|rewrite|explain|summarize))|\b(?:there|those|these|them|it|its|that company|that role|that one)\b/i.test(
    q,
  );
}
const family =
  /\b(father|dad|mother|mom|brother|sister|wife|husband|son|daughter)\b/i;
export async function rank(q, notes, history) {
  if (/^(recent memories|open tasks)$/i.test(q))
    return { matches: retrieve(q, notes), engine: "Local" };
  const relative = q.match(family)?.[0].toLowerCase();
  const needed = relative
    ? new RegExp(
        "\\b" +
          ({
            dad: "(dad|father)",
            father: "(dad|father)",
            mom: "(mom|mother)",
            mother: "(mom|mother)",
          }[relative] || relative) +
          "\\b",
        "i",
      )
    : null;
  const follow = related(q) && !relative;
  const previous = history.at(-1);
  const context =
    follow && previous ? notes.filter((m) => previous.ids.includes(m.id)) : [];
  const query = follow && previous ? previous.q + " " + q : q;
  const eligible = notes
    .filter((m) => !needed || needed.test(m.text))
    .filter((m) => !looksLikeKey(m.text));
  const hits = retrieve(query, eligible);
  const candidates = [];
  for (const m of eligible.slice(0, 80)) {
    for (const line of m.text
      .slice(0, 1400)
      .split(/\n|(?<=[.!?])\s+/)
      .filter(Boolean)
      .slice(0, 6)) {
      if (!needed || needed.test(line))
        candidates.push({ m, line: line.slice(0, 480) });
    }
  }
  let engine = "Keywords";
  const selected = new Map();
  for (const m of context.slice(0, 2)) {
    const current = eligible.find((n) => n.id === m.id);
    if (current) selected.set(m.id, { m, line: current.text.slice(0, 950) });
  }
  for (const hit of hits)
    if (!selected.has(hit.m.id) && (!needed || needed.test(hit.line)))
      selected.set(hit.m.id, hit);
  if (candidates.length) {
    try {
      const pool = candidates.slice(0, 96);
      const result = await similarity(
        query,
        pool.map((x) => x.line),
      );
      let scores = result.scores;
      engine = "MiniLM + keywords";
      if (account) {
        try {
          const ranked = await vectorScores(pool, result);
          if (ranked.every(Number.isFinite)) {
            scores = ranked;
            engine = "MiniLM + pgvector";
          }
        } catch {
          engine = "MiniLM · local fallback";
        }
      }
      const sorted = pool
        .map((item, i) => ({ ...item, score: scores[i] }))
        .sort((a, b) => b.score - a.score);
      for (const hit of sorted) {
        if (hit.score < Math.max(0.39, sorted[0].score - 0.12)) break;
        const existing = selected.get(hit.m.id);
        if (!existing) selected.set(hit.m.id, hit);
        else if (
          !existing.line.includes(hit.line) &&
          existing.line.length < 960
        )
          existing.line += " " + hit.line;
      }
    } catch {
      engine = "Keywords · model unavailable";
    }
  }
  return { matches: [...selected.values()].slice(0, 5), engine };
}
export function suggestion(q) {
  if (
    /\?|\b(password|secret|api key|token|passphrase|otp|pin|account number)\b/i.test(
      q,
    ) ||
    looksLikeKey(q)
  )
    return "";
  return q
    .split(/(?<=[.!])\s+/)
    .filter((s) =>
      /^(?:my (?:name|goal|target|preferred|favorite|favourite|interview|company|deadline|college|university|role|job|city)|i (?:am|live|work|study|prefer|like|want|moved|started|have|plan)|i['’]m)\b/i.test(
        s,
      ),
    )
    .join(" ")
    .slice(0, 800);
}
const fields = [
  [
    "company",
    /\b(?:my )?(?:current |new )?(?:target|preferred|dream) company (?:is |has changed to )?(.+)/i,
  ],
  ["name", /\bmy name is (.+)/i],
  ["city", /\b(?:i (?:now )?live in|my (?:current |preferred )?city is) (.+)/i],
  [
    "role",
    /\b(?:my (?:preferred |target |current )?(?:role|job|career goal) is|i want to (?:become|be)) (.+)/i,
  ],
  ["preference", /\bi prefer (.+)/i],
];
const sentences = (text) => text.split(/(?<=[.!?])\s+|\n/).map((s) => s.trim());
export function conflict(value, notes) {
  for (const [name, pattern] of fields) {
    const incoming = sentences(value).find((s) => pattern.test(s));
    if (!incoming) continue;
    const clean = (s) =>
      s
        .match(pattern)[1]
        .toLowerCase()
        .replace(/[.!?]+$/, "")
        .trim();
    for (const m of notes) {
      if (m.kind !== "Note") continue;
      const old = sentences(m.text).find((s) => pattern.test(s));
      if (old && clean(old) !== clean(incoming))
        return { name, m, old, updated: m.text.replace(old, () => value) };
    }
  }
}
export function cited(text, matches) {
  text = text.replace(/【\s*(\d+)\s*】/g, "[$1]");

  if (
    /(?:don['’]t|do not) (?:know|have)|no (?:saved |relevant )?information|not (?:provided|mentioned|specified|available)|cannot determine/i.test(
      text,
    )
  )
    return { answer: text.replace(/\[\d+\]/g, ""), ids: [], missing: true };
  const ids = [];
  const answer = text.replace(/\[(\d+)\]/g, (_, n) => {
    const id = matches[Number(n) - 1]?.m.id;
    if (!id) return "";
    if (!ids.includes(id)) ids.push(id);
    return "[" + (ids.indexOf(id) + 1) + "]";
  });
  return { answer, ids };
}
export async function streamChat(packet, display) {
  const body = JSON.stringify(packet);
  if (looksLikeKey(body))
    throw Error("Possible key in context. Start a new chat.");
  const r = await fetch("/chat", {
    method: "POST",
    headers: headers(),
    body,
  });
  if (!r.headers.get("content-type")?.includes("text/event-stream"))
    throw Error((await r.json()).error || "Restart the updated server.");
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "",
    answer = "";
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    pending += part.value;
    const frames = pending.split("\n\n");
    pending = frames.pop();
    for (const frame of frames) {
      const event = JSON.parse(frame.slice(6));
      if (event.error) throw Error(event.error);
      if (event.done && answer.trim()) return answer;
      if (event.text) {
        answer += event.text;
        display(answer);
      }
    }
  }
  throw Error("No complete answer. Please retry.");
}
