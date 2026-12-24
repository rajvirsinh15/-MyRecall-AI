import { request } from "./api.js";
function dataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}
export async function upload(f, edit, toast) {
  if (!f) return;
  if (f.size > 8000000) return toast("Choose a file under 8 MB.");
  const ext = f.name.split(".").pop().toLowerCase(),
    m = { name: f.name, kind: "Document" };
  try {
    if (["txt", "csv", "md"].includes(ext)) m.text = await f.text();
    else if (["pdf", "docx", "pptx", "xlsx"].includes(ext))
      m.text = await request(ext, f);
    else if (
      ["jpg", "jpeg", "png", "webp", "webm", "wav", "mp3", "m4a"].includes(ext)
    ) {
      m.kind = ["jpg", "jpeg", "png", "webp"].includes(ext) ? "Image" : "Audio";
      m.media = await dataURL(f);
    } else throw Error("Unsupported file type.");
    if (m.text?.length > 150000)
      throw Error("Choose a file under 150,000 characters.");
    edit(m);
  } catch (err) {
    alert(err.message);
  }
}
export function calendarFile(text, { due: date, clock, lead, repeat }, id) {
  if (!clock) return alert("Choose a time first.");
  if (!date || !text.trim()) return alert("Enter a task and due date first.");
  const summary = text
    .trim()
    .replace(/[\r\n,;\\]/g, " ")
    .slice(0, 60);
  const start = date.replaceAll("-", "") + "T" + clock.replace(":", "") + "00";
  const stamp =
    new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const file = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//MyRecall//Tasks//EN",
    "BEGIN:VEVENT",
    "UID:" + id + "@myrecall.local",
    "DTSTAMP:" + stamp,
    "DTSTART:" + start,
    ...(["daily","weekly","monthly"].includes(repeat)?["RRULE:FREQ="+repeat.toUpperCase()]:[]),
    "DURATION:PT30M",
    "SUMMARY:" + summary,
    "BEGIN:VALARM",
    lead ? "TRIGGER:-PT" + lead + "M" : "TRIGGER:PT0S",
    "ACTION:DISPLAY",
    "DESCRIPTION:"+summary,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
  a.download = "Reminder.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
