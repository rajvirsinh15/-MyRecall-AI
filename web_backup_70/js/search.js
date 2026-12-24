const synonyms = {
  study: "education",
  studies: "education",
  studied: "education",
  pursu: "education",
  pursue: "education",
  student: "education",
  degree: "education",
  enrolled: "education",
  job: "career",
  company: "company",
  employer: "company",
  organisation: "company",
  laptop: "computer",
  pc: "computer",
  paid: "cost",
  price: "cost",
  spent: "cost",
  bought: "purchased",
  meeting: "appointment",
  niq: "nielseniq",
  college: "university",
  goal: "target",
  deadline: "due",
};
function tokens(text) {
  return [
    ...new Set(
      (text.toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) || [])
        .filter(
          (w) =>
            !"a an about am and are at be by can did do does for from had have how i in is it me much my of on please recall remember saved show tell that the there to was were what when where which who will with would you"
              .split(" ")
              .includes(w),
        )
        .map((w) => {
          w = w.replace(/(ing|ed|s)$/, (s, i) => (i >= 4 ? s : ""));
          return synonyms[w] || w;
        }),
    ),
  ];
}
export function retrieve(q, list) {
  if (/^recent memories$/i.test(q))
    return list.slice(0, 5).map((m) => ({ m, line: m.text.slice(0, 450) }));
  if (/^open tasks$/i.test(q))
    return list
      .filter((m) => m.kind === "Task" && !m.done)
      .map((m) => ({
        m,
        line: m.text.slice(0, 250) + (m.due ? " • " + m.due : ""),
      }));
  const words = tokens(q);
  if (
    words.includes("career") ||
    (words.includes("target") && /goals?/i.test(q))
  )
    words.push("internship", "company", "role", "job");
  if (/\b(where|which)\b/i.test(q) && words.includes("education"))
    words.push("university", "campus", "institute");
  return list
    .map((m) => {
      const hits = [];
      for (const part of m.text
        .split(/\n|(?<=[.!?])\s+/)
        .flatMap((s) => s.match(/.{1,600}/g) || [])) {
        const set = new Set(tokens([m.name, m.kind, part, m.due].join(" ")));
        const value = words.filter((w) => set.has(w)).length;
        if (value) hits.push({ value, part });
      }
      hits.sort((a, b) => b.value - a.value);
      return {
        score: hits[0]?.value || 0,
        line: hits
          .slice(0, 3)
          .map((h) => h.part)
          .join(" "),
        m,
      };
    })
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
}
// Keep greetings and profile summaries on device, even in cloud mode.
export function localIntent(q, list) {
  const plain = q
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (
    /^(?:(?:hi|hello|hey|namaste|good morning|good afternoon|good evening)(?: there| myrecall)? ?)?(?:how are you(?: doing)?(?: today)?|how s it going)?$/.test(
      plain,
    ) &&
    plain
  ) {
    return {
      answer:
        "Hello! I’m ready to help. Ask “What do you know about me?” for a summary, or type “Remember…” to save a detail.",
      matches: [],
    };
  }
  const question = plain.replace(/^(?:hello|hi|hey|please) /, "");
  if (
    !/^(?:what (?:do you|can you) (?:know|remember)(?: about me)?|what can you tell me about (?:me|myself)|who am i|tell me about (?:myself|me)|(?:summarize|summarise|show|describe) my (?:profile|personal information|background)|my profile)(?: so far)?$/.test(
      question,
    )
  )
    return null;
  const seen = new Set(),
    matches = [];
  for (const m of list) {
    if (m.kind !== "Note") continue;
    const lines = [];
    for (let part of m.text.split(/\n|(?<=[.!?])\s+/)) {
      part = part.trim().replace(/^remember[,: ]+(?:that )?/i, "");
      if (
        !/^(?:my |i |i['’]m |i['’]ve )/i.test(part) ||
        part.endsWith("?") ||
        /\b(?:password|passphrase|secret|otp|pin|token|api key|account number)\b/i.test(
          part,
        )
      )
        continue;
      const key = part.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      lines.push(part.length > 280 ? part.slice(0, 277) + "…" : part);
      if (lines.length === 6) break;
    }
    if (lines.length) matches.push({ m, line: lines.join(" ") });
    if (matches.length === 5) break;
  }
  return {
    matches,
    answer: matches.length
      ? "Here’s what you’ve told me in your saved notes.\n\n" +
        matches.map(({ line }, i) => "[" + (i + 1) + "] " + line).join("\n\n")
      : "I don’t have a personal summary yet. Save a note starting with “My name is…” or “I am studying…” and ask again.",
  };
}
