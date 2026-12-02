import {formatDate} from "../utils/date-display.js";
import {periodLabels} from "../utils/history.js";
const money=c=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(c/100);
const percent=(n,d)=>d?Math.round(n/d*100)+"%":"—";
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n;}
function table(container,headers,rows){
 container.replaceChildren();if(!rows.length){container.append(node("p","No recorded data for these filters.","empty"));return;}
 const wrap=node("div",undefined,"table-wrap"),t=node("table"),head=t.createTHead().insertRow();
 for(const h of headers){const th=node("th",h);th.scope="col";head.append(th);}
 const body=t.createTBody();for(const row of rows){const tr=body.insertRow();for(const val of row)tr.insertCell().textContent=String(val);}
 wrap.append(t);container.append(wrap);
}
function bars(container,rows){
 container.replaceChildren();if(!rows.length){container.append(node("p","No recorded data for these filters.","empty"));return;}
 const max=Math.max(1,...rows.map(x=>x.cents));
 for(const x of rows){const row=node("div",undefined,"bar-row"),p=node("progress");p.max=max;p.value=x.cents;p.setAttribute("aria-label",x.name);row.append(node("span",x.name),p,node("strong",money(x.cents)+(x.missing?"*":"")));container.append(row);}
}
export function renderCostOverview($,s,prior,range){
 const complete=s.missing===0,hasData=s.logs>0,priced=s.lines>s.missing||s.lines===0;
 $("metric-cost").textContent=hasData&&priced?money(s.cents)+(complete?"":"*"):"—";
 let comparison="No prior comparison",direction="",context=s.logs+" submitted periods";
 if(prior&&prior.logs&&complete&&!prior.missing&&hasData){
  const delta=s.cents-prior.cents;
  direction=delta>0?"up":delta<0?"down":"";
  const arrow=delta>0?"↑ ":delta<0?"↓ ":"";
  comparison=delta===0?"No change":arrow+(prior.cents>0?(Math.abs(delta)/prior.cents*100).toFixed(1)+"%":money(Math.abs(delta)));
  comparison+=" vs prior period";
  context=(delta>0?"+":delta<0?"−":"")+money(Math.abs(delta))+" · "+s.logs+" vs "+prior.logs+" logs";
  $("metric-cost-note").title="Compared with "+formatDate(range.from)+"–"+formatDate(range.to);
 }else if(prior?.missing||s.missing){comparison="Cost coverage incomplete";$("metric-cost-note").removeAttribute("title");}
 else $("metric-cost-note").removeAttribute("title");
 $("metric-cost-note").textContent=comparison;
 $("metric-cost-note").dataset.direction=direction;
 $("metric-cost-context").textContent=context;
 $("metric-avg-cost").textContent=hasData&&complete?money(s.cents/s.logs):"—";
 $("metric-avg-note").textContent=s.logs+" submitted periods";
 $("metric-avg-context").textContent=complete?"Includes zero-waste submissions":"Missing cost rates";
 const top=s.products.find(p=>p.cents>0);
 $("metric-top-product").textContent=top?.name||"—";
 $("metric-top-note").textContent=top?money(top.cents)+" wasted":"No priced waste";
 $("metric-top-context").textContent=top?percent(top.cents,s.cents)+" of recorded waste cost":"";
 const first=s.products.filter(p=>p.cents>0).slice(0,2),sum=first.reduce((a,p)=>a+p.cents,0);
 $("cost-insight-text").textContent=first.length?first.map(p=>p.name).join(" and ")+(first.length===1?" accounts":" account")+" for "+(sum/s.cents*100).toFixed(1)+"% of recorded waste cost ("+money(sum)+"). Review quantities, production timing and contributing factors; high unit cost alone does not indicate poor performance.":hasData?"No positive priced waste in these submissions.":"No submissions in this date range.";
 $("cost-coverage").textContent=(s.missing?"Some estimated costs are unavailable. * Partial total; contact the administrator to review pricing. ":"")+ "Estimated cost · submitted records only. Compare recording coverage and guest traffic before judging improvement.";
}
export function renderDetailedCost($,s,periodIds){
 bars($("cost-product-bars"),s.products.filter(p=>p.cents>0).slice(0,5));
 let cumulative=0;
 table($("cost-products"),["Product","Estimated waste","Share of recorded cost","Cumulative share"],s.products.map(p=>{cumulative+=p.cents;return [p.name,money(p.cents)+(p.missing?"*":""),percent(p.cents,s.cents),percent(cumulative,s.cents)];}));
 table($("cost-periods"),["Period","Total","Avg / log","Logs"],periodIds.map(key=>{const p=s.periods.find(x=>x.name===key);return [periodLabels[key],p?money(p.cents)+(p.missing?"*":""):"—",p&&!p.missing?money(p.cents/p.logs):"—",p?.logs||0];}));

}
