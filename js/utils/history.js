export const trafficLabels={slower:"Slower than expected",as_expected:"As expected",busier:"Busier than expected",unknown:"Unknown"};
export const shortageLabels={yes:"Yes",no:"No",unknown:"Unknown"};
export const periodLabels={lunch:"Lunch",midday:"Midday",dinner:"Dinner"};
export const unitLabel=e=>e.unit_snapshot==="count"?e.count_label_snapshot:e.unit_snapshot;
export function canCorrect(access,log) {
  return Boolean(access?.isAdmin||access?.memberships?.some(m=>m.active&&m.role==="manager"&&m.location_id===log.location_id));
}
export function formatSubmitted(timestamp,timezone){
 if(!timestamp)return "—";
 try{return new Intl.DateTimeFormat("en-US",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit",hour:"numeric",minute:"2-digit",hour12:true}).format(new Date(timestamp));}
 catch{return "—";}
}
