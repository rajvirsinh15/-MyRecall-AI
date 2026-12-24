const pad = n => String(n).padStart(2,"0");
export const localDay = d => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join("-");
export const localClock = d => pad(d.getHours())+":"+pad(d.getMinutes());

// Only consume explicit reminder commands. Leave uncertain dates for review.
export function draft(q, now = new Date()) {
  const command = q.match(/^(?:please\s+)?(?:remind me|set (?:a )?reminder)\b[:, ]*([\s\S]*)$/i);
  if (!command) return null;
  const raw = command[1].trim().replace(/^for +(?=today|tomorrow|\d)/i,"");
  const clean = s => s.trim().replace(/^for +to +/i,"").replace(/^(?:to|for)\s+/i,"").trim();
  const base = {kind:"Task", notify:true, lead:0, text:clean(raw), due:"", clock:""};
  if (/\b(every|daily|weekly|repeat|weekdays?|january|february|march|april|may|june|july|august|september|october|november|december)\b/i.test(raw)) return base;
  const relative = raw.match(/\bin (\d{1,4}) (minutes?|mins?|hours?|hrs?)\b/i);
  let d = new Date(now), rest;
  if (relative) {
    if (!+relative[1]) return base;
    d = new Date(Math.ceil((+now + Number(relative[1])*(/^h/i.test(relative[2])?60:1)*60000)/60000)*60000);
    rest = raw.replace(relative[0]," ");
  } else {
    const day = raw.match(/\b(today|tomorrow)\b/i);
    const time = raw.match(/\b(?:at\s+)?(?:(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(am|pm)|([01]?\d|2[0-3]):([0-5]\d)(?!\s*(?:am|pm)))\b/i);
    if (!time) return base;
    const h = time[3] ? Number(time[1])%12 + (/pm/i.test(time[3])?12:0) : Number(time[4]);
    const min = Number(time[2] || time[5] || 0);
    if (day && /^tomorrow$/i.test(day[0])) d.setDate(d.getDate()+1);
    d.setHours(h,min,0,0);
    if (!day && d<=now) d.setDate(d.getDate()+1);
    if (d<=now || d.getHours()!==h || d.getMinutes()!==min) return base;
    rest = raw.replace(time[0]," ");
    if(day) rest = rest.replace(day[0]," ");
  }
  if (/\b(today|tomorrow|next|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|am|pm|in \d+ (min|hour)\w*)\b|\d[:/-]\d|\d\s*(am|pm)\b/i.test(rest)) return base;
  return {...base,text:clean(rest.replace(/^[ ,]+|[ ,]+$/g,"").replace(/ +/g," ")),due:localDay(d),clock:localClock(d)};
}
export function details(t, now=Date.now()) {
  const due = Date.parse(t.due+"T"+t.clock);
  const mins = Math.ceil((due-now)/60000);
  const status = mins>0 ? "Due in "+mins+" min" : mins===0 ? "Due now" : "Overdue";
  const title = t.text.replace(/\s+/g," ").trim();
  return {title, body:status+" · "+t.due+" at "+t.clock};
}
