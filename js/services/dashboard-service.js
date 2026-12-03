import {localBusinessDate,isoWeekday} from "../utils/recording.js";
import {localClock,todayStatus} from "../utils/dashboard.js";
async function read(query,signal){if(signal)query=query.abortSignal(signal);const {data,error}=await query;if(error)throw new Error(error.message);return data;}
export async function loadToday(client,locations,now=new Date(),signal){
 const groups=new Map();
 for(const loc of locations){const date=localBusinessDate(loc.timezone,now);if(!groups.has(date))groups.set(date,[]);groups.get(date).push(loc);}
 const result=[];
 for(const [date,group] of groups){
  for(let i=0;i<group.length;i+=100){
   const batch=group.slice(i,i+100),ids=batch.map(l=>l.id);
   const [exceptions,weekly,logs]=await Promise.all([
    read(client.from("schedule_exceptions").select("location_id,buffet_mode,lunch_at,midday_at,dinner_at").in("location_id",ids).eq("business_date",date).eq("active",true),signal),
    read(client.from("weekly_schedules").select("location_id,buffet_mode,lunch_at,midday_at,dinner_at").in("location_id",ids).eq("iso_weekday",isoWeekday(date)),signal),
    read(client.from("waste_logs").select("id,location_id,period,zero_waste,submitted_at,checkpoint_at_snapshot").in("location_id",ids).eq("business_date",date),signal)
   ]);
   const overrides=new Map(exceptions.map(x=>[x.location_id,x])),schedules=new Map(weekly.map(x=>[x.location_id,x]));
   for(const loc of batch){const override=overrides.get(loc.id);result.push({location:loc,date,override:Boolean(override),...todayStatus(override||schedules.get(loc.id),logs.filter(l=>l.location_id===loc.id),localClock(loc.timezone,now))});}
  }
 }
 const order=new Map(locations.map((l,i)=>[l.id,i]));return result.sort((a,b)=>order.get(a.location.id)-order.get(b.location.id));
}
