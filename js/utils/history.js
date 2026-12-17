import {localBusinessDate} from "./recording.js";
export function isLateEntry(log){try{return Boolean(log.submitted_at&&log.timezone_snapshot&&localBusinessDate(log.timezone_snapshot,new Date(log.submitted_at))>log.business_date);}catch{return false;}}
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

// Reconstruct assessed current quantities from the immutable original checklist and current positive waste lines.
export function currentChecklist(log){
 if(!Array.isArray(log.original_product_checklist))return null;
 const positive=new Map((log.waste_entries||[]).map(e=>[e.product_id,e]));
 return log.original_product_checklist.map(p=>({...p,...(positive.get(p.product_id)||{quantity:0,id:null,reason_id:null,reason_name_snapshot:null})}));
}
