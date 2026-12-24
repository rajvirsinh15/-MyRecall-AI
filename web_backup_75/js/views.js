import { icon } from "./graphics.js";
import { looksLikeKey } from "./api.js";
const $ = (selector) => document.querySelector(selector);
const dateKey = (time) => new Date(time).toLocaleDateString("sv-SE");
const dateLabel = (time) =>
  new Date(time).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
const systemTheme = matchMedia("(prefers-color-scheme: dark)");
let prefKey = "",
  profile = {};
function paint() {
  const night =
    profile.theme === "dark" ||
    (profile.theme !== "light" && systemTheme.matches);
  document.documentElement.dataset.theme = night ? "dark" : "light";
  const switcher = $("#theme");
  if (switcher) {
    switcher.innerHTML = icon(night ? "Sun" : "Moon");
    switcher.title = night ? "Switch to light theme" : "Switch to dark theme";
    switcher.setAttribute("aria-label", switcher.title);
  }
}
systemTheme.onchange = paint;
export function setupProfile(account, modal, refresh) {
  const base = account?.username || "MyRecall";
  prefKey = "myrecall.appearance." + (account?.owner || "browser");
  try {
    profile = JSON.parse(localStorage.getItem(prefKey)) || {};
  } catch {
    profile = {};
  }
  const logout = $("#logout");
  const wrap = $(".profile");
  wrap.innerHTML =
    '<button id="profile" title="Edit profile"><b></b><span><strong></strong><small></small></span></button>';
  if (logout) wrap.append(logout);
  const update = () => {
    const name = profile.name || base;
    $("#profile strong").textContent = name;
    $("#profile small").textContent = account
      ? "@" + base
      : "Browser workspace";
    $("#profile b").textContent = name
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => Array.from(s)[0])
      .join("")
      .toUpperCase();
    paint();
  };
  update();
  $("#theme").onclick = () => {
    profile.theme =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem(prefKey, JSON.stringify(profile));
    paint();
  };
  $("#profile").onclick = () => {
    modal(
      "Your profile",
      '<label>Display name<input maxlength="35" id="nickname" autocomplete="off"></label><label>Appearance<select id="appearance"><option value="system">Use system setting</option><option value="light">Light</option><option value="dark">Dark</option></select></label><p>Appearance and display name stay in this browser, outside encrypted storage. Your sign-in details stay the same.</p><button class="primary">Save changes</button>',
    );
    $("#nickname").value = profile.name || "";
    $("#nickname").placeholder = base;
    $("#appearance").value = profile.theme || "system";
    $("#editor").onsubmit = (e) => {
      e.preventDefault();
      const name = $("#nickname").value.trim();
      if (looksLikeKey(name)) return alert("Please remove credentials.");
      profile = { name, theme: $("#appearance").value };
      localStorage.setItem(prefKey, JSON.stringify(profile));
      update();
      $("dialog").close();
      refresh();
    };
  };
}
function empty(label) {
  return '<p class="empty">' + label + "</p>";
}
export function dashboard(area, notes, chats, card, edit) {
  const now = new Date(),
    hour = now.getHours(),
    tasks = notes.filter((n) => n.kind === "Task");
  const open = tasks
    .filter((n) => !n.done)
    .sort((a, b) => (a.due || "z").localeCompare(b.due || "z"));
  const due = open.filter((n) => n.due && n.due <= dateKey(now));
  const memory = notes.filter((n) => n.kind !== "Task");
  const stats = [
    ["Timeline", "Memories", memory.length, "Memories"],
    ["Tasks", "Task", open.length, "Open tasks"],
    ["History", "History", chats.length, "Conversations"],
  ];
  area.innerHTML =
    '<section class="vista"><small></small><h1></h1><p></p><button id="quick-note">' +
    icon("plus") +
    'Save memory</button></section><div class="stats">' +
    stats
      .map(
        ([page, symbol, total, label]) =>
          '<button data-page="' +
          page +
          '"><i class="badge ' +
          symbol +
          '">' +
          icon(symbol) +
          "</i><span><strong>" +
          total +
          "</strong><small>" +
          label +
          "</small></span></button>",
      )
      .join("") +
    '</div><div class="columns"><section><div class="row"><h2>Next up</h2><button id="quick-task" class="link">+ Add task</button></div>' +
    (open.slice(0, 4).map(card).join("") ||
      empty("No open tasks. Add a task to plan your day.")) +
    '</section><section><div class="row"><h2>Recent memories</h2><button class="link" data-page="Timeline">Timeline →</button></div>' +
    (memory.slice(0, 4).map(card).join("") ||
      empty("Your saved notes and files will appear here.")) +
    "</section></div>";
  const name = profile.name || $("#profile strong").textContent;
  $(".vista small").textContent = dateLabel(now);
  $(".vista h1").textContent =
    "Good " +
    (hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening") +
    (name === "MyRecall" ? "" : ", " + name.split(" ")[0]);
  $(".vista p").textContent = due.length
    ? due.length +
      " " +
      (due.length === 1 ? "task is" : "tasks are") +
      " due today or overdue."
    : "You have no tasks due today or overdue.";
  $("#quick-note").onclick = () => edit({ kind: "Note" });
  $("#quick-task").onclick = () => edit({ kind: "Task" });
}
export function timeline(area, notes, card) {
  area.innerHTML =
    '<h1>Memory timeline</h1><p>Notes and files, grouped by their most recent save date.</p><div class="filters"><input type="search" aria-label="Search timeline" placeholder="Find a memory…"><select aria-label="Filter by type">' +
    ["All types", "Note", "Document", "Image", "Audio"]
      .map((v) => "<option>" + v + "</option>")
      .join("") +
    '</select><input type="date" aria-label="Filter by date"><button id="reset-filter">Reset</button></div><div id="dates"></div>';
  const [query, type, date] = $(".filters").querySelectorAll("input,select");
  function filter() {
    const groups = new Map();
    for (const m of notes
      .filter((x) => x.kind !== "Task")
      .sort((a, b) => b.time - a.time)) {
      const key = dateKey(m.time);
      if (
        (type.selectedIndex && type.value !== m.kind) ||
        (date.value && date.value !== key) ||
        ![m.name || "", m.text]
          .join(" ")
          .toLowerCase()
          .includes(query.value.trim().toLowerCase())
      )
        continue;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(m);
    }
    $("#dates").innerHTML =
      Array.from(
        groups.values(),
        (rows) =>
          '<section class="period"><h3>' +
          dateLabel(rows[0].time) +
          " " +
          new Date(rows[0].time).getFullYear() +
          "</h3>" +
          rows.map(card).join("") +
          "</section>",
      ).join("") ||
      empty("No matching memories. Try another date or file type.");
  }
  $(".filters").oninput = filter;
  $("#reset-filter").onclick = () => {
    type.selectedIndex = 0;
    date.value = query.value = "";
    filter();
  };
  filter();
}
export function finder(modal, items, card) {
  modal(
    "Search workspace",
    '<input id="find" type="search" placeholder="Search notes, files, tasks and chats" aria-label="Search workspace"><div id="results"></div>',
  );
  const input = $("#find");
  input.oninput = () => {
    const q = input.value.trim().toLowerCase();
    const results = items.filter((m) =>
      [m.text, m.name, ...(m.messages || []).flatMap((t) => [t.q, t.a])]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
    $("#results").innerHTML =
      "<small>" +
      results.length +
      " results · showing up to 25</small>" +
      results.slice(0, 25).map(card).join("");
  };
  input.oninput();
  input.focus();
  $("#results").onclick = (e) => {
    if (e.target.closest("[data-id]")) $("dialog").close();
  };
}
