// Period-level observations are multi-select, not measured allocations of waste.
export function summarizeFactors(logs){
 const counts=new Map();let assessed=0,unknown=0,none=0,legacy=0;
 for(const log of logs){
  if(!Array.isArray(log.period_factors)){legacy++;continue;}
  if(log.period_factors.some(f=>f.name.toLowerCase()==="unknown")){unknown++;continue;}
  assessed++;
  if(!log.period_factors.length)none++;
  const seen=new Set();
  for(const f of log.period_factors){
   if(seen.has(f.id))continue;seen.add(f.id);
   const item=counts.get(f.id)||{id:f.id,name:f.name,value:0};item.value++;counts.set(f.id,item);
  }
 }
 return {assessed,unknown,none,legacy,total:logs.length,factors:[...counts.values()].sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name))};
}
export function factorText(factors){return !Array.isArray(factors)?"Not collected (legacy record)":factors.length?factors.map(f=>f.name).join("; "):"No contributing factors reported";}
