export const periodLabels={lunch:"Lunch",midday:"Midday",dinner:"Dinner"};
export function localBusinessDate(timezone,now=new Date()) {
  const parts=new Intl.DateTimeFormat("en-US",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
  const get=type=>parts.find(p=>p.type===type).value;
  return get("year")+"-"+get("month")+"-"+get("day");
}
export function isoWeekday(date) {
  const day=new Date(date+"T12:00:00Z").getUTCDay();
  return day===0?7:day;
}
export function scheduledPeriods(schedule,logs=[]) {
  if(!schedule||schedule.buffet_mode==="closed")return [];
  return Object.keys(periodLabels).filter(p=>schedule[p+"_at"]&&(p!=="midday"||schedule.buffet_mode==="all_day")).map(p=>({period:p,time:schedule[p+"_at"],submitted:logs.some(l=>l.period===p)}));
}
export function quantityValue(raw,unit) {
  if(!/^\d+(?:\.\d{1,3})?$/.test(String(raw)))throw new Error("Use a positive quantity with up to three decimal places.");
  const n=Number(raw);
  if(n<=0||n>999999||(unit==="count"&&!Number.isInteger(n)))throw new Error("Enter a positive quantity; counts must be whole numbers.");
  if(!["lb","oz","count"].includes(unit))throw new Error("Invalid measurement unit.");
  return n;
}

// Checklist accepts an explicitly entered zero; legacy positive-entry editor stays unchanged.
export function checklistQuantity(raw,unit){
 if(!["lb","oz","count"].includes(unit))throw new Error("Invalid measurement unit.");
 if(!/^\d+(?:\.\d{1,3})?$/.test(String(raw)))throw new Error("Enter zero or a positive quantity with up to three decimal places.");
 const n=Number(raw);if(n>999999||(unit==="count"&&!Number.isInteger(n)))throw new Error("Use whole numbers for counts and weights with up to three decimal places.");
 return n;
}
