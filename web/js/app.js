import {calendarView,googleButton} from "./calendar.js";
import {calendarIntent,eventDraft} from "./intent.js";
function openCalendar(mode="month",date=new Date()){
  calendarView(notes(),modal,edit,mode,date);
}
import {agenda,chatName,inbox} from "./planner.js";
let refreshBell=()=>{},agendaTab="next";
import {groups,duplicates,factChange as conflict,recall,propose,reference,prepare,key} from "./memory.js";
import {parseMessage,dayPlan,pushSettings,advance,occurrence} from "./assistant.js";
let follow=null;
import { localDay,localClock } from "./daily.js";
import { offerContext } from "./offers.js";
import { chooseFiles, passages } from "./focus.js";
let scopeIds = [];
import { notifications } from "./notifications.js";
import { securityPanel } from "./security.js";
import { taskFields, schedule, watchTasks } from "./reminders.js?v=900";
import { setupProfile, dashboard, timeline, finder } from "./views.js";
import { api, account, signIn, saveAccount, browserItems } from "./workspace.js";
import { formatReply } from "./replies.js";
import {
  rank,
  suggestion,
  cited,
  streamChat,
} from "./intelligence.js?v=510";
import { localIntent } from "./search.js";
import { derive, save, setRevision } from "./storage.js";
import { calendarFile, upload as readFile } from "./media.js?v=410";
import { icon } from "./graphics.js";
import { request, looksLikeKey } from "./api.js";

const upload = (file) => readFile(file, edit, toast);
async function persist(next) {
  try {
    if (account) await saveAccount(next, items);
    else await save(db, next, secret, salt);
    items = next;
  } catch (error) {
    toast(error.message || "Storage failed.");
    throw error;
  }
}
const $ = (s) => document.querySelector(s),
  on = (s, f) => ($(s).onclick = f);
const esc = (t) =>
  String(t)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const panel = $("dialog"),
  area = $("article");
let temporary = false;
let db,
  items = [],
  page = "Chat",
  chat = null,
  connected = false,
  ai = false,
  timer,
  recording,
  busy = false;
const notes = () => items.filter((m) => m.kind !== "Chat");
const historyList = () =>
  items
    .filter((m) => m.kind === "Chat")
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
const uid = () => crypto.randomUUID();
const day = (t) =>
  new Date(t).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
function toast(msg) {
  clearTimeout(timer);
  let o = $("output");
  o.textContent = msg;
  o.style.display = "block";
  timer = setTimeout(() => (o.style.display = "none"), 4200);
}
function modal(title, html) {
  $("#title").textContent = title;
  $("#body").innerHTML = html;
  $("#editor").onsubmit = (e) => e.preventDefault();
  panel.showModal();
}
on("#close", () => panel.close());
let secret = null,
  salt = null;
