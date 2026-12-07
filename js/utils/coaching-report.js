import {indexRates,lineCost,summarizeCost} from "./cost-analysis.js";
import {summarizeFactors} from "./factors.js";
const group=()=>({logs:0,cents:0,missing:0,known:0,shortages:0});
const add=(g,l,c,missing)=>{g.logs++;g.cents+=c;g.missing+=missing;if(["yes","no"].includes(l.shortage_observation)){g.known++;if(l.shortage_observation==="yes")g.shortages++;}};
const iso=d=>new Date(d+"T12:00:00Z");
const shift=(d,n)=>{const v=iso(d);v.setUTCDate(v.getUTCDate()+n);return v.toISOString().slice(0,10);};
export function coachingData(logs,rates,filters,costAvailable=true){
 const cost=summarizeCost(logs,rates),factors=summarizeFactors(logs),complete=costAvailable&&cost.logs>0&&!cost.missing,index=indexRates(rates);
 const all=group(),periods=Object.fromEntries(["lunch","midday","dinner"].map(p=>[p,group()])),traffic=Object.fromEntries(["slower","as_expected","busier","missing"].map(p=>[p,group()]));
 const byFactor=new Map(factors.factors.map(f=>[f.id,{...f,...group()}])),none=group(),unassessed=group();
 const days=Math.round((iso(filters.to)-iso(filters.from))/86400000)+1,step=days<=7?1:days<=42?7:Math.ceil(days/6);
 const trend=[];for(let i=0;i<days;i+=step){trend.push({...group(),from:shift(filters.from,i),to:shift(filters.from,Math.min(i+step-1,days-1))});}
 for(const l of logs){
  let cents=0,missing=0;for(const e of l.waste_entries||[]){const v=lineCost(e,l.business_date,index);if(v===null)missing++;else cents+=v;}
  add(all,l,cents,missing);if(periods[l.period])add(periods[l.period],l,cents,missing);add(traffic[Object.hasOwn(traffic,l.traffic_observation)?l.traffic_observation:"missing"],l,cents,missing);
  if(!Array.isArray(l.period_factors)||l.period_factors.some(f=>String(f.name).toLowerCase()==="unknown"))add(unassessed,l,cents,missing);
  else if(!l.period_factors.length)add(none,l,cents,missing);
  else for(const id of new Set(l.period_factors.map(f=>f.id)))if(byFactor.has(id))add(byFactor.get(id),l,cents,missing);
  const i=Math.floor((iso(l.business_date)-iso(filters.from))/86400000/step);if(trend[i])add(trend[i],l,cents,missing);
 }
 return {cost,complete,all,periods,traffic,factors,byFactor:[...byFactor.values()],none,unassessed,trend};
}
export function comparableCost(current,prior){return Boolean(current.complete&&prior?.logs&&!prior.missing);}
