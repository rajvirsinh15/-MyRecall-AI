import {occurrence,permissionHelp} from "./assistant.js";
import {localDay} from "./daily.js";
import { details } from "./daily.js";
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
  $("#clock").value = m.clock ?? "09:00";
  const lead = $("#lead");
  for (const [value, title] of leads) lead.add(new Option(title, value));
  lead.value = m.lead ?? 15;
  $("#permission").insertAdjacentHTML("beforebegin",'<label>Repeat<select id="repeat"><option value="once">Once</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label>');
  $("#repeat").value=m.repeat||"once";
  const notify = $("#notify");
  notify.checked = !!m.notify;
  const state = $("#permission");
  state.insertAdjacentHTML("afterend", '<label class="check"><input type="checkbox" id="preview-task">Show task text on alerts</label><small>Visible on the lock screen or shared desktop.</small>');
  $("#preview-task").checked = m.previewTask ?? !m.id;
  if (account) {
    $("#calendar").insertAdjacentHTML(
      "beforebegin",
      '<label class="check"><input type="checkbox" id="laptop-alert">Windows laptop alert</label><label class="check"><input type="checkbox" id="email-alert">Email reminder</label><small id="delivery-hint">Checking notification settings…</small>',
    );
    $("#calendar").insertAdjacentHTML("beforebegin",'<label class="check"><input type="checkbox" id="push-alert">Phone push · subscribed devices</label><small id="push-note">Enable this device in Phone &amp; morning alerts first.</small>');
    const push=$("#push-alert");
    push.checked=!!m.pushAlert;
    if(window.Notification?.permission==="denied"){
      $("#push-note").textContent="Blocked here. Phone push can only reach other enabled devices.";
    }
    push.onchange=()=>{if(push.checked)notify.checked=false;explain();};
    api("push/settings").then(async info=>{
      if(window.Notification?.permission!=="granted" || !push.isConnected || !info.endpoint || !navigator.serviceWorker) return;
      const reg=await navigator.serviceWorker.ready;
      const sub=await reg.pushManager?.getSubscription();
      if(!push.isConnected || sub?.endpoint!==info.endpoint)return;
      $("#push-note").textContent="Enabled on this device";
      if(!m.id && notify.checked && !push.matches(":focus")){push.checked=true;notify.checked=false;explain();}
    }).catch(()=>{});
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
        laptop.closest("label").hidden = !info.laptop && !laptop.checked;
        laptop.disabled = !info.laptop && !laptop.checked;
        email.disabled = !(info.mail && info.email) && !email.checked;
        hint.textContent =
          (info.mail && info.email
            ? "Email includes the first 120 characters of the task."
            : "Enable email in Settings & backup → Notifications.") +
          (info.laptop
            ? " Windows alerts appear on the server desktop."
            : "");
      })
      .catch(() => (hint.textContent = "Notification settings unavailable."));
  }
  const allow=document.createElement("button");
  allow.type="button";
  allow.className="link";
  allow.textContent="Allow browser notifications";
  state.after(allow);
  const explain = () => {
    const permission=window.Notification?.permission;
    allow.hidden=!notify.checked || permission!=="default";
    state.textContent=!notify.checked ? "Turn on for in-app alerts." :
      permission==="granted" ? "Browser and in-app alerts are on. Keep this tab open." :
      "In-app alerts only. Keep MyRecall open."+(permission==="denied" ? " "+permissionHelp() : "");
    due.required=!!(notify.checked || $("#push-alert")?.checked ||
      $("#laptop-alert")?.checked || $("#email-alert")?.checked);
  };
  allow.onclick=async()=>{
    try {await Notification.requestPermission();} catch {}
    if(state.isConnected) explain();
  };
  notify.onchange=explain;
  explain();
  $("#calendar").onclick = download;
}
export function schedule() {
  return {
    due: $("#due").value,
    clock: $("#clock").value,
    zone:Intl.DateTimeFormat().resolvedOptions().timeZone,
    repeat:$("#repeat").value,
    pushAlert:!!$("#push-alert")?.checked,
    lead: Number($("#lead").value),
    notify: $("#notify").checked,
    previewTask: $("#preview-task").checked,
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
export function watchTasks(getTasks, scope, toast, open) {
  const key = "myrecall.alerts." + scope;
  const seen = new Set();
  function check() {
    const now = Date.now();
    const pending = [];
    let stored = [];
    try {
      stored = JSON.parse(localStorage.getItem(key) || "[]");
    } catch {}
    if (Array.isArray(stored)) for (const id of stored) seen.add(id);
    const active = [];
    for (const task of getTasks()) {
      if(task.kind!=="Task" || !task.notify || task.done) continue;
      const t=occurrence(task,localDay(new Date(now+(task.lead||0)*60000)));
      if (t.kind !== "Task" || t.done || !t.notify || !t.due) continue;
      const deadline = Date.parse(t.due + "T" + t.clock);
      const trigger = deadline - t.lead * 60000;
      if (!Number.isFinite(trigger) || now > deadline + 86400000) continue;
      const id = t.id + "." + trigger;
      if (seen.has(t.id + "." + t.time)) seen.add(id);
      active.push(id);
      if (now < trigger || seen.has(id)) continue;
      seen.add(id);
      pending.push({t,id});
    }
    if (!pending.length) return;
    try {
      localStorage.setItem(
        key,
        JSON.stringify(active.filter((id) => seen.has(id))),
      );
    } catch {}
    for (const {t,id} of pending) {
      const {title,body} = details(t, now);
      const card = document.createElement("button");
      card.type = "button";
      card.textContent = title+"  ·  "+body+"  ›";
      card.onclick = () => {card.remove(); open(t.id);};
      const group=document.createElement("div");
      group.className="alert-group";
      group.dataset.task=t.id;
      group.dataset.stamp=t.time;
      group.append(card);
      card.onclick=()=>{group.remove();open(t.id,"",t.due,t.time);};
      for(const [action,label] of [["snooze","Snooze 10m"],["done","Done"],["reschedule","Reschedule"]]){
        const btn=document.createElement("button");
        btn.textContent=label;
        btn.onclick=()=>{group.remove();open(t.id,action,t.due,t.time);};
        group.append(btn);
      }
      const dismiss=document.createElement("button");
      dismiss.type="button";
      dismiss.className="clear-popup";
      dismiss.textContent="×";
      dismiss.setAttribute("aria-label","Dismiss popup");
      dismiss.onclick=()=>group.remove();
      group.append(dismiss);
      tray.append(group);
      setTimeout(()=>group.remove(),30000);
      if (!("Notification" in window) || Notification.permission !== "granted") continue;
      const label = t.previewTask ? title.slice(0,100) : "MyRecall reminder";
      const options = {body, tag:"myrecall-"+scope+"-"+id, data:{id:t.id,owner:scope,day:t.due,stamp:t.time}, icon:"/192.png"};
      const fallback = () => {
        try {
          const alert = new Notification(label, options);
          alert.onclick = () => {window.focus(); open(t.id); alert.close();};
        } catch {toast("Browser alert unavailable. Check Tasks.");}
      };
      if (navigator.serviceWorker?.controller)
        navigator.serviceWorker.ready.then(reg=>reg.showNotification(label,{...options,actions:[{action:"snooze",title:"Snooze 10m"},{action:"done",title:"Done"},{action:"reschedule",title:"Reschedule"}].slice(0,Notification.maxActions??3)})).catch(fallback);
      else fallback();
    }
  }
  const tray = document.createElement("div");
  tray.id = "task-alerts";
  tray.setAttribute("aria-live","polite");
  document.body.append(tray);
  setInterval(check, 2000);
  document.addEventListener("visibilitychange", check);
  window.addEventListener("focus", check);
  setTimeout(check, 500);
}
