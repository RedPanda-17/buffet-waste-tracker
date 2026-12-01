// Pure aggregations; input is RLS-scoped, current corrected waste logs.
export function summarizeWaste(logs){
 const byProduct=new Map(), byDay=new Map(), reasons=new Map(), traffic={slower:0,as_expected:0,busier:0,unknown:0}, shortages={yes:0,no:0,unknown:0};
 const periods=Object.fromEntries(["lunch","midday","dinner"].map(p=>[p,{period:p,logs:0,zero:0,weightOz:0,shortages:0,knownShortages:0}]));
 let weightOz=0,zero=0;
 for(const log of logs){
  const period=periods[log.period];
  const day=byDay.get(log.business_date)||{date:log.business_date,logs:0,weightOz:0,counts:new Map()};
  day.logs++;byDay.set(log.business_date,day);
  if(log.zero_waste)zero++;
  if(Object.hasOwn(traffic,log.traffic_observation))traffic[log.traffic_observation]++;
  if(Object.hasOwn(shortages,log.shortage_observation))shortages[log.shortage_observation]++;
  if(period){period.logs++;if(log.zero_waste)period.zero++;if(log.shortage_observation==="yes")period.shortages++;if(["yes","no"].includes(log.shortage_observation))period.knownShortages++;}
  for(const e of log.waste_entries||[]){
   const q=Number(e.quantity);
   if(!Number.isFinite(q)||q<=0)continue;
   const weight=["lb","oz"].includes(e.unit_snapshot);
   if(!weight&&e.unit_snapshot!=="count")continue;
   const unit=weight?"lb":e.count_label_snapshot||"count";
   const key=JSON.stringify([e.product_id,weight?"weight":"count",unit]);
   const value=weight?(e.unit_snapshot==="lb"?q*16:q):q;
   const product=byProduct.get(key)||{key,id:e.product_id,name:e.product_name_snapshot,category:e.category_name_snapshot,unit,weight,quantity:0};
   product.quantity+=value;byProduct.set(key,product);
   if(weight){weightOz+=value;day.weightOz+=value;if(period)period.weightOz+=value;}
   else day.counts.set(key,(day.counts.get(key)||0)+value);
   const reason=e.reason_name_snapshot||"Not specified";reasons.set(reason,(reasons.get(reason)||0)+1);
  }
 }
 const products=[...byProduct.values()];
 return {logs:logs.length,zero,weightLb:weightOz/16,traffic,shortages,
 weightProducts:products.filter(p=>p.weight).map(p=>({...p,quantity:p.quantity/16})).sort((a,b)=>b.quantity-a.quantity),
 countProducts:products.filter(p=>!p.weight).sort((a,b)=>a.name.localeCompare(b.name)||a.unit.localeCompare(b.unit)),
 days:[...byDay.values()].sort((a,b)=>a.date.localeCompare(b.date)).map(d=>({...d,weightLb:d.weightOz/16})),
 periods:Object.values(periods).map(p=>({...p,weightLb:p.weightOz/16,averageLb:p.logs?p.weightOz/16/p.logs:null})),
 reasons:[...reasons].map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name))};
}
export function todayStatus(schedule,logs,localTime){
 const scheduled=(!schedule||schedule.buffet_mode==="closed")?[]:["lunch","midday","dinner"].filter(p=>schedule[p+"_at"]&&(p!=="midday"||schedule.buffet_mode==="all_day")).map(p=>({period:p,time:schedule[p+"_at"]}));
 const rows=scheduled.map(p=>{const log=logs.find(l=>l.period===p.period);const due=p.time.slice(0,5)<=localTime;return {...p,log,due,scheduled:true,status:log?"submitted":due?"due":"upcoming"};});
 for(const log of logs)if(!rows.some(p=>p.period===log.period))rows.push({period:log.period,time:log.checkpoint_at_snapshot,log,due:false,scheduled:false,status:"submitted"});
 return {rows,scheduled:scheduled.length,submitted:rows.filter(p=>p.scheduled&&p.log).length,due:rows.filter(p=>p.scheduled&&p.due).length,dueSubmitted:rows.filter(p=>p.scheduled&&p.due&&p.log).length,unconfigured:!schedule,closed:schedule?.buffet_mode==="closed"};
}
export function localClock(timezone,now=new Date()){
 return new Intl.DateTimeFormat("en-GB",{timeZone:timezone,hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(now);
}

export function summarizeToday(groups){
 return groups.reduce((total,g)=>({scheduled:total.scheduled+g.scheduled,submitted:total.submitted+g.submitted,overdue:total.overdue+g.rows.filter(p=>p.scheduled&&p.due&&!p.log).length}),{scheduled:0,submitted:0,overdue:0});
}
