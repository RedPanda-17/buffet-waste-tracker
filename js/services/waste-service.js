import { isoWeekday } from "../utils/recording.js";
async function result(query) {
  const {data,error}=await query;
  if(error)throw new Error(error.message);
  return data;
}
async function activeRows(client,table) {
  const rows=[];
  for(let start=0;;start+=500){
    const data=await result(client.from(table).select("*").eq("active",true).order("id").range(start,start+499));
    rows.push(...data);if(data.length<500)return rows;
  }
}
export async function loadRecordingCatalog(client) {
  const [locations,categories,products,reasons]=await Promise.all(["locations","product_categories","products","waste_reasons"].map(t=>activeRows(client,t)));
  const categoryMap=new Map(categories.map(c=>[c.id,c]));
  return {
    locations:locations.sort((a,b)=>a.name.localeCompare(b.name)),
    products:products.filter(p=>categoryMap.has(p.category_id)).map(p=>({...p,category:categoryMap.get(p.category_id).name,categoryOrder:categoryMap.get(p.category_id).sort_order})).sort((a,b)=>a.categoryOrder-b.categoryOrder||a.category.localeCompare(b.category)||a.sort_order-b.sort_order||a.name.localeCompare(b.name)),
    reasons:reasons.sort((a,b)=>a.sort_order-b.sort_order||a.name.localeCompare(b.name))
  };
}
export async function loadRecordingPeriods(client,locationId,date) {
  const [override,weekly,logs]=await Promise.all([
    result(client.from("schedule_exceptions").select("buffet_mode,lunch_at,midday_at,dinner_at").eq("location_id",locationId).eq("business_date",date).eq("active",true).maybeSingle()),
    result(client.from("weekly_schedules").select("buffet_mode,lunch_at,midday_at,dinner_at").eq("location_id",locationId).eq("iso_weekday",isoWeekday(date)).maybeSingle()),
    result(client.from("waste_logs").select("id,period,zero_waste,submitted_at,checkpoint_at_snapshot").eq("location_id",locationId).eq("business_date",date))
  ]);
  return {schedule:override||weekly,logs,override:Boolean(override)};
}
export async function submitWasteLog(client,payload) {
  return result(client.rpc("submit_waste_log_v3",payload));
}
