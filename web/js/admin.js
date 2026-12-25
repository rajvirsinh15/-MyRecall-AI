// The server remains authoritative. Never read member workspace data here.
const $ = (s) => document.querySelector(s);
const paths = {
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  people:
    "M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 3a4 4 0 0 1 0 8M18 14q4 1 4 6",
  heart: "M3 5h18v14H3zM2 12h5l2-4 4 8 2-4h7",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2",
  chat: "M4 4h16q2 0 2 2v10q0 2-2 2H9l-6 4V6q0-2 1-2ZM8 9h9M8 13h5",
  shield: "M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM8 12l3 3 5-6",
  exit: "M10 4H3v16h7M8 12h13m-5-5 5 5-5 5",
  moon: "M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z",
  refresh: "M20 10A8 8 0 0 0 6 6L3 9m0-6v6h6M4 14a8 8 0 0 0 14 4l3-3m0 6v-6h-6",
  spark: "M10 3Q10 12 2 13 10 14 10 22 10 14 18 13 10 12 10 3ZM19 2v6m-3-3h6",
  pulse: "M2 12h5l3-9 4 18 3-9h5",
  pause: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 8v8m6-8v8",
  search: "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l6 6",
};
for (const el of document.querySelectorAll("[data-icon]"))
  el.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
    paths[el.dataset.icon] +
    '"/></svg>';
function add(parent, tag, text, cls = "") {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  parent.append(node);
  return node;
}
let data,
  page = 0,
  busy = false,
  timer;
const size = 8;
const status = (u) =>
  u.suspended ? "suspended" : u.active ? "active" : "offline";
const labels = {
  active: "Signed in",
  offline: "Offline",
  suspended: "Suspended",
};
const time = (at) =>
  new Date(at).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
