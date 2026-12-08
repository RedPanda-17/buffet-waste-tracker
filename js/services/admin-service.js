const keys = {
  locations:["id"],weekly_report_settings:["location_id"],product_categories:["id"],products:["id"],product_costs:["id"],waste_reasons:["id"],
  weekly_schedules:["location_id","iso_weekday"],schedule_exceptions:["location_id","business_date"],
  location_memberships:["location_id","user_id"]
};
export async function listConfiguration(client,table) {
  if (!keys[table]) throw new Error("Unknown settings table.");
  const rows=[];
  for(let start=0;;start+=500) {
    let query=client.from(table).select("*");
    for(const key of keys[table]) query=query.order(key);
    const {data,error}=await query.range(start,start+499);
    if(error) throw new Error(error.message);
    rows.push(...data);
    if(data.length<500) return rows;
  }
}
export async function loadConfiguration(client) {
  const result=await Promise.all(Object.keys(keys).map(async table=>[table,await listConfiguration(client,table)]));
  return Object.fromEntries(result);
}
export async function saveConfiguration(client,table,values,original) {
  if(!keys[table]) throw new Error("Unknown settings table.");
  let query;
  if(table==="product_costs"&&original)throw new Error("Cost history is append-only.");
  if(original) {
    const changes=Object.fromEntries(Object.entries(values).filter(([k])=>!keys[table].includes(k)));
    query=client.from(table).update(changes);
    for(const key of keys[table]) query=query.eq(key,original[key]);
  } else {
    query=client.from(table).insert(values);
  }
  const {data,error}=await query.select().single();
  if(error || !data) throw new Error(error?.message || "No record was saved. Check your administrator access.");
  return data;
}

export async function sendWeeklyReportTest(client,locationId) {
  const {data,error}=await client.functions.invoke("weekly-waste-summary",{body:{location_id:locationId},headers:{"x-waste-report-mode":"admin-test"}});
  if(error){
    let code;try{code=(await error.context.json()).error;}catch{}
    if(code==="test_rate_limited")throw new Error("test_rate_limited");
    if(code==="forbidden")throw new Error("forbidden");
    throw new Error("send_failed");
  }
  if(!data?.test||data.results?.length!==1||data.results[0].status!=="accepted")throw new Error("send_failed");
}