async function put(m) {
  await persist([m, ...items.filter((x) => x.id !== m.id)]);
}
function go(p, c = null) {
  if (busy) return toast("Please wait for the answer.");
  if (p !== "Chat" || c) temporary = false;
  follow=null;
  agendaTab="next";
  page = p;
  chat = c;
  scopeIds = c?.scopeIds || [];
  $("#side").classList.remove("open");
  render();
  window.scrollTo(0, 0);
}
on("#menu", () =>
  $("#side").classList.toggle(innerWidth <= 740 ? "open" : "hidden"),
);
$("main").addEventListener("click", (e) => {
  if (!e.target.closest("#menu")) $("#side").classList.remove("open");
});
on("#new", () => {
  temporary = false;
  go("Chat");
});
on("#temp", () => {
  temporary = !temporary;
  go("Chat");
  toast(
    temporary
      ? "Chat history off. Saved memories still searchable."
      : "History enabled.",
  );
});
const pages = [
  "Chat",
  "Dashboard",
  "Memories",
  "Timeline",
  "Files",
  "Tasks",
  "History",
];
let ready = false;
function initialize() {
  if (ready) return;
  ready = true;
  $(".brand small").textContent = "9.0";
  refreshBell=inbox(account?.owner||"browser",notes,{modal,edit,settings:()=>pushSettings(modal,toast)});
  let lastMinute=Math.floor(Date.now()/60000);
  function tick(){
    if(document.hidden)return;
    refreshBell();
    const minute=Math.floor(Date.now()/60000);
    if(lastMinute!==minute&&!busy&&!panel.open&&!document.activeElement?.closest("#agenda")){
      lastMinute=minute;
      const current=$("#agenda [aria-pressed=true]")?.dataset.tab;
      if(current)drawAgenda(current);
    }
  }
  setInterval(tick,15000);
  window.addEventListener("focus",tick);
  $("#new").innerHTML=icon("Edit")+"New chat";
  $("#menu").innerHTML=icon("Menu");
  $("#device").innerHTML=icon("Bell")+"Phone & morning alerts";
  $("#settings").innerHTML=icon("Gear")+"Settings & backup";
  $("#temp").innerHTML=icon("Clock")+"Temporary chat";
  $("#dock").innerHTML=[["Chat","Chat"],["Tasks","Task"],["Memories","Memories"],["Dashboard","Dashboard"]].map(([label,symbol])=>'<button data-page="'+label+'">'+icon(symbol)+label+'</button>').join("");
  window.addEventListener("resize",()=>{if(innerWidth<=740)$("#side").classList.remove("hidden");});
  on("#device",()=>pushSettings(modal,toast));
  function openTask(id,action="",day="",stamp=0) {
    const task = notes().find(m=>m.id===id && m.kind==="Task");
    if (panel.open || busy) return toast("Finish your current action, then open Tasks.");
    if (task) {
      if(day && !/^\d{4}-\d\d-\d\d$/.test(day)) return;
      if(stamp && task.time!==Number(stamp)) return toast("Task changed. Open Tasks for the latest version.");
      const current=occurrence(task,day||localDay(new Date()));
      if(day && current.due!==day)return toast("This reminder has changed.");
      if(day && day<localDay(new Date()) && task.repeat && task.repeat!=="once")return edit(task);
      if(action==="done" || action==="snooze") return act(current,action);
      edit(current);
      if(action==="reschedule") $("#due").focus();
    }
    else go("Tasks");
  }
  watchTasks(notes, account?.owner || "browser", toast, openTask);
  if(location.hash.startsWith("#alert?")){
    const params=new URLSearchParams(location.hash.slice(7));
    history.replaceState(null,"","/");
    if(params.get("owner")===(account?.owner||"browser"))
      setTimeout(()=>openTask(params.get("id"),["done","snooze"].includes(params.get("action")) && !confirm("Apply "+params.get("action")+" to this reminder?")?"":params.get("action"),params.get("day"),params.get("stamp")),50);
  }
  if (location.hash === "#tasks") {
    page = "Tasks";
    history.replaceState(null, "", "/");
  }
  navigator.serviceWorker?.addEventListener("message", (e) => {
    if (e.data?.taskId && (!e.data.owner || e.data.owner===(account?.owner||"browser"))) return openTask(e.data.taskId,e.data.action,e.data.day,e.data.stamp);
    if (e.data === "open-tasks" && !panel.open && !busy) go("Tasks");
  });
  setupProfile(account, modal, () => {
    if (page === "Dashboard" || (page==="Chat" && !chat && !follow && !$(".box textarea")?.value)) render();
  });
  $("#search-all").insertAdjacentHTML("afterbegin", icon("Search"));
  on("#search-all", () => {
    if (!busy) {
      $("#side").classList.remove("open");
      finder(modal, items, card);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") $("#side").classList.remove("open");
    if (
      !panel.open &&
      !busy &&
      (e.ctrlKey || e.metaKey) &&
      e.key.toLowerCase() === "k"
    ) {
      e.preventDefault();
      $("#search-all").click();
    }
  });
}
function welcome(){
  const d=new Date(), hour=d.getHours();
  const greeting=hour<12?"Good morning":hour<18?"Good afternoon":"Good evening";
  const name=$("#profile strong")?.textContent.trim().split(/\s+/)[0];
  const label=name && name!=="MyRecall"?greeting+", "+name.charAt(0).toUpperCase()+name.slice(1):greeting;
  const date=d.toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"});
  return '<div class="welcome"><div class="date">'+esc(date)+'</div><h1>'+esc(label)+'</h1><p>'+(temporary?"Temporary chat · History is off":"What’s on your mind?")+'</p></div>';
}
function memoryCenter(){
  const entries=groups(notes()), copies=duplicates(notes());
  const sources=[];
  const row=(m,text)=>{
    const idx=sources.push(m)-1;
    return '<button class="memory-row" type="button" data-source="'+idx+'"><span>'+esc(text)+'<small>'+esc(day(m.time))+' · Review note</small></span>'+icon("Edit")+'</button>';
  };
  const facts=entries.map(g=>'<section class="fact-block"><h3>'+esc(g.name)+(g.conflict?' <em>Check values</em>':'')+'</h3>'+
    g.rows.map(r=>row(r.m,r.value)).join("")+'</section>').join("");
  const dup=copies.map(group=>'<section class="fact-block"><h3>Possible duplicates</h3>'+group.map(m=>row(m,m.text.slice(0,130))).join("")+'</section>').join("");
  modal("Memory centre",'<p>Personal details found in your saved notes. Open a source to edit it or restore a previous version.</p>'+
    '<div class="memory-count">'+entries.length+' details · '+entries.filter(g=>g.conflict).length+' conflicts · '+copies.length+' duplicate groups</div>'+
    (sources.length?'<input id="filter-memories" type="search" placeholder="Search your saved details" aria-label="Search your saved details"><small id="matched-facts" aria-live="polite"></small>':'')+
    (facts+dup||'<p>Try saving “My target company is NielsenIQ.” Your details will appear here.</p>')+
    '<button type="button" class="primary" id="add-detail">Add a memory</button>');
  const search=$("#filter-memories");
  if(search)search.oninput=()=>{
    const term=search.value.trim().toLowerCase();
    let count=0;
    for(const block of panel.querySelectorAll(".fact-block")){
      let visible=0;
      const name=block.querySelector("h3").textContent.toLowerCase();
      for(const row of block.querySelectorAll(".memory-row")){
        const hit=name.includes(term)||row.textContent.toLowerCase().includes(term);
        row.style.display=hit?"":"none";
        if(hit)visible++;
      }
      block.style.display=visible?"":"none";
      count+=visible;
    }
    $("#matched-facts").textContent=term?count+" matching entries":"";
  };
  for(const b of panel.querySelectorAll("[data-source]"))b.onclick=()=>edit(sources[+b.dataset.source]);
  on("#add-detail",()=>edit({kind:"Note",text:"My "}));
}
function suggestions(){
  const idea=prepare(notes());
  const conflicts=groups(notes()).filter(g=>g.conflict);
  const duplicate=duplicates(notes()).length;
  const group=conflicts[0];
  const alert=group||duplicate;
  const hasTask=idea?.source;
  const scope="recall.dismiss."+ (account?.owner||"browser")+".";
  const cards=[];
  if(alert)cards.push({key:"check."+notes().filter(m=>m.kind==="Note").reduce((v,m)=>Math.max(v,m.time),0),
    title:group?"Check your "+group.name.toLowerCase():"Similar notes found",
    text:group?"You have different values saved. Review the sources before choosing one.":"Review possible duplicate notes in your memory centre.",
    action:"Review notes",run:memoryCenter});
  if(hasTask)cards.push({key:"prep."+hasTask.id+"."+hasTask.due+"."+hasTask.time,
    title:"Make time to prepare",text:hasTask.text.slice(0,100)+" · "+hasTask.due+" at "+hasTask.clock,
    action:"Review reminder",run:()=>edit(idea.task)});
  for(const item of cards){
    try{if(localStorage.getItem(scope+item.key))continue;}catch{}
    const box=document.createElement("section");
    box.className="nudge";
    box.innerHTML=icon("Bell")+'<div><strong>'+esc(item.title)+'</strong><small>'+esc(item.text)+'</small></div><button class="primary">'+item.action+'</button><button class="dismiss" aria-label="Dismiss suggestion">×</button>';
    box.querySelector(".primary").onclick=item.run;
    box.querySelector(".dismiss").onclick=()=>{
      try{localStorage.setItem(scope+item.key,"1");}catch{}
      box.remove();suggestions();
    };
    $(".overview").before(box);
    break;
  }
}
function drawAgenda(tab=agendaTab){
  const target=$("#agenda");
  if(!target)return;
  agenda(target,notes(),{edit,tab,act:async(t,op)=>{
    if(busy)return;
    agendaTab=target.querySelector("[aria-pressed=true]").dataset.tab;
    const input=$(".box textarea"),draft=input?.value;
    await act(t,op);
    const restored=$(".box textarea");
    if(restored&&draft){restored.value=draft;restored.oninput();}
  },view:filter=>{
    go("Tasks");
    if(filter==="late") [...document.querySelectorAll(".task-filters button")].find(b=>b.textContent==="Overdue")?.click();
  }});
}
function homePanels(){
  const recent=notes().filter(m=>m.kind!=="Task").sort((a,b)=>b.time-a.time);
  const icons={Note:"Note",Audio:"Audio",Image:"Image",Document:"Document"};
  const today=localDay(new Date());
  const lines=recent.slice(0,3).map(m=>{
    const when=new Date(m.time);
    const date=localDay(when)===today?"Today":when.toLocaleDateString("en-GB",{day:"numeric",month:"short"});
    return '<button class="entry-line" data-id="'+esc(m.id)+'"><i class="badge '+esc(m.kind)+'">'+icon(icons[m.kind]||"Note")+'</i><span>'+esc(m.name||m.text.slice(0,100))+'<small>'+esc(m.kind+" · "+date)+'</small></span>'+icon("Arrow")+'</button>';
  }).join("");
  area.insertAdjacentHTML("beforeend",'<div class="shortcuts">'+
    [["addtask","Bell","Set reminder"],["plan-today","Clock","Today’s plan"],["calendar-open","Calendar","Calendar"],["latest","Memories","Memory centre"],["todo","Task","Open tasks"]].map(([id,k,text])=>'<button id="'+id+'">'+icon(k)+text+'</button>').join("")+
    '</div><div class="overview"><section id="agenda"></section><section class="saved-list"><div class="row"><h3>Recently saved</h3><button class="link" data-page="Memories">View all '+icon("Arrow")+'</button></div>'+
    (lines||'<button class="nothing" id="empty-Memories">'+icon("Note")+'<span>No saved memories</span><b>Save a memory +</b></button>')+'</section></div>');
  drawAgenda();
  on("#latest",memoryCenter);
  if(!temporary)suggestions();
  on("#calendar-open",()=>openCalendar());
  on("#plan-today",()=>ask("today"));
  on("#todo",()=>ask("Open tasks"));
  on("#addtask",()=>edit({kind:"Task",notify:true,lead:0,clock:""}));

  if($("#empty-Memories"))on("#empty-Memories",()=>$("#save").click());
}
function render() {
  if(document.querySelector("[data-speaking]"))window.speechSynthesis?.cancel();
  initialize();
  refreshBell();
  for(const popup of document.querySelectorAll(".alert-group[data-task]")){
    const current=items.find(t=>t.id===popup.dataset.task);
    if(!current||current.done||String(current.time)!==popup.dataset.stamp)popup.remove();
  }
  area.classList.remove("file-focus");
  area.dataset.page = page;
  area.classList.toggle("home",page==="Chat"&&!chat);
  for(const b of document.querySelectorAll("#dock button")) b.setAttribute("aria-current",b.dataset.page===page?"page":"false");
  $("#section").textContent =
    page === "Chat" ? (temporary ? "Temporary chat" : "MyRecall AI") : page;
  $("#status").textContent = ai ? "Groq enabled" : "Local mode";
  $("#current-options")?.remove();
  if (page === "Chat" && chat && !temporary) {
    const btn = document.createElement("button");
    btn.id = "current-options";
    btn.textContent = "•••";
    btn.title = "Chat options";
    btn.setAttribute("aria-label", "Current chat options");
    btn.dataset.options = chat.id;
    $("#section").after(btn);
  }
  $("nav").innerHTML =
    pages
      .map(
        (p, i) =>
          '<button data-page="' +
          p +
          '" class="' +
          (page === p ? "selected" : "") +
          '">' +
          icon(
            [
              "Chat",
              "Dashboard",
              "Memories",
              "Timeline",
              "Document",
              "Task",
              "History",
            ][i],
          ) +
          [
            "Chat",
            "Dashboard",
            "My memories",
            "Timeline",
            "File library",
            "Tasks",
            "Chat history",
          ][i] +
          "</button>",
      )
      .join("") +
    [
      ["Pinned chats", historyList().filter((m) => m.pinned)],
      [
        "Recents",
        historyList()
          .filter((m) => !m.pinned)
          .slice(0, 8),
      ],
    ]
      .map(([label, rows]) =>
        rows.length
          ? '<details open class="chat-group"><summary>' +
            label +
            "</summary>" +
            rows
              .map((m) =>
                chatRow(
                  m,
                  '<button data-id="' +
                    m.id +
                    '" title="'+esc(chatName(m,notes()))+'"><span>' +
                    esc(chatName(m,notes())) +
                    "</span></button>",
                ),
              )
              .join("") +
            "</details>"
          : "",
      )
      .join("");
  const sidebar=$("nav");
  const group=[...sidebar.querySelectorAll(":scope > button")];
  const nodes=Object.fromEntries(group.map(node=>[node.dataset.page,node]));
  const fragment=document.createDocumentFragment();
  for(const [name,links] of [["Workspace",["Chat","Dashboard","Tasks"]],["Library",["Memories","Files","Timeline","History"]]]){
    const head=document.createElement("div");head.className="nav-label";head.textContent=name;fragment.append(head);
    for(const id of links)fragment.append(nodes[id]);
  }
  sidebar.prepend(fragment);
  nodes.Tasks.insertAdjacentHTML("afterend",'<button id="nav-calendar">'+icon("Calendar")+'Calendar</button>');
  on("#nav-calendar",()=>openCalendar());
  if(page==="Dashboard"){
    dashboard(area,notes().map(m=>m.kind==="Task"?occurrence(m):m),historyList(),card,edit);
    const left=$(".columns section");
    left.id="agenda";
    drawAgenda();
    left.insertAdjacentHTML("beforeend",'<button id="quick-task" class="link">+ Add task</button>');
    on("#quick-task",()=>edit({kind:"Task",notify:true,lead:0,clock:""}));
    const columns=$(".columns");
    columns.classList.add("overview");
    if(!temporary)suggestions();
    return;
  }
  if (page === "Timeline") return timeline(area, notes(), card);
  if (page !== "Chat") return library();
  area.innerHTML =
    (chat
      ? '<div id="log"></div>'
      : welcome()) +
    '<div class="box ' +
    (chat ? "chatbox" : "") +
    '"><textarea aria-label="Message" placeholder="Ask a question, save a memory or set a reminder…"></textarea><div class="tools"><button id="save" aria-label="Save memory" title="Save memory">' +
    icon("plus") +
    ' Save memory</button><button id="attach" title="Upload file">' +
    icon("clip") +
    '</button><button id="mic" title="Record voice note">' +
    icon("Audio") +
    '</button><button class="primary send" title="Send">' +
    icon("send") +
    "</button></div></div>";
  if (chat) {
    $("#log").innerHTML = chat.messages
      .map(
        (m) =>
          '<div class="bubble user">' +
          esc(m.q) +
          '</div><strong>MyRecall AI</strong> <span class="mode">' +
          esc(m.mode || "Earlier chat") +
          (m.engine && m.engine !== "Local" ? " · " + esc(m.engine) : "") +
          '</span><div class="bubble reply">' +
          formatReply(m.a) +
          "</div>" +
          m.ids
            .map((id, i) => {
              const src = items.find((n) => n.id === id);
              return src ? sourceCard(src, i) : "";
            })
            .join(""),
      )
      .join("");
    const replies = $("#log").querySelectorAll(".reply");
    chat.messages.forEach((turn, i) => {
      if (!turn.proposed || turn.decision) return;
      const value = turn.proposed;
      if (
        notes().some(
          (n) =>
            n.kind === "Note" &&
            key(n.text)===key(value),
        )
      )
        return;
      const change = conflict(value, notes());
      const box = document.createElement("section");
      box.className = "decision";
      box.innerHTML =
        (change
          ? "<strong>Possible change</strong><p>Saved · " +
            esc(change.old) +
            "</p>"
          : "<strong>Suggested memory</strong>") +
        "<p>" +
        esc(value) +
        '</p><button class="primary" type="button">' +
        (change ? "Review update" : "Review & save") +
        '</button><button type="button">' +
        (change ? "Keep current" : "Dismiss") +
        "</button>";
      const [review, skip] = box.querySelectorAll("button");
      review.onclick = () => {
        if(change?.options.length>1)return memoryCenter();
        if (change) {
          edit(change.m, i);
          $("dialog textarea").value = change.updated;
        } else edit({ kind: "Note", text: value }, i);
      };
      skip.onclick = async () => {
        const next = resolved(i, "Skipped");
        if (!temporary) await put(next);
        chat = next;
        render();
      };
      replies[i].after(box);
    });
  } else {
    homePanels();
  }
  const input = $(".box textarea");
  const pick = document.createElement("button");
  pick.id = "scope-files";
  pick.type = "button";
  function updateScope() {
    const selected = scopeIds.map(
      (id) => notes().find((n) => n.id === id)?.name || "Missing file",
    );
    pick.textContent = selected.length
      ? "Files only · " + selected.join(", ")
      : "Ask files";
    pick.title = selected.length?pick.textContent:"Choose files to ask about";
    pick.classList.toggle("active",!!selected.length);
    area.classList.toggle("file-focus",!!selected.length);
    input.placeholder = selected.length
      ? "Ask about the selected files…"
      : "Ask a question, save a memory or set a reminder…";
  }
  pick.onclick = () =>
    chooseFiles(notes(), scopeIds, modal, (ids) => {
      scopeIds = ids;
      panel.close();
      updateScope();
      input.focus();
    });
  $("#save").after(pick);
  updateScope();
  input.rows=1;
  input.oninput = () => {
    input.style.height = "auto";
    input.style.height = Math.min(180, input.scrollHeight + 2) + "px";
  };
  if (chat) {
    document.querySelectorAll("#log .reply").forEach((el, i) => {
      const copy = document.createElement("button");
      copy.className = "copy";
      copy.textContent = "Copy reply";
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(chat.messages[i].a);
          toast("Copied");
        } catch {
          toast("Clipboard unavailable. Select the text to copy.");
        }
      };
      el.after(copy);
      if(window.speechSynthesis && window.SpeechSynthesisUtterance){
        const read=document.createElement("button");
        read.className="copy";read.textContent="Read aloud";read.type="button";
        read.onclick=()=>{
          const stop=read.textContent==="Stop reading";
          speechSynthesis.cancel();
          document.querySelectorAll("[data-speaking]").forEach(b=>{delete b.dataset.speaking;b.textContent="Read aloud";});
          if(stop)return;
          const text=el.innerText;
          const lang=/[અ-૿]/.test(text)?"gu":/[ऀ-ॿ]/.test(text)?"hi":"en";
          const voice=speechSynthesis.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith(lang));
          if(!voice)return toast("Install a local voice for this language in your device settings.");
          const utterance=new SpeechSynthesisUtterance(text);
          utterance.lang=voice.lang;utterance.voice=voice;
          read.dataset.speaking="1";read.textContent="Stop reading";
          utterance.onend=utterance.onerror=()=>{delete read.dataset.speaking;read.textContent="Read aloud";};
          speechSynthesis.speak(utterance);
        };
        copy.after(read);
      }
    });
  }
  const quick=[];
  if(chat&&!scopeIds.length){
    const turn=chat.messages.at(-1);
    if(turn?.eventId)quick.push("How long until then?");
    if(turn?.field)quick.push("Show source","What was it before?");
    if(turn?.ids?.length===1 && !turn.fileOnly)quick.push("Remind me about that");
  }else if(!chat && !temporary){
    if(notes().some(t=>t.kind==="Task"&&!t.done&&t.due&&Date.parse(occurrence(t).due+"T"+(t.clock||"23:59"))>Date.now()&&/interview/i.test(t.text)&&!/prepare|practice|review/i.test(t.text)))quick.push("When is my next interview?");
    if(notes().some(t=>t.kind==="Note"))quick.push("What do you know about me?");
    else quick.push("Remind me to drink water in 30 minutes");
  }
  if(quick.length){
    const hints=document.createElement("div");
    hints.className="prompts";hints.innerHTML=icon("Spark");
    for(const label of quick){
      const b=document.createElement("button");b.textContent=label;
      b.onclick=()=>{if(input.value.trim()&&!confirm("Replace your unsent message with this suggestion?"))return;input.value=label;input.oninput();input.focus();};hints.append(b);
    }
    if(chat)$(".box").before(hints);else $(".shortcuts").after(hints);
  }
  on("#save", () => edit({ kind: "Note", text: input.value }));
  on(".send", () => ask(input.value));
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      ask(input.value);
    }
  };
  on("#attach", () => $("#file").click());
  on("#mic", record);
}
function card(m) {
  if(m.kind==="Task"&&!m.done) m=occurrence(m);
  return (
    '<button class="card" data-id="' +
    m.id +
    '"><i class="badge ' +
    m.kind +
    '">' +
    icon(m.kind) +
    '</i><span class="' +
    (m.done ? "done" : "") +
    '">' +
    esc(m.name || m.text.slice(0, 100)) +
    "<small>" +
    (m.pinned ? "Pinned · " : "") +
    m.kind +
    " · " +
    day(m.time) +
    (m.due
      ? " · Due " +
        esc(m.due) +
        (m.clock ? " · " + esc(m.clock) : "") +
        (m.repeat && m.repeat!=="once" ? " · "+esc(m.repeat) : "") +
        ((m.notify || m.pushAlert || m.laptopAlert || m.emailAlert) && !m.done
          ? " · Reminder"
          : "")
      : "") +
    "</small></span>" +
    (m.done ? "✓" : "›") +
    "</button>"
  );
}
function chatRow(m, button) {
  return (
    '<div class="chat-row' +
    (chat?.id === m.id ? " active-chat" : "") +
    '">' +
    button +
    '<button type="button" class="quick-pin" aria-pressed="' +
    !!m.pinned +
    '" data-pin="' +
    m.id +
    '" title="' +
    (m.pinned ? "Unpin chat" : "Pin chat") +
    '" aria-label="' +
    (m.pinned ? "Unpin chat" : "Pin chat") +
    '"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="' +
    (m.pinned ? "currentColor" : "none") +
    '" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m14 3 7 7-2 1-4 4-1 4-9-9 4-1 4-4zM9.5 14.5 3 21"/></svg></button>' +
    '<button class="more" title="Chat options" aria-label="Chat options for ' +
    esc(m.text.slice(0, 60)) +
    '" data-options="' +
    m.id +
    '">•••</button></div>'
  );
}
function deleteChats(m) {
  const title = m ? "Delete chat?" : "Delete all chats?";
  const scope = account ? "this account" : "this browser profile";
  const description = m
    ? "“" + esc(m.text.slice(0, 140)) + "”"
    : "All " +
      historyList().length +
      " chats, including any hidden by your search,";
  modal(
    title,
    "<p>" +
      description +
      " will be permanently removed from " +
      scope +
      '. Saved memories, files and tasks will remain.</p><div class="row"><button type="button" id="cancel-remove">Cancel</button><button type="button" id="delete-confirm">' +
      (m ? "Delete chat" : "Delete all chats") +
      "</button></div>",
  );
  on("#cancel-remove", () => panel.close());
  on("#delete-confirm", async (e) => {
    e.currentTarget.disabled = true;
    try {
      await persist(m ? items.filter((x) => x.id !== m.id) : notes());
      if (!m || chat?.id === m.id) {
        chat = null;
        scopeIds = [];
      }
      panel.close();
      render();
      toast(m ? "Chat deleted" : "All chats deleted");
    } catch (error) {
      alert(error.message);
      panel.close();
    }
  });
  $("#cancel-remove").focus();
}
async function togglePin(m, button) {
  if (!m || busy) return;

  button.disabled = true;
  const changed = { ...m, pinned: !m.pinned };
  try {
    await persist(items.map((x) => (x.id === m.id ? changed : x)));
    if (chat?.id === m.id) chat = changed;
    panel.close();
    render();
    toast(changed.pinned ? "Chat pinned" : "Chat unpinned");
  } catch (err) {
    panel.close();
    alert(err.message);
  }
}
function chatOptions(m) {
  if (!m || busy) return;
  $("#side").classList.remove("open");
  modal(
    "Chat options",
    "<p>" +
      esc(m.text.slice(0, 160)) +
      '</p><div class="actions"><button type="button" id="pin">' +
      (m.pinned ? "Unpin chat" : "Pin chat") +
      '</button><button type="button" id="rename">Rename</button><button class="danger" type="button" id="remove-chat">Delete chat</button></div>',
  );
  on("#pin", (e) => togglePin(m, e.currentTarget));
  on("#remove-chat", () => deleteChats(m));
  on("#rename", () => {
    modal(
      "Rename chat",
      '<input maxlength="140" required aria-label="New title"><button class="primary">Save</button>',
    );
    const input = $("dialog input");
    input.value = m.text.slice(0, 140);
    input.select();
    $("#editor").onsubmit = async (e) => {
      e.preventDefault();
      const name = input.value.trim();
      if (!name || looksLikeKey(name))
        return alert("Enter a title without credentials.");
      const changed = { ...m, text: name };
      await persist(items.map((x) => (x.id === m.id ? changed : x)));
      if (chat?.id === m.id) chat = changed;
      panel.close();
      render();
    };
  });
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.pin)
    return togglePin(
      historyList().find((x) => x.id === b.dataset.pin),
      b,
    );
  if (b.dataset.options)
    return chatOptions(historyList().find((x) => x.id === b.dataset.options));
  if (b.dataset.page) go(b.dataset.page);
  if (b.dataset.id) {
    $("#side").classList.remove("open");
    const m = items.find((x) => x.id === b.dataset.id);
    if (m.kind === "Chat") go("Chat", m);
    else edit(m);
  }
});
function library() {
  area.innerHTML =
    '<div class="row"><h1>' +
    page +
    '</h1><button class="primary" id="add">' +
    ({ Files: "Upload", Tasks: "+ Task", History: "New chat" }[page] ||
      "+ Memory") +
    '</button></div><p></p><input placeholder="Search ' +
    page.toLowerCase() +
    '…" type="search"><div id="list"></div>';
  on("#add", () =>
    page === "Files"
      ? $("#file").click()
      : page === "History"
        ? go("Chat")
        : edit({ kind: page === "Tasks" ? "Task" : "Note" }),
  );
  const input = $("input[type=search]");
  if(page==="Memories"){
    input.insertAdjacentHTML("afterend",'<button class="link" id="inspect">'+icon("Memories")+'Memory centre</button>');
    on("#inspect",memoryCenter);
  }
  let filter="Open";
  if(page==="Tasks"){
    input.insertAdjacentHTML("afterend",'<div class="task-filters">'+["Open","Today","Overdue","Done","All"].map(label=>'<button aria-pressed="'+(filter===label)+'">'+label+'</button>').join("")+'</div>');
    for(const button of document.querySelectorAll(".task-filters button")) button.onclick=()=>{
      filter=button.textContent;
      for(const b of document.querySelectorAll(".task-filters button")) b.setAttribute("aria-pressed",String(b===button));
      input.oninput();
    };
  }
  input.oninput = () => {
    let data = (page === "History" ? historyList() : notes()).filter(
      (m) =>
        (page !== "Files" || m.name) &&
        (page !== "Tasks" || m.kind === "Task") &&
        (
          (m.name || "") +
          " " +
          m.text +
          " " +
          (m.messages || []).map((t) => t.q + " " + t.a).join(" ")
        )
          .toLowerCase()
          .includes(input.value.toLowerCase()),
    );
    if(page==="Tasks"){
      const day=localDay(new Date());
      data=data.map(t=>t.done?t:occurrence(t,day)).filter(t=>{
        if(filter==="All")return true;
        if(filter==="Done")return !!t.done;
        if(t.done)return false;
        if(filter==="Today")return t.due===day;
        if(filter==="Overdue")return t.due&&Date.parse(t.due+"T"+(t.clock||"23:59"))<Date.now();
        return true;
      }).sort((a,b)=>Number(!!a.done)-Number(!!b.done)||((a.due||"z")+(a.clock||"")).localeCompare((b.due||"z")+(b.clock||"")));
    }
    $("#list").innerHTML =
      data
        .map((m) => (m.kind === "Chat" ? chatRow(m, card(m)) : card(m)))
        .join("") || "<p>No matching items yet.</p>";
    if (page === "History" && data.length)
      $("#list").insertAdjacentHTML(
        "beforeend",
        '<button class="danger" id="clear">Clear all chat history</button>',
      );
    if ($("#clear")) on("#clear", () => deleteChats(null));
  };
  input.oninput();
}
function resolved(index, decision) {
  return {
    ...chat,
    messages: chat.messages.map((turn, i) =>
      i === index
        ? {
            ...turn,
            decision,
            ...(turn.mode === "Local" && turn.proposed
              ? {
                  a:
                    decision === "Skipped"
                      ? "You kept your existing memories."
                      : "You reviewed and saved this memory.",
                }
              : {}),
          }
        : turn,
    ),
  };
}
async function act(m,action) {
  if (m.done) return toast("Already completed");
  const now=Date.now();
  const recurring=m.repeat && m.repeat!=="once";
  if(action==="done"){
    await put({...advance(m,m.due),completedDay:m.due,time:now});
  } else {
    const d=new Date(Math.ceil((now+600000)/60000)*60000);
    const snooze={...m,completedDay:null,id:recurring?uid():m.id,time:now,repeat:"once",lead:0,
      due:localDay(d),clock:localClock(d),zoneOffset:d.getTimezoneOffset(),zone:Intl.DateTimeFormat().resolvedOptions().timeZone};
    if(recurring) await persist([snooze,{...advance(m,m.due),time:now},...items.filter(x=>x.id!==m.id)]);
    else await put(snooze);
  }
  if(panel.open)panel.close();
  render();
  toast(action==="done"?"Marked done":"Snoozed for 10 minutes");
}
function edit(m, proposalIndex = null, request = null) {
  if(m.id && m.kind==="Task" && !m.done) m=occurrence(m);
  const task = m.kind === "Task";
  const itemId = m.id || uid();
  modal(
    request ? "Review reminder" : (m.id ? "Edit " : "Save ") +
      (m.kind === "Note" ? "memory" : m.kind.toLowerCase()),
    "<small>" +
      esc(m.name || "") +
      "</small>" +
      (m.media
        ? (m.kind === "Image"
            ? '<img alt="Screenshot" src="' + m.media + '">'
            : '<audio controls src="' + m.media + '"></audio>') +
          (m.kind === "Image"
            ? '<button class="link" type="button" id="ocr">Read locally (English)</button>'
            : "") +
          '<button type="button" class="link" id="extract" >Extract text with Groq</button>'
        : "") +
      (task
        ? '<textarea required rows="2" maxlength="150000" aria-label="Task" placeholder="What do you need to do?">'
        : '<textarea required rows="6" maxlength="150000" placeholder="Enter a searchable description…">') +
      esc(m.text || "") +
      "</textarea>" +
      (task
        ? '<div class="schedule"><label>Due date<input id="due" type="date"></label><label>Local time<input id="clock" type="time" required></label></div><label>Remind me<select id="lead"></select></label><label class="check"><input type="checkbox" id="notify">Alert while MyRecall is open</label><small id="permission"></small><button class="link" type="button" id="calendar">Download calendar file (.ics)</button><small>Import separately into your calendar. Changes here will not sync.</small>'
        : "") +
      '<div class="row">' +
      (m.id
        ? '<button type="button" class="danger" id="delete">Delete</button><button type="button" id="convert">' +
          (task ? (m.done ? "Reopen" : "Complete") : "Make task") +
          "</button>"
        : "") +
      '<button class="primary">Save</button></div>',
  );
  const field = $("dialog textarea");
  field.focus();
  if ($("#ocr"))
    on("#ocr", async (e) => {
      const b = e.target;
      b.disabled = true;
      b.textContent = "Reading…";
      let worker;
      try {
        worker = await Tesseract.createWorker("eng", 1, {
          workerPath: location.origin + "/ocr/worker.min.js",
          workerBlobURL: false,
          corePath: location.origin + "/ocr/tesseract-core-lstm.wasm.js",
          langPath: location.origin + "/ocr",
        });
        const result = await worker.recognize(m.media);
        if (result.data.text.trim()) field.value = result.data.text.trim();
        else alert("No text found. Try a clearer screenshot.");
      } catch {
        alert("Local OCR failed. Type a description instead.");
      } finally {
        worker?.terminate();
        b.disabled = false;
        b.textContent = "Read locally (English)";
      }
    });
  if (m.media)
    on("#extract", async (e) => {
      if (!connected)
        return alert(
          "Restart and enter a key at the terminal. You can also type a description.",
        );
      if (!confirm("Send this file to Groq for transcription?")) return;
      const b = e.target;
      b.disabled = true;
      b.textContent = "Reading…";
      try {
        field.value = await request(
          m.kind === "Image" ? "image" : "audio",
          m.kind === "Image" ? m.media : await (await fetch(m.media)).blob(),
        );
      } catch (err) {
        alert(err.message);
      }
      b.disabled = false;
      b.textContent = "Extract text with Groq";
    });
  if (task) {
    if(m.id && !m.done && (m.notify||m.emailAlert||m.laptopAlert||m.pushAlert)){
      field.insertAdjacentHTML("beforebegin",'<div class="quick"><button type="button" id="later">Snooze 10 min</button><button type="button" id="finish">Done</button><button type="button" id="change-time">Reschedule</button></div>');
      on("#later",()=>act(m,"snooze"));
      on("#finish",()=>act(m,"done"));
      on("#change-time",()=>$("#due").focus());
      $("#convert").textContent=m.repeat && m.repeat!=="once"?"End series":"Complete";
    }
    if (request && !m.due) {
      field.insertAdjacentHTML("beforebegin","<p>Choose a date and time for this reminder. Check the task text below.</p>");
    }
    taskFields(m, () => {
      if (looksLikeKey(field.value)) return alert("Remove credentials first.");
      calendarFile(field.value, schedule(), itemId);
    });
    googleButton(field,schedule);
    const warning=document.createElement("small");
    warning.className="overlap-note";
    warning.setAttribute("role","status");
    $(".schedule").after(warning);
    function checkSlot(){
      const day=$("#due").value,clock=$("#clock").value;
      const conflict=day&&clock&&notes().find(t=>t.kind==="Task" && !t.done && t.id!==m.id && t.clock===clock && t.due && occurrence(t,day).due===day);
      warning.textContent=conflict?"Also scheduled at this time: "+conflict.text.slice(0,70):"";
      warning.hidden=!conflict;
    }
    for(const input of [$("#due"),$("#clock")])input.addEventListener("input",checkSlot);
    checkSlot();
  }
  if (m.versions?.length) {
    const details = document.createElement("details");
    details.innerHTML =
      "<summary>Previous versions</summary>" +
      m.versions
        .map((v) => "<p>" + day(v.time) + " · " + esc(v.text) + "</p>")
        .join("");
    if (!task) {
      details.querySelectorAll("p").forEach((paragraph, index) => {
        const restore = document.createElement("button");
        restore.type = "button";
        restore.className = "link";
        restore.textContent = "Restore this version";
        restore.onclick = () => {
          field.value = m.versions[index].text;
          details.open = false;
          field.focus();
        };
        paragraph.after(restore);
      });
    }
    field.after(details);
  }
  if (m.id) {
    on("#delete", async () => {
      if (
        confirm(
          "Delete this item? Old answers may still quote it. Clear chat history to remove them.",
        )
      ) {
        await persist(items.filter((x) => x.id !== m.id));
        panel.close();
        render();
      }
    });
    on("#convert", async () => {
      if (!task) return edit({ kind: "Task", text: field.value.slice(0, 500) });
      await put({ ...m, done: !m.done,completedDay:m.done?null:m.due,time:Date.now() });
      panel.close();
      render();
    });
  }
  $("#editor").onsubmit = async (e) => {
    e.preventDefault();
    const value = field.value.trim();
    if (!value) return alert("Enter a task or message first.");
    if (task && !m.done) {
      const f = schedule();
      if(f.repeat!=="once"&&!f.due) return alert("Choose the first date.");
      if (f.notify || f.pushAlert || f.laptopAlert || f.emailAlert) {
        if(f.pushAlert){
          try {const state=await api("push/settings");if(!state.endpoint && !confirm("This device has no active push subscription. Save for other subscribed devices?"))return;}catch(e){return alert(e.message);}
        }
        const at = Date.parse(f.due+"T"+f.clock) - f.lead*60000;
        if (!Number.isFinite(at) || at <= Date.now()) return alert("Choose a future alert time or shorten the reminder interval.");
      }
    }
    if (looksLikeKey(value)) return alert("Remove the API key before saving.");
    if (
      notes().some(
        (x) =>
          x.kind === m.kind &&
          x.id !== m.id &&
          key(x.text) === key(value),
      ) &&
      !confirm("This looks like a duplicate. Save another copy?")
    )
      return;
    if (!m.id && m.kind === "Note") {
      const change = conflict(value, notes());
      if (change) {
        if(change.options.length>1)return memoryCenter();
        const target = change.m;

        const updated = change.updated;
        modal(
          "Review a possible change",
          "<p>A saved " +
            esc(change.name) +
            " may have changed. Check both statements before choosing.</p><strong>Saved</strong><p>" +
            esc(change.old) +
            "</p><strong>New</strong><p>" +
            esc(value) +
            '</p><button type="button" id="replace" class="primary">Review updated note</button><button type="button" id="both">Save separately</button>',
        );
        on("#replace", () => {
          edit(target, proposalIndex);
          $("dialog textarea").value = updated;
        });
        on("#both", async () => {
          await put({ kind: "Note", text: value, id: uid(), time: Date.now() });
          panel.close();
          render();
          toast("Saved separately");
        });
        return;
      }
    }
    const versions =
      m.id && m.text !== value
        ? [{ time: m.time, text: m.text }, ...(m.versions || [])].slice(0, 5)
        : m.versions;
    const saved = {
      ...m,
      versions,
      id: itemId,
      time: Date.now(),
      text: field.value.trim(),
      ...(task ? schedule() : { due: "" }),
    };
    if(task) saved.anchor=m.due===saved.due && m.repeat===saved.repeat && m.anchor ? m.anchor : Number(saved.due.slice(-2));
    if (request) {
      const channels = [saved.pushAlert && "phone push",saved.notify && (window.Notification?.permission==="granted"?"browser and in-app":"in-app"), saved.emailAlert && "email", saved.laptopAlert && "Windows"].filter(Boolean);
      const reply = (/[અ-૿]/.test(request)?"સાચવ્યું":/[ऀ-ॿ]/.test(request)?"सहेजा गया":"Saved")+" “"+saved.text+"” · "+saved.due+" · "+saved.clock+" · "+saved.repeat+". "+
        (channels.length ? "Alert "+(saved.lead?saved.lead+" min before":"at the scheduled time")+" via "+channels.join(", ")+".":"No alerts selected.")+
        (saved.notify?" Keep MyRecall open for browser or in-app alerts.":"");
      const next = {id:chat?.id || uid(),kind:"Chat",time:Date.now(),pinned:!!chat?.pinned,text:chat?.text || (saved.text.charAt(0).toUpperCase()+saved.text.slice(1,100)),scopeIds,
        messages:[...(chat?.messages||[]),{q:request,a:reply,mode:"Local",ids:[saved.id],engine:"Tasks",savedAt:Date.now()}]};
      await persist(temporary ? [saved,...items] : [next,saved,...items.filter(x=>x.id!==next.id)]);
      chat=next;
      panel.close();
      render();
      window.scrollTo(0,document.body.scrollHeight);
      return;
    }
    if (proposalIndex !== null && chat) {
      const next = resolved(proposalIndex, "Saved");
      const turn=next.messages[proposalIndex];
      turn.ids=[saved.id];
      turn.savedAt=saved.time;
      turn.field=groups([saved]).find(g=>g.rows.some(r=>key(r.line)===key(turn.proposed||"")))?.name;
      const changed = [saved, ...items.filter((x) => x.id !== saved.id)];
      await persist(
        temporary ? changed : changed.map((x) => (x.id === next.id ? next : x)),
      );
      chat = next;
    } else await put(saved);
    panel.close();
    if (
      page === "Dashboard" ||
      page === "Timeline" ||
      (!task && chat && page === "Chat")
    )
      render();
    else go(task ? "Tasks" : "Chat");
    toast(task && saved.notify && window.Notification?.permission!=="granted" ? "Saved. Keep MyRecall open for in-app alerts." : account ? "Saved to your account" : "Saved on this device");
  };
}
function sourceCard(m, i) {
  return (
    '<button class="card source" data-id="' +
    m.id +
    '"><span>[' +
    (i + 1) +
    "] " +
    esc(m.name || m.kind) +
    " · " +
    day(m.time) +
    "</span>Open source ›</button>"
  );
}

