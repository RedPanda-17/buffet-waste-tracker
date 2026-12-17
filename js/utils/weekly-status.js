import {isoWeekday,localBusinessDate} from "./recording.js";
import {todayStatus,localClock} from "./dashboard.js";
export function shiftDay(date,days){const d=new Date(date+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
export function weekOf(date){const from=shiftDay(date,1-isoWeekday(date));return {from,to:shiftDay(from,6)};}
export function weeklyLocationStatus(location,reference,weekly,exceptions,logs,now=new Date(),historical=false){
 const {from,to}=weekOf(reference),localToday=localBusinessDate(location.timezone,now),clock=localClock(location.timezone,now);
 const days=Array.from({length:7},(_,i)=>{
  const date=shiftDay(from,i);
  const override=exceptions.find(x=>x.business_date===date),schedule=override||weekly.find(x=>x.iso_weekday===isoWeekday(date));
  const through=historical?reference:localToday;
  // A future checkpoint is never missing. Historical preview is end-of-day only.
  const localTime=date>through?"00:00":date<through||historical?"23:59":clock;
  const result=todayStatus(schedule,logs.filter(l=>l.business_date===date),localTime);
  if(date>through){for(const r of result.rows){r.due=false;r.status=r.log?"submitted":"upcoming";}result.due=0;result.dueSubmitted=0;}
  return {...result,date,override:Boolean(override),future:date>through};
 });
 return {location,from,to,reference:historical?reference:localToday,historical,days};
}
export function summarizeWeek(groups){
 const total={due:0,submitted:0,missing:0,upcoming:0,unknownDays:0,unexpected:0};
 for(const g of groups)for(const d of g.days){
  if(d.unconfigured&&!d.future)total.unknownDays++;
  total.unexpected+=d.rows.filter(p=>!p.scheduled&&p.log).length;
  for(const p of d.rows.filter(p=>p.scheduled)){
   if(p.due){total.due++;if(p.log)total.submitted++;else total.missing++;}
   else if(!p.log)total.upcoming++;
  }
 }
 return total;
}
