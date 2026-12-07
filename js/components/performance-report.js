import {t} from "../i18n/locale.js?v=30";
import {buildPerformanceReport} from "../utils/performance-report.js?v=1";
import {periodLabels,trafficLabels} from "../utils/history.js?v=5";
const money=c=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(c/100);
const percent=(n,d)=>d?(n/d*100).toFixed(1)+"%":"—";
const ratio=n=>n===null?"—":n.toFixed(2)+"%";
const el=(tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;return n;};
function sections(data,scope,inputs){
 const rows=[],add=(title,headers,values)=>rows.push({title:t(title),headers:headers.map(t),values});
 add("Report summary",["Metric","Value"],[
 [t("Submitted periods"),String(data.logs)],[t("Recorded waste cost"),data.complete?money(data.cents):t("Cost incomplete")],
 [t("Average waste per period"),data.average===null?"—":money(data.average)],
 [t("Shortage rate"),percent(data.shortages.yes,data.shortages.yes+data.shortages.no)],
 [t("Known shortage responses"),String(data.shortages.yes+data.shortages.no)+" / "+data.logs]]);
 add("Buffet period comparison",["Period","Submitted","Estimated waste cost"],["lunch","midday","dinner"].map(p=>{const x=data.periods.find(x=>x.name===p);return [t(periodLabels[p]),String(x?.logs||0),x?.logs&&data.complete?money(x.cents):"—"];}));
 add("Traffic and shortages",["Traffic","Periods"],["slower","as_expected","busier"].map(p=>[t(trafficLabels[p]),String(data.traffic[p])]));
 if(data.complete&&data.products.length)add("Top products by waste cost",["Product","Estimated waste cost"],data.products.map(p=>[p.name,money(p.cents)]));
 add("Reported factors",["Factor","Periods reporting factor"],[...data.factors.factors.map(f=>[t(f.name),String(f.value)]),[t("Not assessed"),String(data.factors.legacy+data.factors.unknown)]]);
 if(inputs&&Object.values(inputs.values).some(Boolean)){const {values:v,ratios:r}=inputs;add("Operator-entered totals and ratios",["Metric","Value"],[
 [t("Full buffet purchases"),v.b||"—"],[t("Buffet net sales ($)"),v.s?money(Number(v.s)*100):"—"],[t("Total restaurant net sales ($)"),v.t?money(Number(v.t)*100):"—"],[t("Actual food usage ($)"),v.f?money(Number(v.f)*100):"—"],
 [t("Waste per buffet purchase"),r.perBuffet===null?"—":money(r.perBuffet*100)],[t("Waste / buffet sales"),ratio(r.buffetRate)],[t("Waste / total sales"),ratio(r.totalRate)],[t("Waste / actual food usage"),ratio(r.foodRate)] ]);}
 return {title:t("Waste performance report"),scope,rows,notes:[t("Report covers all buffet periods for the applied locations and dates."),t("Reported waste only; missing submissions may understate totals."),t("Factors may overlap; reported frequency is not attributed cost.")]};
}
function printContent(root,model){root.replaceChildren(el("h1",model.title),el("p",model.scope));for(const s of model.rows){const block=el("section");block.append(el("h2",s.title));const table=el("table"),head=table.createTHead().insertRow();for(const h of s.headers){const th=el("th",h);th.scope="col";head.append(th);}const body=table.createTBody();for(const r of s.values){const tr=body.insertRow();for(const v of r)tr.append(el("td",v));}block.append(table);root.append(block);}for(const n of model.notes)root.append(el("p",n));}
function emailText(m){return [m.title,m.scope,...m.rows.flatMap(s=>["",s.title,...s.values.map(r=>r.join(" | "))]),"",...m.notes].join("\n");}
export function mountPerformanceReport($,external){
 let data=null;const root=$("print-report"),print=$("report-print"),copy=$("report-copy"),status=$("report-status");
 function clear(){data=null;print.disabled=copy.disabled=true;status.hidden=true;status.replaceChildren();root.replaceChildren();root.hidden=true;document.body.classList.remove("printing-report");}
 function setScope(scope){data=scope;print.disabled=copy.disabled=!scope.logs.length;status.hidden=true;}
 function model(){return sections(buildPerformanceReport(data.logs,data.rates,data.costAvailable),data.scope,external.snapshot());}
 print.addEventListener("click",()=>{if(!data)return;printContent(root,model());root.hidden=false;document.body.classList.add("printing-report");try{window.print();}finally{document.body.classList.remove("printing-report");root.hidden=true;}});
 copy.addEventListener("click",async()=>{if(!data)return;const value=emailText(model());status.hidden=false;try{await navigator.clipboard.writeText(value);status.textContent=t("Email summary copied.");}catch{status.replaceChildren(el("p",t("Copy failed. Select and copy the summary below.")));const area=el("textarea");area.readOnly=true;area.rows=12;area.value=value;status.append(area);area.select();}});
 clear();return {clear,setScope};
}
