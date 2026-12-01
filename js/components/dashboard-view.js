import {formatCheckpoint} from "../utils/time-display.js";
import {trafficLabels,periodLabels,formatSubmitted} from "../utils/history.js?v=3";
const number=new Intl.NumberFormat("en-US",{maximumFractionDigits:2});
const fmt=n=>number.format(n);
const pct=(n,d)=>d?Math.round(n/d*100)+"%":"—";
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=String(text);if(cls)node.className=cls;return node;}
function empty(container,text){container.replaceChildren(el("p",text,"empty"));}
function link(label,url){const a=el("a",label,"button");a.href=url;return a;}
function table(container,headers,rows){
 container.replaceChildren();
 if(!rows.length){empty(container,"No recorded data for these filters.");return;}
 const wrap=el("div",undefined,"table-wrap"),t=el("table"),head=t.createTHead().insertRow();
 for(const h of headers){const th=el("th",h);th.scope="col";head.append(th);}
 const body=t.createTBody();
 for(const r of rows){const tr=body.insertRow();for(const value of r)tr.insertCell().textContent=String(value??"—");}
 wrap.append(t);container.append(wrap);
}
function bars(container,rows,unit=""){
 container.replaceChildren();
 if(!rows.length){empty(container,"No recorded data for these filters.");return;}
 const max=Math.max(1,...rows.map(r=>r.value));
 for(const r of rows){const row=el("div",undefined,"bar-row");const progress=el("progress");progress.max=max;progress.value=r.value;progress.setAttribute("aria-label",r.name);row.append(el("span",r.name),progress,el("strong",fmt(r.value)+(unit?" "+unit:"")));container.append(row);}
}
export function renderToday(summary,container,groups){
 summary.replaceChildren();container.replaceChildren();
 if(!groups.length){empty(container,"No active locations in this selection.");return;}
 const totals=groups.reduce((a,g)=>({scheduled:a.scheduled+g.scheduled,submitted:a.submitted+g.submitted,due:a.due+g.due,dueSubmitted:a.dueSubmitted+g.dueSubmitted,unconfigured:a.unconfigured+Number(g.unconfigured)}),{scheduled:0,submitted:0,due:0,dueSubmitted:0,unconfigured:0});
 for(const [label,value] of [["Scheduled today",totals.scheduled],["Submitted / scheduled",totals.submitted+" / "+totals.scheduled],["Due periods completed",totals.due?totals.dueSubmitted+" / "+totals.due+" ("+pct(totals.dueSubmitted,totals.due)+")":"None due yet"],["Locations without schedule",totals.unconfigured]]){const box=el("div",undefined,"today-stat");box.append(el("span",label,"muted"),el("strong",value));summary.append(box);}
 for(const g of groups){
  const section=el("div",undefined,"today-location");
  section.append(el("h3",g.location.name+" · "+g.date),el("p",g.location.timezone+(g.override?" · Date-specific schedule":""),"muted"));
  if(g.unconfigured)section.append(el("p","No schedule configured. Not treated as closed or missing waste.","notice"));
  else if(g.closed)section.append(el("p","Closed today.","muted"));
  for(const p of g.rows){
   const row=el("div",undefined,"today-row "+(p.log?"saved":p.due?"due":""));
   const detail=el("div");detail.append(el("strong",periodLabels[p.period]+" · "+(p.log?(p.log.zero_waste?"Submitted — zero waste":"Submitted"):p.due?"Checkpoint passed — not submitted":"Upcoming")),el("div",(p.log?formatSubmitted(p.log.submitted_at,g.location.timezone):"Checkpoint "+formatCheckpoint(p.time)+" local")+(!p.scheduled?" · Previously scheduled":""),"muted"));
   row.append(detail,p.log?link("View log","./history.html?log="+encodeURIComponent(p.log.id)):link("Record","./record.html?location="+encodeURIComponent(g.location.id)+"&date="+encodeURIComponent(g.date)));
   section.append(row);
  }
  container.append(section);
 }
}
export function renderCountTrend(container,summary,key){
 const product=summary.countProducts.find(p=>p.key===key);
 if(!product){empty(container,"No count-based waste recorded in this selection.");return;}
 bars(container,summary.days.map(d=>({name:d.date+" · "+d.logs+" log"+(d.logs===1?"":"s"),value:d.counts.get(key)||0})),product.unit);
}
export function renderAnalysis($,s,logs,filters,locationName){
 $("dash-scope").textContent=(locationName||"All accessible locations")+" · "+filters.from+" to "+filters.to+" · "+(periodLabels[filters.period]||"All periods");
 $("metric-weight").textContent=s.logs?fmt(s.weightLb)+" lb":"—";
 $("metric-logs").textContent=fmt(s.logs);$("metric-zero-note").textContent=s.zero+" zero-waste submission"+(s.zero===1?"":"s");
 $("metric-shortage").textContent=pct(s.shortages.yes,s.shortages.yes+s.shortages.no);$("metric-shortage-note").textContent=s.shortages.yes+" yes / "+(s.shortages.yes+s.shortages.no)+" known responses · "+s.shortages.unknown+" unknown";
 $("metric-count-products").textContent=fmt(s.countProducts.length);
 bars($("weight-trend"),s.days.map(d=>({name:d.date+" · "+d.logs+" log"+(d.logs===1?"":"s"),value:d.weightLb})),"lb");
 bars($("weight-products"),s.weightProducts.map(p=>({name:p.name+" · "+p.category,value:p.quantity})),"lb");
 table($("count-products"),["Product","Category","Quantity","Count unit"],s.countProducts.map(p=>[p.name,p.category,fmt(p.quantity),p.unit]));
 const select=$("trend-product");const previous=select.value;select.replaceChildren();
 for(const p of s.countProducts)select.add(new Option(p.name+" · "+p.unit,p.key));
 select.disabled=!s.countProducts.length;if(s.countProducts.some(p=>p.key===previous))select.value=previous;
 renderCountTrend($("count-trend"),s,select.value);
 table($("period-comparison"),["Period","Submitted","Zero waste","Recorded lb","Avg lb / log","Shortage rate"],s.periods.map(p=>[periodLabels[p.period],p.logs,p.zero,p.logs?fmt(p.weightLb):"—",p.averageLb===null?"—":fmt(p.averageLb),pct(p.shortages,p.knownShortages)]));
 bars($("traffic-breakdown"),s.logs?Object.entries(s.traffic).map(([key,value])=>({name:trafficLabels[key],value})):[]);
 bars($("reason-breakdown"),s.reasons);
 const recent=$("recent-observations");recent.replaceChildren();
 if(!logs.length)empty(recent,"No observations in this date range.");
 for(const log of logs.slice(0,5)){
  const item=el("div",undefined,"dash-observation");
  item.append(el("h3",log.location_name_snapshot+" · "+periodLabels[log.period]+" · "+log.business_date),el("div",trafficLabels[log.traffic_observation]+" · Shortages: "+log.shortage_observation+" · "+(log.zero_waste?"Zero waste":log.waste_entries.length+" item lines"),"muted"),el("p",log.period_notes),link("View submission","./history.html?log="+encodeURIComponent(log.id)));
  recent.append(item);
 }
 $("analysis-content").hidden=false;
}
