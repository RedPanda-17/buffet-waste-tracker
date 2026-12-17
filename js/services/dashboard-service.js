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

import {weekOf,weeklyLocationStatus} from "../utils/weekly-status.js";
export async function loadWeeklyStatus(client,locations,now=new Date(),signal,{historicalDate=null}={}){
 const grouped=new Map();
 for(const location of locations){
  const localToday=localBusinessDate(location.timezone,now),reference=historicalDate&&historicalDate<localToday?historicalDate:localToday;
  if(!grouped.has(reference))grouped.set(reference,[]);
  grouped.get(reference).push(location);
 }
 const result=[];
 for(const [reference,group] of grouped){
  const {from,to}=weekOf(reference);
  // 40 * 7 * 3=840 logs, below the API's normal 1000-row cap.
  for(let i=0;i<group.length;i+=40){
   const batch=group.slice(i,i+40),ids=batch.map(l=>l.id);
   const [exceptions,weekly,logs]=await Promise.all([
    read(client.from("schedule_exceptions").select("location_id,business_date,buffet_mode,lunch_at,midday_at,dinner_at").in("location_id",ids).gte("business_date",from).lte("business_date",to).eq("active",true),signal),
    read(client.from("weekly_schedules").select("location_id,iso_weekday,buffet_mode,lunch_at,midday_at,dinner_at").in("location_id",ids),signal),
    read(client.from("waste_logs").select("id,location_id,business_date,period,zero_waste,submitted_at,checkpoint_at_snapshot").in("location_id",ids).gte("business_date",from).lte("business_date",to),signal)
   ]);
   for(const l of batch)result.push(weeklyLocationStatus(l,reference,weekly.filter(x=>x.location_id===l.id),exceptions.filter(x=>x.location_id===l.id),logs.filter(x=>x.location_id===l.id),now,Boolean(historicalDate)));
  }
 }
 const order=new Map(locations.map((l,i)=>[l.id,i]));return result.sort((a,b)=>order.get(a.location.id)-order.get(b.location.id));
}
