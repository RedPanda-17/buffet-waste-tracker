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

// Suggest the latest reached checkpoint, not the oldest unfinished period.
// Never suggest an upcoming checkpoint or silently fall back to a missed earlier one.
export function suggestRecordingPeriod(periods,businessDate,timezone,now=new Date()){
 const today=localBusinessDate(timezone,now);
 const pending=periods.filter(p=>!p.submitted);
 if(!pending.length||!businessDate||businessDate>today)return "";
 if(businessDate<today)return pending.length===1?pending[0].period:"";
 const localTime=new Intl.DateTimeFormat("en-GB",{timeZone:timezone,hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).format(now);
 const reached=periods.filter(p=>p.time&&(p.time.length===5?p.time+":00":p.time.slice(0,8))<=localTime).sort((a,b)=>b.time.localeCompare(a.time))[0];
 return reached&&!reached.submitted?reached.period:"";
}

// Blank quantities can only become zero after an explicit review at submission.
// Browsers may expose invalid typed number text as an empty value: never treat badInput as zero.
export function reviewedChecklistQuantity(raw,unit,badInput=false,allowBlank=false){
 if(badInput)throw new Error("Enter a valid quantity.");
 const blank=raw==="";
 if(blank&&allowBlank)return {quantity:checklistQuantity("0",unit),blank:true};
 return {quantity:checklistQuantity(raw,unit),blank:false};
}

// Traffic has its own survey question. Keep older factors available in history/corrections.
const redundantRecordingFactors=new Set(["slower than expected traffic","unexpected increase in traffic","unknown"]);
export function recordingFactors(reasons){return reasons.filter(r=>!redundantRecordingFactors.has(r.name.trim().toLowerCase()));}
export function validSurveyChoices(traffic,shortage){return ["slower","as_expected","busier"].includes(traffic)&&["yes","no"].includes(shortage);}
