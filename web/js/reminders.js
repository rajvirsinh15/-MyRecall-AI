import { api, account } from "./workspace.js";
const $ = (s) => document.querySelector(s);
const leads = [
  [0, "At due time"],
  [5, "5 minutes before"],
  [15, "15 minutes before"],
  [60, "1 hour before"],
  [1440, "1 day before"],
];
export function taskFields(m, download) {
  const due = $("#due");
  due.value = m.due || "";
  $("#clock").value = m.clock || "09:00";
  const lead = $("#lead");
  for (const [value, title] of leads) lead.add(new Option(title, value));
  lead.value = m.lead ?? 15;
  const notify = $("#notify");
  notify.checked = !!m.notify;
  const state = $("#permission");
  if (account) {
    $("#calendar").insertAdjacentHTML(
      "beforebegin",
      '<label class="check"><input type="checkbox" id="laptop-alert">Windows laptop alert</label><label class="check"><input type="checkbox" id="email-alert">Email reminder</label><small id="delivery-hint">Checking notification settings…</small>',
    );
    const laptop = $("#laptop-alert"),
      email = $("#email-alert"),
      hint = $("#delivery-hint");
    laptop.checked = !!m.laptopAlert;
    email.checked = !!m.emailAlert;
    laptop.disabled = !laptop.checked;
    email.disabled = !email.checked;
    laptop.onchange = email.onchange = () => explain();
    api("reminders/status")
      .then((info) => {
        if (!hint.isConnected || info.owner !== account.owner) return;
        laptop.disabled = !info.laptop && !laptop.checked;
        email.disabled = !(info.mail && info.email) && !email.checked;
        hint.textContent =
          (info.mail && info.email
            ? "Email includes the first 120 characters of the task."
            : "Enable email in Settings & backup → Notifications.") +
          (info.laptop
            ? " Laptop alerts hide the task text."
            : " Windows alerts require the Windows server.") +
          " Keep the account server running.";
      })
      .catch(() => (hint.textContent = "Notification settings unavailable."));
  }
  const explain = () => {
    state.textContent = !notify.checked
      ? "Browser notifications require an open tab."
      : !("Notification" in window)
        ? "Notifications unavailable. Use the calendar file."
        : Notification.permission === "denied"
          ? "Blocked. Allow notifications in site settings or use your calendar."
          : Notification.permission === "granted"
            ? "Allowed. Keep MyRecall open. Alerts hide task text."
            : "Allow browser notifications to receive alerts.";
    due.required = !!(
      notify.checked ||
      $("#laptop-alert")?.checked ||
      $("#email-alert")?.checked
    );
  };
  notify.onchange = async () => {
    if (
      notify.checked &&
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      try {
        await Notification.requestPermission();
      } catch {}
    }
    explain();
  };
  explain();
  $("#calendar").onclick = download;
}
export function schedule() {
  return {
    due: $("#due").value,
    clock: $("#clock").value,
    lead: Number($("#lead").value),
    notify: $("#notify").checked,
    ...(account
      ? {
          emailAlert: $("#email-alert").checked,
          laptopAlert: $("#laptop-alert").checked,
          zoneOffset: new Date(
            $("#due").value + "T" + $("#clock").value,
          ).getTimezoneOffset(),
        }
      : {}),
  };
}
export function watchTasks(getTasks, scope, toast) {
  const key = "myrecall.alerts." + scope;
  const seen = new Set();
  function check() {
    const now = Date.now();
    let count = 0;
    let stored = [];
    try {
      stored = JSON.parse(localStorage.getItem(key) || "[]");
    } catch {}
    if (Array.isArray(stored)) for (const id of stored) seen.add(id);
    const active = [];
    for (const t of getTasks()) {
      if (t.kind !== "Task" || t.done || !t.notify || !t.due) continue;
      const deadline = Date.parse(t.due + "T" + t.clock);
      const trigger = deadline - t.lead * 60000;
      if (!Number.isFinite(trigger) || now > deadline + 86400000) continue;
      const id = t.id + "." + t.time;
      active.push(id);
      if (now < trigger || seen.has(id)) continue;
      seen.add(id);
      count++;
    }
    if (!count) return;
    try {
      localStorage.setItem(
        key,
        JSON.stringify(active.filter((id) => seen.has(id))),
      );
    } catch {}
    const body =
      count === 1
        ? "Task reminder. Open Tasks to review."
        : count + " task reminders. Open Tasks to review.";
    toast(body);
    if (!("Notification" in window) || Notification.permission !== "granted")
      return;
    const options = { body, tag: "myrecall-tasks" };
    const fallback = () => {
      try {
        new Notification("MyRecall", options);
      } catch {
        toast("Browser alert unavailable. Check Tasks.");
      }
    };
    if (navigator.serviceWorker?.controller)
      navigator.serviceWorker.ready
        .then((reg) => reg.showNotification("MyRecall", options))
        .catch(fallback);
    else fallback();
  }
  setInterval(check, 10000);
  document.addEventListener("visibilitychange", check);
  window.addEventListener("focus", check);
  setTimeout(check, 500);
}
