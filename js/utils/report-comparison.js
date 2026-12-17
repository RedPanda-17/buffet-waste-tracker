// Observational comparisons only. A recorded zero is distinct from missing data.
export const money=c=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(c/100);
export const pct=(n,d)=>d?(n/d*100).toFixed(1)+"%":"N/A";
export const rate=g=>g?.known?g.shortages/g.known*100:null;
export const valid=(g,ok)=>Boolean(ok&&g?.logs&&!g.missing);
export const costValue=(g,ok,average=false)=>valid(g,ok)?g.cents/(average?g.logs:1):null;
export const change=(now,prior,format=money)=>now==null||prior==null?{text:"No prior comparison",tone:"neutral"}:{text:(now>prior?"+":now<prior?"-":"")+format(Math.abs(now-prior))+" vs prior",tone:now>prior?"up":now<prior?"down":"neutral"};
export const pp=n=>n.toFixed(1)+" pp";
export const primaryNames=["Pizza","Chicken","Chicken Tenders"];
const key=s=>String(s).trim().toLowerCase();
export function productComparison(current,prior,limit=Infinity){
 const map=new Map();
 for(const [r,side] of [[current,"current"],[prior,"prior"]])for(const p of r?.cost.products||[]){
  const normalized=key(p.name),primary=primaryNames.find(n=>key(n)===normalized);
  const id=primary?key(primary):p.id||normalized;
  const x=map.get(id)||{name:primary||p.name,primary:!!primary,current:0,prior:0};
  x[side]+=p.cents;map.set(id,x);
 }
 for(const name of primaryNames)if(!map.has(key(name)))map.set(key(name),{name,primary:true,current:0,prior:0});
 const format=x=>{const a=current.complete?x.current:null,b=prior?.complete?x.prior:null;return {...x,total:a==null?"N/A":money(a),share:a==null?"N/A":pct(a,current.cost.cents),previous:b==null?"N/A":money(b),delta:change(a,b)};};
 const primary=primaryNames.map(n=>format(map.get(key(n))));
 const others=[...map.values()].filter(p=>!p.primary).sort((a,b)=>b.current-a.current||b.prior-a.prior||a.name.localeCompare(b.name));
 const shown=others.slice(0,limit),rest=others.slice(limit);
 if(rest.length)shown.push({name:"Remaining other products",current:rest.reduce((a,v)=>a+v.current,0),prior:rest.reduce((a,v)=>a+v.prior,0)});
 return {primary,others:shown.map(format)};
}
export function factorComparison(current,prior,limit=Infinity){
 const map=new Map();
 for(const [r,side] of [[current,"current"],[prior,"prior"]])for(const f of r?.factors.factors||[]){const x=map.get(f.id)||{name:f.name,current:0,prior:0};x[side]=f.value;map.set(f.id,x);}
 const rows=[...map.values()].sort((a,b)=>b.current-a.current||b.prior-a.prior||a.name.localeCompare(b.name)).slice(0,limit);
 rows.push({name:"No factors reported",current:current.none.logs,prior:prior?.none.logs||0});
 return rows.map(x=>{const a=current.factors.assessed?x.current/current.factors.assessed*100:null,b=prior?.factors.assessed?x.prior/prior.factors.assessed*100:null;return {...x,count:current.factors.assessed?String(x.current):"N/A",priorCount:prior?.factors.assessed?String(x.prior):"N/A",share:a==null?"N/A":a.toFixed(1)+"%",previous:b==null?"N/A":b.toFixed(1)+"%",delta:change(a,b,pp).text};});
}
export function performanceComparison(r,p){
 const total=costValue(r.all,r.complete),avg=costValue(r.all,r.complete,true),priorTotal=costValue(p?.all,p?.complete),priorAvg=costValue(p?.all,p?.complete,true);
 const highest=r.complete?Object.entries(r.periods).filter(([,g])=>g.logs&&g.cents>0).sort((a,b)=>b[1].cents-a[1].cents)[0]:null;
 return {total,avg,priorTotal,priorAvg,highest,wasteDelta:change(total,priorTotal),avgDelta:change(avg,priorAvg),shortDelta:change(rate(r.all),rate(p?.all),pp)};
}
