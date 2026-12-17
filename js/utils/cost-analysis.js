// Costs are matched by historical product/unit and effective business date. Integer cents are rounded per item.
function costKey(product,unit,label){return JSON.stringify([product,unit,label??null]);}
export function indexRates(rates){
 const map=new Map();for(const r of rates){const k=costKey(r.product_id,r.unit,r.count_label);if(!map.has(k))map.set(k,[]);map.get(k).push(r);}
 for(const values of map.values())values.sort((a,b)=>b.effective_from.localeCompare(a.effective_from));return map;
}
export function lineCost(entry,date,index){
 const rate=index.get(costKey(entry.product_id,entry.unit_snapshot,entry.count_label_snapshot))?.find(r=>r.effective_from<=date);
 if(!rate)return null;
 const qty=BigInt(Math.round(Number(entry.quantity)*1000)),price=BigInt(Math.round(Number(rate.unit_cost)*10000));
 return Number((qty*price+50000n)/100000n);
}
export function summarizeCost(logs,rates){
 const index=indexRates(rates),products=new Map(),days=new Map(),periods=new Map(),reasons=new Map();
 let cents=0,missing=0,lines=0,completeLogs=0;
 const add=(map,key,name,value,unknown=0)=>{const x=map.get(key)||{name,cents:0,missing:0,logs:0};x.cents+=value;x.missing+=unknown;map.set(key,x);return x;};
 for(const log of logs){
  let logCost=0,unpriced=0;
  for(const e of log.waste_entries||[]){
   const c=lineCost(e,log.business_date,index);lines++;
   if(c===null){missing++;unpriced++;}else{cents+=c;logCost+=c;}
   add(products,e.product_id,e.product_name_snapshot,c??0,c===null?1:0).id=e.product_id;
   add(reasons,e.reason_name_snapshot||"Not specified",e.reason_name_snapshot||"Not specified",c??0,c===null?1:0);
  }
  if(!unpriced)completeLogs++;
  add(days,log.business_date,log.business_date,logCost,unpriced).logs++;
  add(periods,log.period,log.period,logCost,unpriced).logs++;
 }
 const rank=m=>[...m.values()].sort((a,b)=>b.cents-a.cents||a.name.localeCompare(b.name));
 return {cents,missing,lines,logs:logs.length,completeLogs,products:rank(products),reasons:rank(reasons),days:[...days.values()].sort((a,b)=>a.name.localeCompare(b.name)),periods:[...periods.values()]};
}
export function previousRange(from,to){
 const a=new Date(from+"T12:00:00Z"),b=new Date(to+"T12:00:00Z");
 const n=Math.round((b-a)/86400000)+1;
 const start=new Date(a);start.setUTCDate(start.getUTCDate()-n);const end=new Date(a);end.setUTCDate(end.getUTCDate()-1);
 return {from:start.toISOString().slice(0,10),to:end.toISOString().slice(0,10)};
}
