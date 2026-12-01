// Calendar dates in the selected location's local business timezone.
export const datePresets=[
 ["today","Today"],["yesterday","Yesterday"],["this_week","This Week"],["last_week","Last Week"],["this_month","This Month"],["last_month","Last Month"],["last_30_days","Last 30 Days"],["custom","Custom"]
];
export function dateRangeForPreset(preset,today){
 const d=new Date(today+"T12:00:00Z");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(today)||!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==today)throw new Error("Invalid reference date.");
 const iso=x=>x.toISOString().slice(0,10);
 const shift=(date,days)=>{const x=new Date(date);x.setUTCDate(x.getUTCDate()+days);return x;};
 const monthStart=new Date(d);monthStart.setUTCDate(1);
 const weekStart=shift(d,-((d.getUTCDay()+6)%7));
 switch(preset){
  case "today":return {from:today,to:today};
  case "yesterday":{const y=iso(shift(d,-1));return {from:y,to:y};}
  case "this_week":return {from:iso(weekStart),to:today};
  case "last_week":return {from:iso(shift(weekStart,-7)),to:iso(shift(weekStart,-1))};
  case "this_month":return {from:iso(monthStart),to:today};
  case "last_month":{const previous=shift(monthStart,-1);const start=new Date(previous);start.setUTCDate(1);return {from:iso(start),to:iso(previous)};}
  case "last_30_days":return {from:iso(shift(d,-29)),to:today};
  default:return null;
 }
}
