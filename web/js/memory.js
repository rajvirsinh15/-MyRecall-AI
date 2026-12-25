// Derived from the active workspace on demand. No second copy of personal facts.
import {localDay,localClock} from "./daily.js";
import {occurrence} from "./assistant.js";
const fields=[
  ["Preferred language","preferred language|language preference","my preferred language is|i prefer speaking"],
  ["Study goal","study goal|learning goal","my (?:study|learning) goal is"],
  ["Current project","current project|main project","my (?:current|main) project is|i am working on"],
  ["Preferred work hours","preferred work hours|working hours","my (?:preferred work|working) hours are"],
  ["Time zone","time zone|timezone","my time ?zone is"],
  ["Name","name","my name is"],
  ["Home city","home city|current city|city","i (?:now )?live in|my (?:current |home )?city is"],
  ["Preferred city","preferred city|preferred work location","my preferred (?:city|work location) is"],
  ["Target company","target company|dream company","my (?:target|dream) company is"],
  ["Employer","employer|current company","i work at|my (?:employer|current company) is"],
  ["Target role","target role|career goal|preferred role","my (?:target role|career goal|preferred role) is|i want to become"],
  ["Current role","current role|current job","my current (?:role|job) is"],
  ["Minimum stipend","minimum stipend|minimum internship stipend|stipend expectation","my (?:minimum (?:internship )?stipend(?: expectation)?|stipend expectation) is"],
  ["University","university|college","my (?:university|college) is|i study at"],
  ["Course","course|degree","my (?:course|degree) is|i am pursuing"],
  ["Favourite car","favou?rite car","my favou?rite car is"],
  ["Favourite food","favou?rite food","my favou?rite food is"],
].map(([name,aliases,prefix])=>({name,alias:new RegExp("^(?:"+aliases+")$","i"),match:new RegExp("^(?:"+prefix+") +(?:now +)?(.+)$","i")}));
const unsafe=s=>/\b(?:password|passphrase|secret|otp|pin|token|api key|account number|maybe|might|if|possibly)\b|gsk_|[?]/i.test(s);
export const key=s=>s.normalize("NFKC").toLowerCase().trim().replace(/[.!。]+$/,"").replace(/\s+/g," ");
const lookup=s=>fields.find(f=>f.alias.test(s));
function extract(line){
  if(!line||line.length>260||unsafe(line))return;
  for(const f of fields){
    const match=line.match(f.match);
    if(match){
      const value=match[1].replace(/[.!]+$/,"").trim();
      if(!value||/^(?:not|no longer|unknown)\b|\s(?:and my|but|and i)\s/i.test(value))return;
      return {name:f.name,value,line};
    }
  }
}
export function facts(notes){
  const rows=[];
  for(const m of notes){
    if(m.kind!=="Note"||unsafe(m.text.replace(/\?/g,"")))continue;
    for(const chunk of m.text.split(/\n|(?<=[.!?])\s+/)){
      const fact=extract(chunk.trim());
      if(fact)rows.push({...fact,m});
    }
  }
  return rows.sort((a,b)=>b.m.time-a.m.time);
}
export function groups(notes){
  const result=new Map();
  for(const row of facts(notes)){
    if(!result.has(row.name))result.set(row.name,[]);
    result.get(row.name).push(row);
  }
  return [...result].map(([name,rows])=>({name,rows,conflict:new Set(rows.map(r=>key(r.value))).size>1}));
}
export function duplicates(notes){
  const map=new Map();
  for(const m of notes.filter(m=>m.kind==="Note"&&!unsafe(m.text))){
    const k=key(m.text);
    if(!map.has(k))map.set(k,[]);
    map.get(k).push(m);
  }
  return [...map.values()].filter(g=>g.length>1);
}
export function factChange(text,notes){
  const incoming=extract(text);
  if(!incoming || /[.!]\s|\n/.test(text))return;
  const rows=facts(notes).filter(x=>x.name===incoming.name);
  if(rows.some(x=>key(x.value)===key(incoming.value)))return;
  if(!rows.length)return;
  const {m,line,name}=rows[0];
  const updated=m.text.split(/(\n|(?<=[.!?])\s+)/).map(s=>s.trim()===line?s.replace(line,()=>text.replace(/[.!]*$/, ".")):s).join("");
  return {name,m,old:line,updated,options:rows};
}
function validPrior(history,notes){
  const last=history.at(-1);
  if(!last||last.fileOnly||!last.ids?.length||!last.savedAt)return;
  const rows=last.ids.map(id=>notes.find(n=>n.id===id));
  if(rows.some(n=>!n||n.time>last.savedAt))return;
  return last;
}
export function propose(q,history,notes){
  if(q.length>250||unsafe(q)||/[\n]|[.!]\s/.test(q))return "";
  const plain=q.replace(/^(?:actually|correction)[,:]?\s+/i,"").replace(/[.!]+$/,"");
  const command=plain.match(/^(?:please )?(?:change|update|set) my (.+?) to (.+)$/i);
  const direct=plain.match(/^my (.+?) (?:is now|has changed to|is) (.+)$/i);
  const follow=plain.match(/^(?:change|update|set) (?:it|that) to (.+)$/i);
  let label,value;
  if(command||direct){
    const [,alias,v]=command||direct;
    label=lookup(alias)?.name;value=v;
  }else if(follow){
    const prev=validPrior(history,notes);
    if(prev?.ids.length!==1)return "";
    label=prev.field;value=follow[1];
  }
  if(label && fields.some(f=>f.name===label)){
    const change="My "+label.toLowerCase()+" is "+value+".";
    return extract(change)?change:"";
  }
  return "";
}
export function recall(q,notes,history=[]){
  const plain=q.trim().replace(/[?.!]+$/,"").toLowerCase();
  const prior=validPrior(history,notes);
  const ask=plain.match(/^(?:what(?:'s|’s| is)|which is|show|tell me|what about|and) my (.+)$/);
  let label=ask?lookup(ask[1])?.name:undefined;
  if(/^where do i live$/.test(plain))label="Home city";
  if(/^where do i work$/.test(plain))label="Employer";
  if(/^which company am i targeting$/.test(plain))label="Target company";
  if(/^where do i study$/.test(plain))label="University";
  const event=plain.match(/^(?:when(?: is|’s|'s)|what time is|what date is) my (?:next )?(interview|meeting|exam|presentation)$/);
  const aboutEvent=/^(?:when is it|what time is it|when is that|what time does it start|when does it start|what day is it on|how long until (?:it|then))$/.test(plain);
  if(event || (aboutEvent && prior?.eventId)){
    const now=new Date();
    const items=notes.filter(t=>t.kind==="Task"&&!t.done&&t.due&&t.clock&&!unsafe(t.text))
      .filter(t=>event ? t.text.toLowerCase().split(/[^a-z]+/).includes(event[1])&&!/\b(?:prepare|prep|review|revise|practice)\b/i.test(t.text) : t.id===prior.eventId)
      .map(t=>occurrence(t,localDay(now)))
      .map(t=>({t,date:new Date(t.due+"T"+t.clock)}))
      .filter(x=>x.date>=now).sort((a,b)=>a.date-b.date);
    if(items.length){
      const {t,date}=items[0];
      const time=date.toLocaleString("en-IN",{weekday:"short",day:"numeric",month:"short",hour:"numeric",minute:"2-digit"});
      const minutes=Math.ceil((date-now)/60000);
      const distance=[Math.floor(minutes/1440)+"d",Math.floor(minutes%1440/60)+"h",minutes%60+"m"].filter(s=>!s.startsWith("0")).join(" ");
      return {answer:t.text+" · "+time+(distance?" (in "+distance+")":"")+" [1]",matches:[{m:t,line:t.text}],eventId:t.id};
    }
  }
  const follow=/^(?:what (?:was|is) it(?: before)?|what was it previously|what did i say before|where did you get that|show (?:the )?source|when did i (?:save|tell you) (?:that|this|it)|tell me more about (?:it|that))$/.test(plain);
  if(follow){
    label=prior?.field;
    if(!label)return {answer:"Which saved detail do you mean? Try “What is my target company?”",matches:[]};
  }
  if(!label)return;
  const rows=facts(notes).filter(r=>r.name===label);
  const values=[...new Map(rows.map(r=>[key(r.value),r])).values()];
  if(!rows.length)return {answer:"I couldn’t find this detail in a recognised note. Try saving “My "+label.toLowerCase()+" is …” or search your notes.",matches:[]};
  if(values.length>1)return {answer:"Your saved notes disagree. Which value is current? Open a source to review it.\n\n"+values.slice(0,5).map((r,i)=>"["+ (i+1)+"] "+r.value).join("\n"),matches:values.slice(0,5)};
  const row=rows[0], matches=[row];
  let answer="Your "+label.toLowerCase()+" is "+row.value+". [1]";
  if(follow && /before|previously|was it/.test(plain)){
    const old=(row.m.versions||[]).flatMap(v=>facts([{...v,kind:"Note"}])).find(x=>x.name===label&&key(x.value)!==key(row.value));
    answer=old?"Previously, you saved “"+old.value+"”. The current value is “"+row.value+"”. [1]":"I don’t see a different previous value in this note’s saved versions. [1]";
  }else if(follow && !/what is it/.test(plain)){
    answer="Your saved note says “"+row.line+"” [1]\nLast edited "+new Date(row.m.time).toLocaleString("en-IN")+".";
  }
  return {answer,matches,field:label};
}
export function reference(history,notes){
  const turn=validPrior(history,notes);
  if(!turn||turn.ids.length!==1)return "";
  const m=notes.find(n=>n.id===turn.ids[0]);
  if(unsafe(m.text)||!["Note","Task"].includes(m.kind))return "";
  if(turn.field)return facts([m]).find(f=>f.name===turn.field)?.line||"";
  return m.text.length<=180?m.text:"";
}
export function prepare(notes,now=new Date()){
  const candidates=notes.filter(t=>t.kind==="Task"&&!t.done&&t.due&&t.clock&&!unsafe(t.text))
    .map(t=>occurrence(t,localDay(now))).map(t=>({t,at:new Date(t.due+"T"+t.clock)}))
    .sort((a,b)=>a.at-b.at);
  for(const {t,at} of candidates){
    if(at-now<90*60000||at-now>72*3600000||/\b(?:prepare|prep|review|revise|practice)\b/i.test(t.text))continue;
    const kind=t.text.match(/\b(interview|exam|presentation|meeting)\b/i)?.[1].toLowerCase();
    if(!kind)continue;
    const title="Prepare for "+t.text.replace(/^(?:about |attend |join )/i,"").slice(0,110);
    if(notes.some(m=>m.kind==="Task"&&key(m.text)===key(title)&&m.due<=t.due&&m.due>=localDay(now)))continue;
    const d=new Date(+at-(at-now>26*3600000?24:1)*3600000);
    return {source:t,task:{kind:"Task",text:title,due:localDay(d),clock:localClock(d),lead:0,notify:true,repeat:"once"}};
  }
}
