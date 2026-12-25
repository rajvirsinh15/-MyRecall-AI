import {parseMessage} from "./assistant.js";

// Drafts always go to the review form before anything can be saved or shared.
export function eventDraft(input,now=new Date(),partial=null){
  const add=/^(?:please )?(?:add|schedule|create)\s+(?:(?:an? )?(?:event|task|meeting)\s+(?:for|called|named)\s+)?(.+?)\s+(?:to|in|on)\s+(?:my\s+)?(?:google\s+)?calendar[.!]?$/i;
  const statement=/^(?:(today|tomorrow)[, ]+)?(?:i have|i've got|i have got) (?:an? |my )?((?:interview|appointment|meeting|exam|call|class|flight|presentation)\b[^?]*)$/i;
  const command=input.match(add),fact=input.match(statement);
  if(!partial && !command && !fact)return null;
  let raw=partial ? partial.raw+" "+input : command?command[1]:[fact[2],fact[1]].filter(Boolean).join(" ");
  raw=raw.replace(/[.!]+$/,"").trim();
  const interview=/^interview\b/i.test(raw);
  if(interview && partial?.needCompany){
    raw=raw.replace(/\b(?:with|at)\s+(?=[A-Za-z])/i," ").replace(/\s+/g," ");
  }
  const parsed=parseMessage("Remind me "+raw,now);
  const stripped=parsed.text.replace(/\b(today|tomorrow|at|on|with|for|interview)\b/gi,"").replace(/[\d\s,.:]+/g,"").replace(/^(am|pm)$/i,"");
  const needCompany=interview && !stripped;
  let question=parsed.question;
  if(needCompany)question=parsed.due?"Which company or role is the interview for?":"Which company is the interview with, and what time should I use? Include the day if needed.";
  if(interview && !needCompany)parsed.text=parsed.text.replace(/^interview[, ]+(?!(with|at|for)\b)/i,"Interview with ");
  return {...parsed,raw,event:true,needCompany,question};
}

export function calendarIntent(q,now=new Date()){
  const match=q.trim().match(/^(?:(?:open|show|view)(?: me)? )?(?:my )?(calendar|this week|next week|this month|tomorrow(?:’s|'s)? (?:tasks|plan|schedule)|આવતીકાલનાં કામ|कल के काम)[?!.]*$/i);
  if(!match)return null;
  const day=new Date(now);
  if(/week/i.test(q)){
    if(/next/i.test(q))day.setDate(day.getDate()+7);
    return ["week",day];
  }
  if(/month|calendar/i.test(q))return ["month",day];
  day.setDate(day.getDate()+1);
  return ["day",day];
}
