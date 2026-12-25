import {draft,localDay,localClock} from "./daily.js";
import {api,account} from "./workspace.js";

export function occurrence(t,day=localDay(new Date())) {
  if (!t.repeat || t.repeat==="once" || !t.due || t.due>=day) return t;
  const start=new Date(t.due+"T12:00"), d=new Date(day+"T12:00");
  if (t.repeat==="weekly") d.setDate(d.getDate()+(7+start.getDay()-d.getDay())%7);
  if (t.repeat==="monthly") {
    const anchor=t.anchor||start.getDate();
    const clamp=()=>d.setDate(Math.min(anchor,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));
    clamp();
    if(localDay(d)<day){d.setMonth(d.getMonth()+1,1);clamp();}
  }
  return {...t,due:localDay(d)};
}

export function advance(t,day) {
  if (!t.repeat || t.repeat==="once") return {...t,done:true};
  const d=new Date(day+"T12:00");
  d.setDate(d.getDate()+1);
  return {...occurrence(t,localDay(d)),anchor:t.anchor||Number(t.due.slice(-2))};
}

export function parseMessage(q,now=new Date(),partial=null) {
  const language=partial?.language||(/[\u0a80-\u0aff]/.test(q)?"gu":/[\u0900-\u097f]/.test(q)?"hi":"en");
  const command=/(?:याद दिला(?:ना|ओ|एं|एँ)?|યાદ કરાવ(?:જો|વું|ો)?|યાદ અપાવ(?:જો|વું|ો)?|yaad (?:dilana|dilao|karavjo))\s*[.!।]?/i;
  if (!partial && !command.test(q) && !/^(?:please )?(?:remind me|set (?:a )?reminder)\b/i.test(q)) return null;
  let s=q.replace(command," ").replace(/^(?:please )?(?:remind me|set (?:a )?reminder)\b[:, ]*/i,"")
    .replace(/^(?:મને|मुझे|mujhe|mane) +/i,"")
    .replace(/[૦-૯०-९]/g,c=>String(c.charCodeAt(0)-(c.charCodeAt(0)>=0xae6?0xae6:0x966)))
    .replace(/कल|કાલે|\b(?:kal|kale)\b/gi," tomorrow ")
    .replace(/आज|આજે|\baaj\b/gi," today ")
    .replace(/(\d+)\s*(?:मिनट बाद|મિનિટ પછી)/g," in $1 minutes ")
    .replace(/(\d+)\s*(?:घंटे बाद|કલાક પછી)/g," in $1 hours ")
    .replace(/(सुबह|શુભ સવારે|સવારે|subah|savare|शाम|रात|સાંજે|રાત્રે|shaam|sanje)\s*(\d{1,2}(?::\d\d)?)\s*(?:बजे|વાગ્યે|baje|vagye)?/gi,
      (_,period,h)=>" "+h+(/सुबह|સવારે|subah|savare/i.test(period)?" am ":" pm "))
    .replace(/(\d{1,2}(?::\d\d)?\s*(?:am|pm))\s*(?:बजे|વાગ્યે)/gi," $1 ");
  let repeat=partial?.repeat||"once";
  for (const [key,re] of [["daily",/\b(?:daily|every day|roz)\b|हर दिन|रोज़?|દરરોજ|રોજ/i],
    ["weekly",/\b(?:weekly|every week)\b|हर हफ्ते|દર અઠવાડિયે/i],
    ["monthly",/\b(?:monthly|every month)\b|हर महीने|દર મહિને/i]]) {
    if(re.test(s)){repeat=key;s=s.replace(re," ");}
  }
  s=s.replace(/\s+/g," ").trim();
  let prior=partial?.raw||"";
  if(/\b(today|tomorrow)\b/i.test(s)) prior=prior.replace(/\b(today|tomorrow)\b/gi,"");
  if(/\d/.test(s)) prior=prior.replace(/\bat +\d{1,2}\s*$/i,"");
  const raw=[prior,s].filter(Boolean).join(" ").trim();
  const weekday=raw.match(/\b(?:(every|on|next) +)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i);
  const exact=raw.match(/\b(?:on +)?(\d{4}-\d{2}-\d{2})\b/);
  const explicit=weekday||exact;
  const task=draft("Remind me "+(explicit?raw.replace(explicit[0]," "):raw),now);
  if(explicit){
    if(weekday?.[1]?.toLowerCase()==="every")repeat="weekly";
    let when=new Date(now);
    if(weekday){
      const index="sunday monday tuesday wednesday thursday friday saturday".split(" ").indexOf(weekday[2].toLowerCase());
      let delta=(index-now.getDay()+7)%7;
      if(!delta && (weekday[1]?.toLowerCase()==="next" || task.due>localDay(now)))delta=7;
      when.setDate(when.getDate()+delta);
    }else when=new Date(exact[1]+"T12:00");
    const day=localDay(when);
    if(!task.clock || !Number.isFinite(+when) || (exact && day!==exact[1]) ||
       new Date(day+"T"+task.clock)<=now || /\b(?:today|tomorrow|in +\d+)\b/i.test(raw) || (weekday && exact))task.due="";
    else task.due=day;
  }
  task.text=task.text.replace(/^(?:to|for|at)$/i,"").replace(/\s+(?:का|की|के लिए|માટે)$/,"").trim();
  if(!task.due) task.text=task.text.replace(/\b(today|tomorrow|at)\b/gi,"").trim();
  const prompts={
    en:["What should I remind you about?","When should I remind you? Try tomorrow at 7 PM."],
    hi:["किस काम की याद दिलाऊँ?","कब याद दिलाऊँ? जैसे कल शाम 7 बजे।"],
    gu:["શેની યાદ અપાવું?","ક્યારે યાદ અપાવું? જેમ કે કાલે સાંજે 7 વાગ્યે."]
  };
  return {...task,raw,language,repeat,question:!task.text?prompts[language][0]:!task.due?prompts[language][1]:""};
}

