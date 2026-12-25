import {localDay,localClock} from "./daily.js";
import {occurrence} from "./assistant.js";
import {looksLikeKey} from "./api.js";

const noon=day=>new Date(day+"T12:00:00");
const label=(d,options)=>d.toLocaleDateString("en-GB",options);
function offset(d,n){const r=new Date(d);r.setDate(r.getDate()+n);return r;}
export function forDay(tasks,day){
  return tasks.filter(t=>t.kind==="Task" && t.due && t.due<=day &&
    (t.done?t.due===day:occurrence(t,day).due===day))
    .sort((a,b)=>(a.clock||"23:59").localeCompare(b.clock||"23:59"));
}
export function calendarURL(t,minutes=30){
  const title=(t.text||"").trim().replace(/\s+/g," ");
  if(!title || !t.due || !t.clock)throw Error("Enter a task, date and time first.");
  if(looksLikeKey(title))throw Error("Remove credentials before sharing.");
  if(title.length>250)throw Error("Shorten the event title to 250 characters before sharing.");
  const start=new Date(t.due+"T"+t.clock);
  if(!Number.isFinite(+start)||localDay(start)!==t.due||localClock(start)!==t.clock)
    throw Error("Check the date and time in your current time zone.");
  if(![15,30,45,60,90,120].includes(minutes))throw Error("Choose an event length.");
  const compact=d=>d.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"");
  const url=new URL("https://calendar.google.com/calendar/render");
  const params=new URLSearchParams({action:"TEMPLATE",text:title,
    dates:compact(start)+"/"+compact(new Date(+start+minutes*60000)),
    ctz:Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC"});
  if(["daily","weekly","monthly"].includes(t.repeat))params.set("recur","RRULE:FREQ="+t.repeat.toUpperCase());
  url.search=params.toString();
  return url.href;
}
function share(t,minutes,feedback){
  try{
    const url=calendarURL(t,minutes);
    const link=document.createElement("a");
    link.href=url;link.target="_blank";link.rel="noopener noreferrer";link.click();
    feedback("Review the alert and repeat settings in Google Calendar, then press Save.");
  }catch(e){feedback(e.message);}
}
export function googleButton(field,schedule){
  const block=document.createElement("section");
  block.className="gcal";
  block.innerHTML='<label>Event length<select aria-label="Google event length">'+[15,30,45,60,90,120].map(n=>'<option '+(n===30?'selected':'')+' value="'+n+'">'+n+' min</option>').join("")+'</select></label><button type="button" id="google-event">Add to Google Calendar ↗</button><small>Opens a separate Google draft with this task title and schedule. Save each copy separately. Later edits won’t sync.</small><small role="status"></small>';
  document.getElementById("calendar").before(block);
  block.querySelector("button").onclick=()=>share({...schedule(),text:field.value},Number(block.querySelector("select").value),message=>block.lastElementChild.textContent=message);
}
export function calendarView(items,modal,edit,mode="month",selected=new Date()){
  const tasks=items.filter(t=>t.kind==="Task"&&t.due);
  const today=localDay(new Date());
  let cursor=noon(localDay(selected));
  modal("Calendar",'<section id="schedule-view"></section>');
  const root=document.getElementById("schedule-view");
  const make=(tag,where,text,cls="")=>{
    const el=document.createElement(tag);el.textContent=text;el.className=cls;where.append(el);return el;
  };
  const button=(parent,text,fn,cls="")=>{
    const el=make("button",parent,text,cls);el.type="button";el.onclick=fn;return el;
  };
  function move(n){
    if(mode==="month"){cursor.setDate(1);cursor.setMonth(cursor.getMonth()+n);}
    else cursor=offset(cursor,n*(mode==="week"?7:1));
    draw();
  }
  function draw(){
    root.replaceChildren();
    const head=make("div",root,"","cal-head");
    const tabs=make("div",head,"","cal-tabs");
    for(const m of ["day","week","month"]){
      const tab=button(tabs,m[0].toUpperCase()+m.slice(1),()=>{mode=m;draw();});
      tab.setAttribute("aria-pressed",String(mode===m));
    }
    button(head,"Today",()=>{cursor=noon(localDay(new Date()));draw();},"link");
    const nav=make("div",root,"","cal-head");
    button(nav,"‹",()=>move(-1)).setAttribute("aria-label","Previous "+mode);
    make("strong",nav,label(cursor,{month:"long",year:"numeric"}));
    button(nav,"›",()=>move(1)).setAttribute("aria-label","Next "+mode);
    const date=localDay(cursor);
    if(mode!=="day"){
      const grid=make("div",root,"","cal-grid");
      for(const d of ["Mo","Tu","We","Th","Fr","Sa","Su"])make("small",grid,d);
      const first=new Date(cursor);
      if(mode==="month")first.setDate(1);
      const start=offset(first,-((first.getDay()+6)%7));
      const days=mode==="week"?7:Math.ceil(((first.getDay()+6)%7+new Date(first.getFullYear(),first.getMonth()+1,0).getDate())/7)*7;
      for(let i=0;i<days;i++){
        const d=offset(start,i),key=localDay(d),count=forDay(tasks,key).filter(t=>!t.done).length;
        const b=button(grid,d.getDate(),()=>{cursor=d;draw();},mode==="month"&&d.getMonth()!==cursor.getMonth()?"other":"");
        b.dataset.date=key;
        b.setAttribute("aria-pressed",String(date===key));
        b.setAttribute("aria-label",key+", "+count+" open tasks");
        if(count)b.classList.add("has-tasks");
        if(key===today)b.setAttribute("aria-current","date");
      }
    }
    const rows=forDay(tasks,date);
    const caption=make("div",root,"","cal-head");
    make("strong",caption,label(cursor,{weekday:"short",day:"numeric",month:"short"}));
    function open(t){document.querySelector("dialog").close();edit(t);}
    button(caption,"+ Add task",()=>open({kind:"Task",due:date,notify:true,clock:"",lead:0}),"link");
    if(!rows.length)make("p",root,"Nothing scheduled for this day.","cal-empty");
    const seen=new Set();
    for(const t of rows){
      const line=make("div",root,"","cal-line");
      const time=make("span",line,t.clock||"Anytime");
      if(t.done)time.textContent="Done";
      if(t.clock&&!t.done){
        if(seen.has(t.clock))make("small",time,"Overlap");
        seen.add(t.clock);
      }
      const title=button(line,t.text,()=>open(t),"cal-task");
      if(t.repeat&&t.repeat!=="once")make("small",title,t.repeat+" · edit series");
      if(!t.done&&t.clock){
        const add=button(line,"Google ↗",()=>share({...t,due:date,repeat:"once"},30,msg=>status.textContent=msg),"link");
        add.title="Open this occurrence in Google Calendar";
      }
    }
    const status=make("small",root,rows.length?"Google ↗ shares this occurrence’s title and time for a 30-minute draft. Open the task for repeat and duration options.":"");
    status.setAttribute("role","status");
  }
  draw();
}
