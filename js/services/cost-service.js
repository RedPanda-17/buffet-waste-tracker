export async function loadCostRates(client){
 const rows=[];
 for(let start=0;;start+=500){
  const {data,error}=await client.from("product_costs").select("product_id,effective_from,unit,count_label,unit_cost").order("id").range(start,start+499);
  if(error)throw new Error(error.message);rows.push(...data);if(data.length<500)return rows;
 }
}
