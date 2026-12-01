import {loadRecordingPeriods} from "./waste-service.js";
import {localBusinessDate} from "../utils/recording.js";
import {localClock,todayStatus} from "../utils/dashboard.js";
export async function loadToday(client,locations,now=new Date()){
 const result=[];
 for(let i=0;i<locations.length;i+=5){
  const group=locations.slice(i,i+5);
  result.push(...await Promise.all(group.map(async loc=>{
   const date=localBusinessDate(loc.timezone,now);
   const data=await loadRecordingPeriods(client,loc.id,date);
   return {location:loc,date,override:data.override,...todayStatus(data.schedule,data.logs,localClock(loc.timezone,now))};
  })));
 }
 return result;
}
