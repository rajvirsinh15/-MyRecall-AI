// Keep related fields together when retrieval matched only part of an offer.
const fields = [
  ["Role", /^(?:role|job title|position)$/i],
  ["Location", /^(?:city|location|work location)$/i],
  ["Stipend", /^(?:monthly stipend|stipend|pay|salary|compensation)$/i],
  ["Duration", /^(?:duration|internship duration|term|length)$/i],
  ["Skills", /^(?:technical skills|skills|skills required|required skills)$/i],
  ["Deadline", /^(?:deadline|application deadline|apply by)$/i],
];
function parse(m) {
  if (m.kind !== "Document" || !m.name) return null;
  const values = new Map();
  for (const line of m.text.split(/\r?\n/)) {
    const pair = line.match(/^\s*[-*]?\s*([^:]{2,40}):\s*(.{1,240})$/);
    if (!pair) continue;
    const field = fields.find(([, pattern]) => pattern.test(pair[1].trim()));
    if (!field) continue;
    if (values.has(field[0])) return null; // Multiple records in one file need full analysis.
    values.set(field[0], { label: pair[1].trim(), value: pair[2].trim() });
  }
  if (values.size < 3 || !values.has("Role")) return null;
  return values;
}
const cell = (s) => s.replaceAll("|", "/").replaceAll("\n", " ");
export function offerContext(question, matches, focused) {
  if (
    !/\b(?:internships?|offers?|stipends?|job|salary|roles?|positions?)\b/i.test(
      question,
    )
  )
    return null;
  const records = [];
  for (const hit of matches) {
    const values = parse(hit.m);
    if (!values) continue;
    const header = hit.m.text.trim().split(/\r?\n/)[0];
    const title =
      header.length < 130 && !header.includes(":")
        ? header
        : hit.m.name.slice(0, 120);
    const summary = Array.from(
      values.values(),
      (v) => v.label + ": " + v.value,
    ).join("\n");
    hit.line = (title + "\n" + summary + "\n" + hit.line).slice(0, 1500);
    records.push({ title, values, m: hit.m });
  }
  if (
    records.length < 2 ||
    !/^\s*(?:please\s+)?compare\b/i.test(question) ||
    /\b(?:choose|recommend|best|better|why|explain|prefer|should|pros|cons)\b/i.test(
      question,
    )
  )
    return null;
  if (focused && records.length !== matches.length) return null;
  const columns = fields
    .map(([name]) => name)
    .filter((name) => records.some((r) => r.values.has(name)));
  if (
    columns.length < 3 ||
    !records.every((r) => r.values.size === columns.length)
  )
    return null;
  const requested = question.split(/\b(?:based on|by|on|using)\b/i)[1];
  if (
    requested &&
    /\b(?:housing|accommodation|benefits|remote|insurance|travel|relocation|start|visa|bonus|perks|hours)\b/i.test(
      requested,
    )
  )
    return null;
  // In workspace mode vector matches may include unrelated notes.
  // Re-index the citations to match only the rows actually displayed.
  const displayed = new Set(records.map((r) => r.m.id));
  const sources = matches.filter((hit) => displayed.has(hit.m.id));
  matches.splice(0, matches.length, ...sources);
  const rows = records.map(({ title, values }, i) => [
    cell(title) + " [" + (i + 1) + "]",
    ...columns.map((name) => {
      const field = values.get(name);
      return cell(
        name === "Stipend" ? field.label + " · " + field.value : field.value,
      );
    }),
  ]);
  return [
    ["Offer", ...columns],
    columns.map(() => "---").concat("---"),
    ...rows,
  ]
    .map((row) => "| " + row.join(" | ") + " |")
    .join("\n");
}
