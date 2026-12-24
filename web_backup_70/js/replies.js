// Escape every field before emitting a small set of fixed formatting tags.
// Raw HTML, links and images from the model are never activated.
function escape(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
function inline(line) {
  return escape(line)
    .replace(/&lt;br\s*\/?&gt;/gi, "<br>")
    .replace(/\*\*([^*\n]+)\*\*|`([^`\n]+)`/g, (_, bold, code) =>
      bold ? "<strong>" + bold + "</strong>" : "<code>" + code + "</code>",
    );
}
const cells = (s) =>
  s
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());
function divider(s) {
  return (
    s?.includes("|") &&
    cells(s).length > 1 &&
    cells(s).every((c) => /^:?-{3,}:?$/.test(c))
  );
}
export function formatReply(text) {
  const lines = text
    .replaceAll("\r", "")
    .split("\n")
    .flatMap((line) => {
      // Some stored replies have spaces where a table row ended.
      if (!/\|\s*:?-{3,}:?\s*\|/.test(line) || !/\|\s+\|/.test(line))
        return [line];
      const start = line.indexOf("|"),
        end = line.lastIndexOf("|");
      const rows = line.slice(start, end + 1).split(/(?<=\|)\s+(?=\|)/);
      if (rows.length < 3 || !divider(rows[1])) return [line];
      return [line.slice(0, start), ...rows, line.slice(end + 1)];
    });
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const s = lines[i].trim();
    if (!s) continue;
    if (s.startsWith("```")) {
      const code = [];
      while (++i < lines.length && !lines[i].trim().startsWith("```"))
        code.push(lines[i]);
      out.push("<pre><code>" + escape(code.join("\n")) + "</code></pre>");
    } else if (s.includes("|") && divider(lines[i + 1])) {
      const row = (v, tag) =>
        "<tr>" +
        cells(v)
          .map((c) => "<" + tag + ">" + inline(c) + "</" + tag + ">")
          .join("") +
        "</tr>";
      out.push(
        '<div class="grid-scroll" tabindex="0"><table><thead>' +
          row(s, "th") +
          "</thead><tbody>",
      );
      i++;
      while (lines[i + 1]?.includes("|")) out.push(row(lines[++i], "td"));
      out.push("</tbody></table></div>");
    } else if (/^#{1,6}\s/.test(s))
      out.push("<h3>" + inline(s.replace(/^#+\s+/, "")) + "</h3>");
    else if (/^[-*•]\s/.test(s)) {
      out.push("<ul>");
      do {
        out.push("<li>" + inline(lines[i].trim().slice(2)) + "</li>");
        i++;
      } while (/^[-*•]\s/.test(lines[i]?.trim() || ""));
      i--;
      out.push("</ul>");
    } else out.push('<div class="line">' + inline(s) + "</div>");
  }
  return out.join("");
}