async function ask(input) {
  const q = input.trim();
  if (!q || busy) return;
  if (looksLikeKey(q)) return toast("Use the terminal for your API key.");
  if (q.length > 5000)
    return toast("Please shorten your question to 5,000 characters.");
  const focused = scopeIds.length > 0;
  const files = scopeIds.map((id) =>
    notes().find((m) => m.id === id && m.name && m.text?.trim()),
  );
  if (focused && files.some((m) => !m || looksLikeKey(m.text + " " + m.name)))
    return toast(
      "A file is unavailable. Choose files again or switch to All memories.",
    );
  if(!focused && /^(today|today.s tasks|my tasks today|आज के काम|આજનાં કામ)[?।!]*$/i.test(q)){
    const plan=dayPlan(notes(),/आज/.test(q)?"hi":/આજ/.test(q)?"gu":"en");
    modal("☀ "+localDay(new Date()),'<p id="plan" style="white-space:pre-wrap"></p><button type="button" id="view-tasks">Open tasks</button>');
    $("#plan").textContent=plan;
    on("#view-tasks",()=>{panel.close();go("Tasks");});
    return;
  }
  if(follow && /^(cancel|stop|રદ|रद्द)$/i.test(q)){follow=null;render();return;}
  if(!focused && !follow && /^(?:open |show )?(?:my )?memory cent(?:er|re)$/i.test(q))return memoryCenter();
  const previous=chat?.messages||[];
  const calendarRequest=!focused && !follow && calendarIntent(q);
  if(calendarRequest)return openCalendar(...calendarRequest);
  const fresh=!focused && (parseMessage(q)||eventDraft(q));
  if(fresh && !fresh.due && /^(?:about )?(it|that|this|the same)(?: again)?[.!]?$/i.test(fresh.text)){
    fresh.question="When should I remind you? Try tomorrow at 7 PM.";
  }
  const reminder=fresh || (!focused && follow && (follow.event ? eventDraft(q,new Date(),follow) : parseMessage(q,new Date(),follow)));
  if(!fresh && reminder && follow?.contextText){
    reminder.text=follow.contextText;
    reminder.contextText=follow.contextText;
    if(reminder.due)reminder.question="";
  }
  if(reminder && /^(?:about )?(?:it|that|this|the same)(?: again)?[.!]?$/i.test(reminder.text)){
    const source=reference(previous,notes());
    if(source){
      reminder.text=source;
      reminder.contextText=source;
      reminder.raw=reminder.raw.replace(/(?:about )?(?:it|that|this|the same)\b/i,"");
    }else{
      reminder.text="";
      reminder.raw=reminder.raw.replace(/(?:about )?(?:it|that|this|the same)\b/i,"");
      reminder.question="Which task or note do you mean? Type the reminder text.";
    }
  }
  if(reminder){
    reminder.text=reminder.text.replace(/^about +/i,"");
    const request=fresh?q:follow.request+" · "+q;
    if(reminder.question && (!follow || fresh || (follow.round||0)<3)){
      follow={...reminder,request,round:fresh?0:(follow.round||0)+1};
      $("#clarify")?.remove();
      $(".box").insertAdjacentHTML("beforebegin",'<section id="clarify"><div class="bubble user"></div><div class="bubble" role="status"></div><button class="link" id="manual">Choose manually</button> <button class="link" id="cancel-draft">Cancel</button></section>');
      $("#clarify .user").textContent=request;
      $("#clarify [role]").textContent=reminder.question;
      on("#manual",()=>{follow=null;$("#clarify").remove();edit(reminder,null,request);});
      on("#cancel-draft",()=>{follow=null;render();});
      $(".box textarea").value="";
      $(".box textarea").focus();
      $(".box").scrollIntoView({block:"nearest"});
      return;
    }
    follow=null;
    $("#clarify")?.remove();
    const {kind,text,clock,due,lead,notify,repeat}=reminder;
    return edit({kind,text,clock,due,lead,notify,repeat},null,request);
  }
  if(!focused && /^(?:change|update|set) (it|that) to /i.test(q) && !propose(q,previous,notes())){
    return toast("Which detail? Try “Change my target company to NielsenIQ”.");
  }
  if (!focused && /^remember\b/i.test(q))
    return edit({
      kind: "Note",
      text: q.replace(/^remember[,: ]*(that )?/i, ""),
    });
  busy = true;
  const history = chat?.messages || [];
  const usingCloud = ai;
  const temp = temporary;
  const composer = $(".box");
  composer.querySelector("textarea").value = "";
  const preview = document.createElement("section");
  preview.className = "live";
  preview.innerHTML =
    '<div class="bubble user">' +
    esc(q) +
    '</div><strong>MyRecall AI</strong><div class="bubble" aria-live="polite">Searching your memories…</div>';
  composer.before(preview);
  const output = preview.lastElementChild;
  output.classList.add("waiting");
  const controls = [
    ...document.querySelectorAll("aside, header, .box, article button, #file, #dock"),
  ];
  controls.forEach((el) => (el.inert = true));
  window.scrollTo(0, document.body.scrollHeight);
  try {
    const precise=!focused && recall(q,notes(),history);
    const intent = !focused && (precise || localIntent(q, notes()));
    const list = !focused && /^(?:recent memories|open tasks)$/i.test(q);
    const update = focused ? "" : propose(q, history, notes());
    const proposed = focused ? "" : update || suggestion(q);
    const statement =
      update ||
      (proposed &&
        q.length <= 800 &&
        !/[?]/.test(q) &&
        !/(?:\b(?:help me|please|advise|explain|recommend|suggest|write|create|give me|tell me|can you|could you|how do|what should)\b)/i.test(
          q,
        ) &&
        /^(?:my (?:target company|name|preferred|city|career goal|goal)|i (?:prefer|live in|am pursuing|work at|study at|want to become))\b/i.test(
          q,
        ));
    const pending = statement && conflict(proposed, notes());
    const known =
      statement &&
      notes().some(
        (m) =>
          m.kind === "Note" &&
          key(m.text)===key(proposed),
      );

    let { matches, engine } = focused
      ? { matches: passages(q, files), engine: "Selected files" }
      : statement
        ? { matches: [], engine: "Local" }
        : intent
          ? { matches: intent.matches, engine: "Local" }
          : await rank(
              q,
              notes(),
              history.filter((turn) => !turn.fileOnly),
            );
    const comparison =
      !intent && !list && !statement && offerContext(q, matches, focused);
    if (comparison)
      engine = focused
        ? "Selected files · comparison"
        : "Workspace · comparison";
    else if (!focused && engine !== "Local")
      engine = "All memories · " + engine;
    let a =
      comparison ||
      intent?.answer ||
      matches.map((x, i) => "[" + (i + 1) + "] " + x.line).join("\n") ||
      (/open tasks/i.test(q)
        ? "No open tasks."
        : "I don’t have that information in your saved memories.");
    let ids = matches.map((x) => x.m.id);
    let mode = "Local";
    if (statement || (proposed && !usingCloud)) {
      a = known
        ? "That detail is already saved."
        : pending
          ? "This differs from your saved note. Review the change before updating it."
          : "Would you like to save this as a memory?";
      ids = [];
    }
    if (!comparison && !statement && !intent && !list && usingCloud) {
      output.textContent = "Waiting for Groq…";
      try {
        const turns = focused
          ? []
          : history
              .slice(-4)
              .filter(
                (t) =>
                  t.mode === "Groq" &&
                  !t.fileOnly &&
                  t.savedAt &&
                  !t.ids.some(
                    (id) => notes().find((m) => m.id === id)?.time > t.savedAt,
                  ) &&
                  !t.proposed &&
                  !t.ids.some((id) => !notes().some((n) => n.id === id)),
              )
              .map((t) => ({
                q: t.q.slice(0, 1200),
                a: t.a.replace(/\[\d+\]/g, "").slice(0, 1200),
              }));
        const text = await streamChat(
          {
            question: q,
            history: turns,
            filesOnly: focused,
            excerpts: matches.map((x) => x.line.slice(0, 1500)),
          },
          (value) => {
            output.classList.remove("waiting");
            output.classList.add("reply");
            output.innerHTML = formatReply(value);
            if (
              window.innerHeight + window.scrollY >
              document.body.scrollHeight - 160
            )
              window.scrollTo(0, document.body.scrollHeight);
          },
        );
        const evidence = cited(text, matches);
        a =
          focused && !evidence.ids.length && !evidence.missing
            ? "No cited answer was returned. Here are the selected passages.\n" +
              a
            : evidence.answer;
        if (!focused || evidence.ids.length || evidence.missing)
          ids = evidence.ids;
        mode = "Groq";
      } catch (error) {
        a = error.message + " Local result follows.\n" + a;
        ai = false;
      }
    }
    const next = {
      id: chat?.id || uid(),
      kind: "Chat",
      time: Date.now(),
      pinned: !!chat?.pinned,
      text: chat?.text || q,
      scopeIds,
      messages: [
        ...history,
        {
          q,
          a,
          mode,
          ids,
          engine,
          field:precise?.field,
          eventId:precise?.eventId,
          proposed:known?"":proposed,
          fileOnly: focused,
          savedAt: Date.now(),
        },
      ],
    };
    if (!temp) await put(next);
    chat = next;
    render();
    window.scrollTo(0, document.body.scrollHeight);
  } catch (error) {
    preview.remove();
    composer.querySelector("textarea").value = q;
    toast("Unable to finish. Check storage and try again.");
    console.error(error.name);
  } finally {
    busy = false;
    controls.forEach((el) => (el.inert = false));
    $(".box textarea")?.focus({ preventScroll: true });
  }
}
$("#file").onchange = (e) => {
  upload(e.target.files[0]);
  e.target.value = "";
};
async function record() {
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const r = new MediaRecorder(stream, { mimeType: "audio/webm" }),
      data = [];
    modal(
      "Recording voice note",
      '<p>Recording for up to two minutes. Close to discard.</p><button type="button" class="primary" id="stop">Stop and review</button>',
    );
    let keep = false;
    r.ondataavailable = (e) => data.push(e.data);
    r.onstop = () => {
      clearTimeout(timeout);
      stream.getTracks().forEach((t) => t.stop());
      if (keep)
        upload(new File(data, ["Voice note.webm"], { type: "audio/webm" }));
    };
    const finish = () => {
      keep = true;
      panel.close();
    };
    const timeout = setTimeout(finish, 120000);
    panel.addEventListener("close", () => r.stop(), { once: true });
    on("#stop", finish);
    r.start();
  } catch {
    stream?.getTracks().forEach((t) => t.stop());
    alert(
      "Allow microphone access in Chrome or Edge, or upload an audio file.",
    );
  }
}
function importLocal() {
  modal(
    "Copy browser data",
    '<p>Copy all notes, files, tasks and chats into this empty account. PostgreSQL stores readable content. The browser copy stays separate. Deleting one copy does not delete the other.</p><input type="password" autocomplete="off" placeholder="Browser passphrase, if set"><button type="button" id="copy-local" class="primary">Review import</button>',
  );
  on("#copy-local", async () => {
    try {
      const data = await browserItems($("dialog input").value);
      if (!data.length) return alert("No saved items in this browser profile.");
      if (
        !confirm("Copy " + data.length + " items to " + account.username + "?")
      )
        return;
      // A browser import never opts the user into outbound reminders.
      await persist(
        data.map((m) =>
          m.kind === "Task"
            ? { ...m, emailAlert: false, laptopAlert: false, pushAlert:false }
            : m,
        ),
      );
      panel.close();
      go("Chat");
      toast("Imported " + data.length + " items");
    } catch (e) {
      alert(e.message);
    }
  });
}
function settings() {
  modal(
    "Settings & backup",
    '<h3>Answer mode</h3><p>MiniLM ranks saved text on this device. With Groq enabled, your question, selected excerpts and up to four recent Groq exchanges in this chat go to Groq. Temporary chat also follows this setting.</p><button class="primary" id="toggle" type="button">' +
      (ai ? "Switch to local search" : "Test & enable Groq") +
      "</button><p>" +
      (connected
        ? "Key detected. The test sends a short prompt to up to four chat models. No memories are included."
        : "For Groq, restart the server and enter a key at the hidden prompt.") +
      '</p><p id="checkResult" role="status"></p><h3>Device storage</h3><p>Saved only in this browser profile, ' +
      (secret ? "encrypted with your passphrase." : "currently unencrypted.") +
      ' Clearing site data removes everything. Your export includes private chats and media.</p><button id="export" type="button">Export JSON</button><button id="reset" type="button" class="danger">Erase all data</button>',
  );
  $("#body").insertAdjacentHTML(
    "beforeend",
    '<button type="button" id="lock">' +
      (secret ? "Lock now" : "Set a passphrase") +
      "</button>",
  );
  on("#lock", () => {
    if (secret) return location.reload();
    modal(
      "Protect saved data",
      '<p>Use at least 10 characters. There is no password recovery. Exports remain unencrypted.</p><input required type="password" minlength="10" placeholder="Passphrase"><input required type="password" minlength="10" placeholder="Repeat passphrase"><button class="primary">Encrypt and lock</button>',
    );
    $("#editor").onsubmit = async (e) => {
      e.preventDefault();
      const [a, b] = $("dialog").querySelectorAll("input");
      if (a.value !== b.value) return alert("Passphrases do not match.");
      salt = crypto.getRandomValues(new Uint8Array(16));
      secret = await derive(a.value, salt);
      await persist(items);
      location.reload();
    };
  });
  if (account) {
    const heading = $("#checkResult").nextElementSibling;
    heading.textContent = "PostgreSQL workspace";
    heading.nextElementSibling.textContent =
      "Signed in as " +
      account.username +
      ". Stored in PostgreSQL without browser passphrase encryption. JSON exports are readable.";
    $("#lock").remove();
    $("#body").insertAdjacentHTML(
      "afterbegin",
      '<button type="button" class="primary" id="security">Account & security</button>',
    );
    $("#security").insertAdjacentHTML(
      "afterend",
      '<button type="button" id="notifications">Notifications</button>',
    );
    on("#notifications", () => notifications(modal));
    on("#security", () => securityPanel(modal));
    $("#reset").textContent = "Erase workspace data";
    if (!items.length) {
      $("#body").insertAdjacentHTML(
        "beforeend",
        '<button type="button" id="import-local">Copy browser data</button>',
      );
      on("#import-local", importLocal);
    }
  }
  $("#toggle").disabled = !connected;
  on("#toggle", async (e) => {
    const button = e.currentTarget,
      out = $("#checkResult");
    if (ai) {
      ai = false;
      panel.close();
      render();
      return;
    }
    button.disabled = true;
    out.textContent = "Checking the chat model…";
    try {
      const model = await request("check", "test");
      if (!panel.open || !button.isConnected) return;
      ai = true;
      panel.close();
      $("#status").textContent = "Groq enabled";
      toast("Connected to " + model);
    } catch (err) {
      out.textContent = err.message;
      button.disabled = false;
    }
  });
  on("#export", () => {
    if (
      !confirm(
        "This file will contain all personal data in readable, unencrypted form. Export anyway?",
      )
    )
      return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(items)], { type: "application/json" }),
    );
    a.download = "MyRecall.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  });
  on("#reset", async () => {
    if (
      confirm(
        "Permanently delete all chats, memories, tasks and files from " +
          (account ? "your PostgreSQL account?" : "this browser?"),
      )
    ) {
      await persist([]);
      panel.close();
      go("Chat");
    }
  });
}
on("#status", settings);
on("#settings", settings);
function openBrowser() {
  const opening = indexedDB.open("myrecall", 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore("store");
  opening.onerror = () => toast("Allow browser storage to use MyRecall.");
  opening.onsuccess = () => {
    db = opening.result;
    const store = db.transaction("store").objectStore("store");
    const revision = store.get("revision");
    revision.onsuccess = () => setRevision(revision.result);
    const r = store.get("items");
    r.onsuccess = () => {
      const stored = r.result || [];
      if (Array.isArray(stored)) {
        items = stored;
        render();
        return;
      }
      $("#side").style.visibility = "hidden";
      modal(
        "Unlock MyRecall",
        '<input required type="password" autocomplete="current-password" placeholder="Your passphrase"><button class="primary">Unlock</button>',
      );
      $("#close").hidden = true;
      $("#close").style.display = "none";
      panel.oncancel = (e) => e.preventDefault();
      $("#editor").onsubmit = async (e) => {
        e.preventDefault();
        try {
          salt = stored.salt;
          const key = await derive($("dialog input").value, salt);
          const clear = await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: stored.iv },
            key,
            stored.data,
          );
          items = JSON.parse(new TextDecoder().decode(clear));
          secret = key;
          panel.close();
          $("#body").innerHTML = "";
          $("#close").style.display = "";
          $("#close").hidden = false;
          panel.oncancel = null;
          $("#side").style.visibility = "";
          render();
        } catch {
          alert("Could not unlock. Check your passphrase.");
        }
      };
    };
  };
}
async function start() {
  const config = await fetch("/config", { cache: "no-store" })
    .then((r) => { if (!r.ok) throw Error("Settings unavailable"); return r.json(); });
  connected = !!config?.connected;
  if (config)
    localStorage.setItem("workspace", config.accounts ? "account" : "browser");
  if (config?.accounts) {
    if ("BroadcastChannel" in window) {
      const channel = new BroadcastChannel("myrecall-auth");
      channel.onmessage = () => location.reload();
    }
    const data = await signIn();
    if (data !== null) {
      items = data;
      const validate = async () => {
        try {
          const r = await fetch("/api/session", { cache: "no-store" });
          if (
            r.status === 401 ||
            (r.ok && (await r.json()).owner !== account.owner)
          )
            location.replace("/login");
        } catch {}
      };
      setInterval(validate, 30000);
      window.addEventListener("focus", validate);
      window.addEventListener("pageshow", (e) => {
        if (e.persisted) location.reload();
      });
      render();
    }
  } else if (!config && localStorage.getItem("workspace") === "account") {
    throw Error("Account server unavailable.");
  } else openBrowser();
}
export const workspaceReady = start();
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {});
