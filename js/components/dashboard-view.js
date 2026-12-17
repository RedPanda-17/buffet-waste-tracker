import {t as translateLabel,language} from "../i18n/locale.js?v=29";
import {formatDate} from "../utils/date-display.js";
import {summarizeToday} from "../utils/dashboard.js?v=4";
import {formatCheckpoint} from "../utils/time-display.js";
import {trafficLabels,periodLabels,formatSubmitted} from "../utils/history.js?v=5";
import {summarizeFactors} from "../utils/factors.js";
const number=new Intl.NumberFormat("en-US",{maximumFractionDigits:2});
const fmt=n=>number.format(n);
const pct=(n,d)=>d?Math.round(n/d*100)+"%":"—";
const wording=(en,es)=>language==="es"?es:en;
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=String(text);if(cls)node.className=cls;return node;}
function empty(container,text){container.replaceChildren(el("p",text,"empty"));}
function link(label,url){const a=el("a",label,"button");a.href=url;return a;}
function table(container,headers,rows){
 container.replaceChildren();
 if(!rows.length){empty(container,translateLabel("No recorded data for these filters."));return;}
 const wrap=el("div",undefined,"table-wrap"),t=el("table"),head=t.createTHead().insertRow();
 for(const h of headers){const th=el("th",h);th.scope="col";head.append(th);}
 const body=t.createTBody();
 for(const r of rows){const tr=body.insertRow();for(const value of r)tr.insertCell().textContent=String(value??"—");}
 wrap.append(t);container.append(wrap);
}
function bars(container,rows,unit=""){
 container.replaceChildren();
 if(!rows.length){empty(container,translateLabel("No recorded data for these filters."));return;}
 const max=Math.max(1,...rows.map(r=>r.value));
 for(const r of rows){const row=el("div",undefined,"bar-row");const progress=el("progress");progress.max=max;progress.value=r.value;progress.setAttribute("aria-label",r.name);row.append(el("span",r.name),progress,el("strong",fmt(r.value)+(unit?" "+unit:"")));container.append(row);}
}
export function renderToday(summary,container,groups){
 summary.replaceChildren();container.replaceChildren();
 const warning=document.getElementById("today-warning");const missing=groups.filter(g=>g.unconfigured).length;warning.hidden=!missing;warning.textContent=missing?missing+" location"+(missing===1?" has":"s have")+" no configured schedule. Expand details to review.":"";
 if(!groups.length){empty(container,translateLabel("No active locations in this selection."));return;}
 const totals=summarizeToday(groups);
 for(const [label,value,kind] of [[translateLabel("Scheduled"),totals.scheduled,"scheduled"],[translateLabel("Submitted"),totals.submitted,"submitted"],[translateLabel("Overdue"),totals.overdue,"overdue"]]){
  const box=el("div",undefined,"today-stat "+kind+(kind==="overdue"&&value>0?" has-overdue":""));
  box.append(el("span",label,"muted"),el("strong",value));summary.append(box);
 }
 for(const g of groups){
  const section=el("div",undefined,"today-location");
  section.append(el("h3",g.location.name+" · "+formatDate(g.date)),el("p",g.location.timezone+(g.override?" · Date-specific schedule":""),"muted"));
  if(g.unconfigured)section.append(el("p",translateLabel("No schedule configured. Not treated as closed or missing waste."),"notice"));
  else if(g.closed)section.append(el("p",translateLabel("Closed today."),"muted"));
  for(const p of g.rows){
   const row=el("div",undefined,"today-row "+(p.log?"saved":p.due?"due":""));
   const detail=el("div");detail.append(el("strong",translateLabel(periodLabels[p.period])+" · "+(p.log?(p.log.zero_waste?translateLabel("Submitted — zero waste"):translateLabel("Submitted")):p.due?translateLabel("Overdue — not submitted"):translateLabel("Upcoming"))),el("div",(p.log?formatSubmitted(p.log.submitted_at,g.location.timezone):"Checkpoint "+formatCheckpoint(p.time)+translateLabel(" local"))+(!p.scheduled?" · Previously scheduled":""),"muted"));
   row.append(detail,p.log?link(translateLabel("View log"),"./history.html?log="+encodeURIComponent(p.log.id)):link(translateLabel("Record"),"./record.html?location="+encodeURIComponent(g.location.id)+"&date="+encodeURIComponent(g.date)));
   section.append(row);
  }
  container.append(section);
 }
}
export function renderOverview($,s,filters,locationName){
 $("dash-scope").textContent=(locationName||translateLabel("All operational locations (excludes demo)"))+" · "+formatDate(filters.from)+" to "+formatDate(filters.to)+" · "+translateLabel("All periods");
 $("metric-shortage").textContent=pct(s.shortages.yes,s.shortages.yes+s.shortages.no);$("metric-shortage-note").textContent=s.shortages.yes+" shortage period"+(s.shortages.yes===1?"":"s");$("metric-shortage-context").textContent=(s.shortages.yes+s.shortages.no)+translateLabel(" known responses")+(s.shortages.unknown?" · "+s.shortages.unknown+" unknown":"");
}
export function renderDetailedAnalysis($,s,logs,periodIds){
 bars($("weight-products"),s.weightProducts.map(p=>({name:p.name+" · "+p.category,value:p.quantity})),"lb");
 table($("count-products"),[translateLabel("Product"),translateLabel("Category"),translateLabel("Quantity"),translateLabel("Count unit")],s.countProducts.map(p=>[p.name,p.category,fmt(p.quantity),p.unit]));
 table($("period-comparison"),[translateLabel("Period"),translateLabel("Submitted"),translateLabel("Zero waste"),translateLabel("Recorded lb"),translateLabel("Avg lb / log"),translateLabel("Shortage rate")],s.periods.filter(p=>periodIds.includes(p.period)).map(p=>[translateLabel(periodLabels[p.period]),p.logs,p.zero,p.logs?fmt(p.weightLb):"—",p.averageLb===null?"—":fmt(p.averageLb),pct(p.shortages,p.knownShortages)]));
 const trafficMissing=s.traffic.unknown||0;
 const trafficRows=["slower","as_expected","busier"].map(key=>({name:translateLabel(trafficLabels[key]),value:s.traffic[key]||0}));
 bars($("traffic-breakdown"),s.logs>trafficMissing?trafficRows:[]);
 $("traffic-coverage").hidden=!trafficMissing;
 $("traffic-coverage").textContent=trafficMissing?trafficMissing+wording(" periods without a traffic response"," periodos sin respuesta de afluencia"):"";
 const factors=summarizeFactors(logs),notAssessed=factors.unknown+factors.legacy;
 $("factor-coverage").textContent=factors.assessed+wording(" assessed periods"," periodos evaluados")+" · "+factors.none+wording(" reported no factors"," sin factores reportados")+(notAssessed?" · "+notAssessed+wording(" not assessed"," sin evaluar"):"");
 $("factor-interpretation").textContent=wording("Percentages use assessed periods, including those reporting no factors. Totals may exceed 100% because a period can have multiple factors. Observations do not establish how much waste was caused by any factor.","Los porcentajes incluyen los periodos evaluados, incluso los que no reportaron factores. El total puede superar el 100% porque un periodo puede tener varios factores. Las observaciones no indican cuánto desperdicio causó cada factor.")+(notAssessed?wording(" Periods without an assessment are excluded."," Se excluyen los periodos sin evaluación."):"");
 const factorBox=$("factor-breakdown");factorBox.replaceChildren();
 if(!factors.factors.length)empty(factorBox,factors.assessed?translateLabel("No contributing factors reported in assessed periods."):translateLabel("No contributing factor assessments for this selection. New logs will populate this analysis."));
 else for(const f of factors.factors){const row=el("div",undefined,"bar-row"),p=el("progress");p.max=factors.assessed;p.value=f.value;p.setAttribute("aria-label",translateLabel(f.name));row.append(el("span",translateLabel(f.name)),p,el("strong",f.value+wording(" periods"," periodos")+" · "+pct(f.value,factors.assessed)));factorBox.append(row);}
 const recent=$("recent-observations");recent.replaceChildren();
 if(!logs.length)empty(recent,translateLabel("No observations in this date range."));
 for(const log of logs.slice(0,5)){
  const item=el("div",undefined,"dash-observation");
  const meta=[];
  if(["slower","as_expected","busier"].includes(log.traffic_observation))meta.push(translateLabel(trafficLabels[log.traffic_observation]));
  if(["yes","no"].includes(log.shortage_observation))meta.push(translateLabel("Shortages")+": "+translateLabel(log.shortage_observation==="yes"?"Yes":"No"));
  meta.push(log.zero_waste?translateLabel("Zero waste"):log.waste_entries.length+wording(" item lines"," productos registrados"));
  const assessment=Array.isArray(log.period_factors)&&!log.period_factors.some(f=>f.name.toLowerCase()==="unknown");
  item.append(el("h3",log.location_name_snapshot+" · "+translateLabel(periodLabels[log.period])+" · "+formatDate(log.business_date)),el("div",meta.join(" · "),"muted"));
  if(assessment)item.append(el("p",log.period_factors.length?log.period_factors.map(f=>translateLabel(f.name)).join("; "):wording("No contributing factors reported","Sin factores contribuyentes reportados"),"muted"));
  item.append(el("p",log.period_notes),link(translateLabel("View submission"),"./history.html?log="+encodeURIComponent(log.id)));
  recent.append(item);
 }
}
