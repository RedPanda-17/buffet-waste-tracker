import {indexRates,lineCost} from "./cost-analysis.js";
// Calendar buckets respect the filter bounds. Missing logs or prices are gaps, never zero.
function shiftDate(date,days){const d=new Date(date+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
export function bucketKey(date,group){
 if(group==="monthly")return date.slice(0,7)+"-01";
 if(group==="weekly"){const d=new Date(date+"T12:00:00Z");return shiftDate(date,-((d.getUTCDay()+6)%7));}
 return date;
}
function nextBucket(date,group){
 if(group==="monthly"){const d=new Date(date+"T12:00:00Z");d.setUTCMonth(d.getUTCMonth()+1);return d.toISOString().slice(0,10);}
 return shiftDate(date,group==="weekly"?7:1);
}
function quantityKey(entry){return JSON.stringify([entry.product_id,entry.unit_snapshot==="count"?"count":"weight",entry.unit_snapshot==="count"?entry.count_label_snapshot:"lb"]);}
export function trendOptions(logs,metric){
 const found=new Map();
 for(const log of logs)for(const e of log.waste_entries||[]){
  if(metric==="quantity"){
   const key=quantityKey(e),unit=e.unit_snapshot==="count"?e.count_label_snapshot:"lb";
   found.set(key,{value:key,label:e.product_name_snapshot+" · "+unit,unit});
  }else found.set(e.product_id,{value:e.product_id,label:e.product_name_snapshot});
 }
 return [...found.values()].sort((a,b)=>a.label.localeCompare(b.label));
}
export function buildTrend(logs,rates,filters,{metric,product,group}){
 const buckets=new Map();let key=bucketKey(filters.from,group);
 while(key<=filters.to){
  if(buckets.size>=400)return {tooMany:true,rows:[]};
  const end=shiftDate(nextBucket(key,group),-1);
  buckets.set(key,{key,from:key<filters.from?filters.from:key,to:end>filters.to?filters.to:end,partial:key<filters.from||end>filters.to,logs:0,cents:0,missing:0,quantity:0,known:0,shortages:0});
  key=nextBucket(key,group);
 }
 const ratesIndex=indexRates(rates);
 for(const log of logs){
  if(log.business_date<filters.from||log.business_date>filters.to)continue;
  const b=buckets.get(bucketKey(log.business_date,group));if(!b)continue;
  b.logs++;if(["yes","no"].includes(log.shortage_observation)){b.known++;if(log.shortage_observation==="yes")b.shortages++;}
  for(const e of log.waste_entries||[]){
   if(metric==="quantity"){
    if(product==="all_weight"&&["lb","oz"].includes(e.unit_snapshot))b.quantity+=Number(e.quantity)/(e.unit_snapshot==="oz"?16:1);
    else if(product!=="all_weight"&&quantityKey(e)===product)b.quantity+=Number(e.quantity)/(e.unit_snapshot==="oz"?16:1);
   }else if(metric!=="shortage"&&(!product||e.product_id===product)){
    const c=lineCost(e,log.business_date,ratesIndex);if(c===null)b.missing++;else b.cents+=c;
   }
  }
 }
 const rows=[...buckets.values()].map(b=>({...b,value:!b.logs?null:metric==="shortage"?b.known?b.shortages/b.known*100:null:metric==="quantity"?b.quantity:b.missing?null:metric==="average"?b.cents/100/b.logs:b.cents/100}));
 return {rows,tooMany:false};
}

export const periodSeries=[{id:"lunch",label:"Lunch"},{id:"midday",label:"Midday"},{id:"dinner",label:"Dinner"}];
export function buildTrendSeries(logs,rates,filters,options,period="all"){
 const scope=filters.period||"";
 const choices=scope?periodSeries.filter(p=>p.id===scope):period==="all"?[{id:"all",label:"All periods"}]:periodSeries.filter(p=>selectedPeriodIds(period).includes(p.id));
 return choices.map(p=>({ ...p,...buildTrend(p.id==="all"?logs:logs.filter(l=>l.period===p.id),rates,filters,options)}));
}
export function summarizeTrendSeries(series,metric){
 const rows=series.rows,logs=rows.reduce((sum,r)=>sum+r.logs,0),known=rows.reduce((sum,r)=>sum+r.known,0),shortages=rows.reduce((sum,r)=>sum+r.shortages,0),missing=rows.reduce((sum,r)=>sum+r.missing,0),cents=rows.reduce((sum,r)=>sum+r.cents,0),quantity=rows.reduce((sum,r)=>sum+r.quantity,0);
 const value=!logs?null:metric==="shortage"?known?shortages/known*100:null:metric==="quantity"?quantity:missing?null:metric==="average"?cents/100/logs:cents/100;
 return {logs,known,shortages,missing,cents,value};
}

export function automaticGrouping(from,to){const days=(new Date(to+"T12:00:00Z")-new Date(from+"T12:00:00Z"))/86400000+1;return days<=14?"daily":days<=62?"weekly":"monthly";}

export function selectedPeriodIds(mode="all"){
 const ids=periodSeries.map(p=>p.id);
 if(mode==="all"||mode==="compare")return ids;
 if(mode==="lunch_dinner")return ["lunch","dinner"];
 if(mode==="lunch_midday")return ["lunch","midday"];
 if(mode==="midday_dinner")return ["midday","dinner"];
 return ids.filter(id=>id===mode);
}
export function filterDetailLogs(logs,mode){
 const ids=selectedPeriodIds(mode);
 return logs.filter(log=>ids.includes(log.period));
}

// Convert a horizontal plot coordinate to its nearest calendar bucket.
export function nearestTrendIndex(position,left,width,count){
 if(!Number.isFinite(position)||!Number.isFinite(left)||!Number.isFinite(width)||width<=0||!Number.isInteger(count)||count<1)return -1;
 return Math.max(0,Math.min(count-1,Math.round((position-left)/width*(count-1))));
}
