async function result(query) {
  const {data,error}=await query;
  if(error)throw new Error(error.message);
  return data;
}
export async function loadHistoryLocations(client) {
  const rows=[];
  for(let start=0;;start+=500){
    const data=await result(client.from("locations").select("id,name,timezone,active").order("name").order("id").range(start,start+499));
    rows.push(...data);if(data.length<500)return rows;
  }
}
const analysisFields="id,location_id,location_name_snapshot,business_date,period,checkpoint_at_snapshot,traffic_observation,shortage_observation,period_notes,period_factors,zero_waste,waste_entries(product_id,product_name_snapshot,category_name_snapshot,unit_snapshot,count_label_snapshot,quantity,reason_name_snapshot)";
const priorFields=analysisFields;
export const isDemoLocation=l=>/^demo\s*-/i.test(l.name);
export const reportingLocations=(locations,access)=>locations.filter(l=>access.isAdmin||!isDemoLocation(l));
export function reportLocationIds(locations,selected){return locations.filter(l=>selected?l.id===selected:!isDemoLocation(l)).map(l=>l.id);}
export async function loadHistory(client,filters={},options={}) {
  if(Array.isArray(options.locationIds)&&!options.locationIds.length)return [];
  const rows=[];
  for(let start=0;;start+=200){
    let query=client.from("waste_logs").select(options.analysis==="prior"?priorFields:options.analysis?analysisFields:"*,waste_entries(*),correction_history(id)").order("business_date",{ascending:false}).order("submitted_at",{ascending:false}).order("id");
    if(Array.isArray(options.locationIds))query=query.in("location_id",options.locationIds);
    if(filters.location)query=query.eq("location_id",filters.location);
    if(filters.from)query=query.gte("business_date",filters.from);
    if(filters.to)query=query.lte("business_date",filters.to);
    if(filters.period)query=query.eq("period",filters.period);
    if(options.signal)query=query.abortSignal(options.signal);
    const data=await result(query.range(start,start+199));
    rows.push(...data);if(data.length<200)return rows;
  }
}
export async function loadLogDetail(client,id) {
  const log=await result(client.from("waste_logs").select("*,waste_entries(*),correction_history(*)").eq("id",id).maybeSingle());
  if(!log)throw new Error("Submission not found or not accessible.");
  log.waste_entries.sort((a,b)=>a.category_name_snapshot.localeCompare(b.category_name_snapshot)||a.product_name_snapshot.localeCompare(b.product_name_snapshot)||a.id.localeCompare(b.id));
  log.correction_history.sort((a,b)=>b.changed_at.localeCompare(a.changed_at)||b.id.localeCompare(a.id));
  return log;
}
export async function correctWasteLog(client,payload) {
  return result(client.rpc("correct_waste_log_v2",payload));
}
