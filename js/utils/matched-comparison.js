import {localBusinessDate} from "./recording.js";
import {localClock} from "./dashboard.js";
import {shiftDay} from "./weekly-status.js";
import {previousRange} from "./cost-analysis.js";
const iso=d=>d.toISOString().slice(0,10);
const days=(a,b)=>Math.round((new Date(b+"T12:00:00Z")-new Date(a+"T12:00:00Z"))/86400000);
const monthStart=date=>date.slice(0,7)+"-01";
export function comparisonPlan(preset,f){
 let range=previousRange(f.from,f.to),elapsed=false,label="Previous equivalent-length range";
 if(["today","yesterday","this_week","last_week"].includes(preset)){
  range={from:shiftDay(f.from,-7),to:shiftDay(f.to,-7)};
  elapsed=preset==="today"||preset==="this_week";
  label=preset==="last_week"?"Previous full week":"Same weekdays last week";
 }else if(["this_month","last_month"].includes(preset)){
  const end=shiftDay(monthStart(f.from),-1),start=monthStart(end);
  if(preset==="last_month"){range={from:start,to:end};label="Previous full calendar month";}
  else{
   const target=shiftDay(start,days(f.from,f.to));
   // If previous month has fewer dates, show actual current values, but do not present an unequal delta.
   range={from:start,to:target>end?end:target};
   return {range,elapsed:true,label:"Same elapsed dates last month",unmatched:target>end};
  }
 }else if(preset==="last_30_days")elapsed=true;
 return {range,elapsed,label,unmatched:false};
}
export function matchedLogs(current,prior,filters,plan,locations,weekGroups,now=new Date()){
 if(!plan.elapsed)return {current,prior,cutoff:false};
 const byId=new Map(locations.map(l=>[l.id,l])),groups=new Map((weekGroups||[]).map(g=>[g.location.id,g]));
 const included=(log,isPrior)=>{
  const location=byId.get(log.location_id);if(!location)return false;
  const today=localBusinessDate(location.timezone,now),clock=localClock(location.timezone,now);
  const date=isPrior?shiftDay(filters.from,days(plan.range.from,log.business_date)):log.business_date;
  if(date<today)return true;
  if(date>today)return false;
  const row=groups.get(location.id)?.days.find(d=>d.date===date);
  // An explicitly closed current day cannot have eligible prior checkpoints.
  if(row?.closed)return false;
  if(row&&!row.unconfigured){
   const slot=row.rows.find(p=>p.period===log.period&&p.scheduled);
   if(!slot||!slot.due)return false;
   // Match the completed buffet slot, not its historical clock time.
   if(isPrior)return true;
  }
  // Without a known current schedule, only use logs with a reached historical checkpoint.
  return Boolean(log.checkpoint_at_snapshot&&log.checkpoint_at_snapshot.slice(0,5)<=clock);
 };
 return {current:current.filter(l=>included(l,false)),prior:plan.unmatched?null:prior?.filter(l=>included(l,true))??null,cutoff:true};
}