function theme(dark) {
  document.body.classList.toggle("dark", dark);
  $("#theme").setAttribute("aria-pressed", String(dark));
}
try {
  theme(localStorage.getItem("admin-dark") === "true");
} catch {}
$("#theme").onclick = () => {
  const dark = !document.body.classList.contains("dark");
  theme(dark);
  try {
    localStorage.setItem("admin-dark", String(dark));
  } catch {}
};
function navigate() {
  const active =
    [...document.querySelectorAll("nav a")].find(
      (a) => a.hash === location.hash,
    ) || $("nav a");
  for (const link of document.querySelectorAll("nav a"))
    link.setAttribute("aria-current", link === active ? "page" : "false");
  const id = active.hash.slice(1);
  $("h1").textContent =
    id === "overview"
      ? "Workspace overview"
      : id.charAt(0).toUpperCase() + id.slice(1);
  for (const panel of document.querySelectorAll(".panel"))
    panel.hidden = id !== "overview" && panel.id !== id;
  $(".metrics").hidden = id !== "overview";
  $(".panels").classList.toggle("single", id !== "overview");
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", navigate);
for (const a of document.querySelectorAll("[data-filter]"))
  a.onclick = () => {
    $("#filter").value = a.dataset.filter;
    $("#search").value = "";
    page = 0;
    members();
  };
function notify(text) {
  clearTimeout(timer);
  $("#notice").textContent = text;
  $("#notice").hidden = false;
  timer = setTimeout(() => ($("#notice").hidden = true), 3600);
}
async function api(path, body) {
  const response = await fetch(
    "/api/admin/" + path,
    body === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Recall": "1" },
          body: JSON.stringify(body),
        },
  );
  if (response.status === 401) {
    $("#content").hidden = true;
    location.replace("/admin/login");
    throw Error("Session expired. Sign in again.");
  }
  if (!response.ok)
    throw Error(
      "Request failed (" + response.status + "). Refresh and try again.",
    );
  return response.json();
}
const dialog = $("dialog");
function confirmChange(user) {
  const action = user.suspended ? "Reactivate" : "Suspend";
  $("#confirm-title").textContent = action + " " + user.username + "?";
  $("#reason").textContent = user.suspended
    ? "This account will be able to sign in again."
    : "This signs the user out on every device and blocks sign-in until reactivated. Saved data is kept.";
  $("#apply").textContent = action;
  $("#apply").className = user.suspended ? "primary" : "danger";
  dialog.returnValue = "";
  dialog.onclose = () => {
    if (dialog.returnValue === "yes")
      run(async () => {
        await api("state", { id: user.id, suspended: !user.suspended });
        notify(user.suspended ? "Account reactivated" : "Account suspended");
        await load();
      });
  };
  dialog.showModal();
}
function members() {
  const query = $("#search").value.trim().toLowerCase(),
    filter = $("#filter").value;
  const users = data.users.filter(
    (u) =>
      u.username.toLowerCase().includes(query) &&
      (filter === "all" || status(u) === filter),
  );
  const box = $("#members");
  box.replaceChildren();
  $("#count").textContent = users.length;
  const pages = Math.ceil(users.length / size);
  page = Math.min(page, Math.max(0, pages - 1));
  for (const u of users.slice(page * size, (page + 1) * size)) {
    const row = add(box, "div", "", "member");
    add(
      row,
      "span",
      u.username.slice(0, 2).toUpperCase(),
      "avatar",
    ).ariaHidden = "true";
    add(row, "strong", u.username);
    add(row, "span", labels[status(u)], "badge " + status(u));
    const action = add(
      row,
      "button",
      u.suspended ? "Reactivate" : "Suspend",
      u.suspended ? "restore" : "danger",
    );
    action.setAttribute("aria-label", action.textContent + " " + u.username);
    action.onclick = () => confirmChange(u);
  }
  if (!users.length)
    add(
      box,
      "p",
      data.users.length
        ? "No users match these filters."
        : "No registered users yet.",
      "empty",
    );
  $(".paging").hidden = pages <= 1;
  $("#page").textContent = page + 1 + " / " + pages;
  $("#prev").disabled = !page;
  $("#next").disabled = page + 1 >= pages;
}
$("#search").oninput = $("#filter").onchange = () => {
  page = 0;
  members();
};
$("#prev").onclick = () => {
  page--;
  members();
};
$("#next").onclick = () => {
  page++;
  members();
};
function feedback() {
  const box = $("#messages");
  box.replaceChildren();
  const filter = $("#feedback-filter").value;
  for (const m of data.messages) {
    if (filter !== "all" && m.resolved !== (filter === "resolved")) continue;
    const row = add(box, "div", "", "message");
    const copy = add(row, "div", "");
    add(copy, "p", m.message);
    add(copy, "small", time(m.at));
    if (m.resolved) add(row, "span", "Resolved", "badge active");
    else
      add(row, "button", "Resolve", "restore").onclick = () =>
        run(async () => {
          await api("resolve/" + encodeURIComponent(m.id), {});
          notify("Feedback resolved");
          await load();
        });
  }
  if (!box.childElementCount)
    add(
      box,
      "p",
      filter === "open"
        ? "No open feedback. You’re all caught up."
        : "No feedback in this view.",
      "empty",
    );
}
$("#feedback-filter").onchange = feedback;
async function load() {
  data = await api("status");
  $("#total").textContent = data.users.length;
  for (const type of ["active", "suspended"])
    $("#" + type).textContent = data.users.filter(
      (u) => status(u) === type,
    ).length;
  $("#requests").textContent = data.requests.toLocaleString();
  const pending = data.messages.filter((m) => !m.resolved).length;
  $("#pending").hidden = !pending;
  $("#pending").textContent = pending;
  members();
  feedback();
  const health = $("#health");
  health.replaceChildren();
  for (const [key, value, ok] of [
    ["PostgreSQL", "Connected", true],
    ["pgvector", data.vector || "Missing", data.vector],
    ["Groq API key", data.groq ? "Configured" : "Local only", data.groq],
    ["Email verification", data.mail ? "On" : "Off", data.mail],
  ]) {
    const line = add(health, "div", "", "service");
    add(line, "span", key);
    add(line, "span", value, "badge " + (ok ? "active" : "offline"));
  }
  const feed = $("#events");
  feed.replaceChildren();
  for (const e of data.events) {
    const line = add(feed, "div", "", "event");
    add(line, "span", e.event);
    add(line, "small", time(e.at));
  }
  if (!data.events.length) add(feed, "p", "No recent activity.", "empty");
  $("#date").textContent = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  $("#updated").textContent =
    "Updated " +
    new Date().toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
  $("#content").hidden = false;
}
async function run(fn) {
  if (busy) return;
  busy = true;
  $("#refresh").disabled = true;
  $("#error").hidden = true;
  try {
    await fn();
  } catch (e) {
    $("#error").textContent =
      e.message + " Displayed information may be out of date.";
    $("#error").hidden = false;
    $("#updated").textContent = "Refresh needed";
  } finally {
    busy = false;
    $("#refresh").disabled = false;
  }
}
$("#zone").textContent = Intl.DateTimeFormat().resolvedOptions().timeZone;
$("#refresh").onclick = () => run(load);
$("#exit").onclick = () =>
  run(async () => {
    await api("logout", {});
    location.replace("/admin/login");
  });
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
navigate();
run(load);
setInterval(() => {
  if (
    !document.hidden &&
    !dialog.open &&
    !document.activeElement.closest(".member, .message")
  )
    run(load);
}, 60000);
