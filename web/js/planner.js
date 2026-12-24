import {localDay} from "./daily.js";
import {occurrence} from "./assistant.js";
import {icon} from "./graphics.js";

const esc = s => String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const clock = t => Date.parse(t.due+"T"+(t.clock||"23:59"));
export const channel = t => t.notify || t.laptopAlert || t.emailAlert || t.pushAlert;
export function plan(items,now=new Date()){
  const day=localDay(now);
  const tasks=items.filter(m=>m.kind==="Task");
  const open=tasks.filter(m=>!m.done&&m.due).map(m=>occurrence(m,day)).sort((a,b)=>clock(a)-clock(b));
  const finished=tasks.filter(t=>t.done?t.due===day:t.completedDay===day && t.due!==day).length;
  const remaining=open.filter(t=>t.due===day).length;
  const alerts=tasks.filter(t=>!t.done&&t.due&&channel(t)).map(t=>{
    const advance=(t.lead||0)*60000;
    const due=occurrence(t,localDay(new Date(+now+advance)));
    const fire=clock(due)-advance;
    return {task:due,fire,key:t.id+"."+fire};
  }).filter(a=>a.fire<=now).sort((a,b)=>b.fire-a.fire);
  return {late:open.filter(m=>clock(m)<now),next:open.filter(m=>clock(m)>=now),finished,total:finished+remaining,alerts};
}
export function chatName(m,items){
  const turn=m.messages?.[0];
  if(!turn || turn.q!==m.text) return m.text;
  const task=turn.engine==="Tasks" && items.find(t=>t.kind==="Task"&&turn.ids?.includes(t.id));
  const label=task?.text || m.text.replace(/^(?:please )?(?:what(?: is|’s|'s) my |tell me about |can you (?:tell me |explain )?|show me )/i,"").replace(/\?$/,"");
  return label.charAt(0).toUpperCase()+label.slice(1);
}
export function timeLabel(t,now=new Date()){
  const tomorrow=new Date(now); tomorrow.setDate(tomorrow.getDate()+1);
  const date=t.due===localDay(now)?"Today":t.due===localDay(tomorrow)?"Tomorrow":new Date(clock(t)).toLocaleDateString("en-GB",{day:"numeric",month:"short"});
  return date+(t.clock?" · "+new Date(clock(t)).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"}):"")+(t.repeat&&t.repeat!=="once"?" · "+t.repeat:"");
}
export function agenda(target,items,{edit,act,view,tab="next"}){
  const model=plan(items);
  const rows=model[tab];
  const {finished,total}=model;
  const count=total?Math.round(100*finished/total):0;
  const action=(type,label,symbol)=>'<button type="button" data-do="'+type+'" aria-label="'+label+'" title="'+label+'">'+(type==="done"?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>':icon(symbol))+'</button>';
  const lines=rows.slice(0,3).map((t,i)=>'<div class="plan-row" data-index="'+i+'">'+
    action("done","Mark done","Check")+
    '<button type="button" class="task-summary" data-do="open"><span>'+esc(t.text)+'</span><small>'+esc(timeLabel(t))+'</small></button>'+
    (channel(t)?action("snooze","Snooze 10 minutes","Snooze"):"")+action("move","Reschedule","Calendar")+'</div>').join("");
  target.innerHTML='<div class="row"><h3>Agenda</h3><button class="link" type="button" id="show-all">All tasks '+icon("Arrow")+'</button></div>'+
    '<div class="pace"><span>Today</span><progress max="100" value="'+count+'" aria-label="Today’s progress"></progress><span>'+(total?finished+" of "+total+" done":"No tasks due")+'</span></div>'+
    '<div class="segments">'+[["next","Upcoming"],["late","Overdue"]].map(([k,label])=>'<button type="button" data-tab="'+k+'" aria-pressed="'+(tab===k)+'">'+label+' <b>'+model[k].length+'</b></button>').join("")+'</div>'+
    (lines||'<button type="button" class="nothing">'+icon(tab==="late"?"Check":"Calendar")+'<span>'+(tab==="late"?"No overdue tasks":"No upcoming tasks")+'</span><b>Set a reminder +</b></button>');
  target.querySelector("#show-all").onclick=()=>view(tab);
  for(const b of target.querySelectorAll("[data-tab]"))b.onclick=()=>agenda(target,items,{edit,act,view,tab:b.dataset.tab});
  const empty=target.querySelector(".nothing");
  if(empty)empty.onclick=()=>edit({kind:"Task",notify:true,lead:0,clock:""});
  for(const b of target.querySelectorAll("[data-do]")) b.onclick=async()=>{
    const t=rows[+b.closest(".plan-row").dataset.index];
    const op=b.dataset.do;
    if(op==="open"||op==="move"){
      edit(t);
      if(op==="move")document.querySelector("#due")?.focus();
    }else{
      b.disabled=true;
      try{await act(t,op);}finally{b.disabled=false;}
    }
  };
}
export function inbox(scope,getItems,{modal,edit,settings}){
  const bell=document.querySelector("#inbox");
  const storage="myrecall.read."+scope;
  let read=new Set();
  try{read=new Set(JSON.parse(localStorage.getItem(storage)||"[]"));}catch{}
  const rows=()=>plan(getItems()).alerts;
  function refresh(){
    const count=rows().filter(a=>!read.has(a.key)).length;
    bell.innerHTML=icon("Bell")+(count?'<b>'+(count>99?"99+":count)+'</b>':"");
    bell.setAttribute("aria-label","Notifications, "+count+" unread");
  }
  function mark(keys){
    for(const k of keys)read.add(k);
    read=new Set(rows().filter(a=>read.has(a.key)).map(a=>a.key));
    try{localStorage.setItem(storage,JSON.stringify([...read]));}catch{}
    refresh();
  }
  function show(){
    const list=rows();
    modal("Notifications",'<div class="inbox-head"><span>Due reminders</span><button type="button" class="link" id="mark-read">Mark all read</button></div>'+
      (list.map(({task,key},i)=>'<button type="button" data-alert="'+i+'" class="inbox-item '+(read.has(key)?"":"unread")+'">'+icon("Bell")+'<span>'+esc(task.previewTask?task.text.slice(0,160):"Private reminder")+'<small>'+esc(timeLabel(task))+'</small></span>'+icon("Arrow")+'</button>').join("")||'<p>No reminders are due. New reminders will appear here when it’s time.</p>')+
      '<button class="link" type="button" id="alert-prefs">'+icon("Gear")+'Phone & morning alerts</button>');
    const all=document.querySelector("#mark-read");
    all.disabled=!list.some(a=>!read.has(a.key));
    all.onclick=()=>{mark(list.map(a=>a.key));show();};
    for(const b of document.querySelectorAll("[data-alert]"))b.onclick=()=>{
      const a=list[+b.dataset.alert];mark([a.key]);edit(a.task);
    };
    document.querySelector("#alert-prefs").onclick=()=>{document.querySelector("dialog").close();settings();};
  }
  bell.onclick=show;
  window.addEventListener("storage",e=>{
    if(e.key===storage){try{read=new Set(JSON.parse(e.newValue||"[]"));refresh();}catch{}}
  });
  return refresh;
}