export function dayPlan(tasks,language="en") {
  const day=localDay(new Date());
  const list=tasks.filter(t=>t.kind==="Task"&&!t.done&&t.due).map(t=>occurrence(t,day))
    .filter(t=>t.due===day).sort((a,b)=>(a.clock||"").localeCompare(b.clock||""));
  return ({en:"Today’s tasks",hi:"आज के काम",gu:"આજનાં કામ"})[language]+" ("+list.length+")\n"+
    list.map(t=>(t.clock||"")+" · "+t.text.slice(0,120)).join("\n");
}

export function permissionHelp(){
  if (/Android/i.test(navigator.userAgent)) return "In Chrome, tap the site controls beside the address → Permissions → Notifications → Allow. Also check Android Settings → Apps → Chrome → Notifications. Then reopen MyRecall.";
  return "Open site settings beside the address, allow notifications and reload. Check your system notification settings too.";
}
export async function pushSettings(modal,toast) {
  if(!account) return toast("Sign in on the HTTPS account site to enable closed-app push.");
  if(window.Notification?.permission==="denied"){
    modal("Notifications blocked",'<p id="blocked-help"></p><p>In-app reminders still work while this page is open. For phone push, return here after allowing notifications.</p><button type="button" id="permission-recheck" class="primary">Check again</button>');
    document.getElementById("blocked-help").textContent=permissionHelp();
    document.getElementById("permission-recheck").onclick=()=>{
      if(Notification.permission==="denied") return toast("Notifications are still blocked.");
      document.querySelector("dialog").close();
      pushSettings(modal,toast);
    };
    return;
  }
  if(!navigator.serviceWorker || !window.isSecureContext || !("PushManager" in window) || !("Notification" in window))
    return toast("Use HTTPS. On iPhone, add MyRecall to your Home Screen and open it there.");
  try {
    const info=await api("push/settings");
    if(info.owner!==account.owner) return;
    const reg=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error("Device setup timed out. Reload and try again.")),15000))]);
    const old=await reg.pushManager.getSubscription();
    const active=old && info.endpoint===old.endpoint;
    modal("Phone & morning alerts",'<p id="device-state"></p><label>Morning summary · local time<input type="time" id="morning" max="11:59"></label><label class="check"><input type="checkbox" id="brief">Include task names in summary</label><small>Clear time to stop summaries. Lock screen previews may be visible to others. Stay signed in for push.</small><div class="row"><button type="button" id="test-push">Test push</button><button type="button" id="off">Turn off</button><button type="button" class="primary" id="enable">Enable / save</button></div>');
    const el=id=>document.getElementById(id);
    el("device-state").textContent=active?"Enabled on this device":"Enable alerts here, then select Phone push on a task.";
    el("morning").value=active?info.morning:"08:00";
    el("brief").checked=info.preview;
    el("test-push").hidden=!active;
    el("test-push").onclick=async()=>{
      try{await api("push/test",{});el("device-state").textContent="Test accepted by provider. Check your notifications.";}
      catch(e){el("device-state").textContent=e.message;}
    };
    el("off").onclick=async()=>{
      await api("push/disable",{});
      if(old) await old.unsubscribe();
      document.querySelector("dialog").close();
      toast("Device alerts disabled");
    };
    el("enable").onclick=async()=>{
      if(!el("morning").reportValidity())return;
      try {
        if(Notification.permission!=="granted" && await Notification.requestPermission()!=="granted"){
          el("device-state").textContent=permissionHelp();
          return;
        }
        const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:info.key});
        await api("push/enable",{...sub.toJSON(),zone:Intl.DateTimeFormat().resolvedOptions().timeZone,
          morning:el("morning").value,preview:el("brief").checked});
        document.querySelector("dialog").close();
        toast("Device alerts enabled. Select Phone push when saving a task.");
      } catch(e){el("device-state").textContent=Notification.permission==="denied"?permissionHelp():e.message;}
    };
  } catch(e){toast(e.message);}
}
