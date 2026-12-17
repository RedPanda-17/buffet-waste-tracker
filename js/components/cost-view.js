import {performanceComparison,productComparison,factorComparison,costValue,change,rate,pp} from "../utils/report-comparison.js";
import {t as translateLabel} from "../i18n/locale.js?v=35";
import {formatDate} from "../utils/date-display.js";
import {periodLabels} from "../utils/history.js";
const money=c=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(c/100);
const percent=(n,d)=>d?Math.round(n/d*100)+"%":"—";
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n;}
function table(container,headers,rows){
 container.replaceChildren();if(!rows.length){container.append(node("p",translateLabel("No recorded data for these filters."),"empty"));return;}
 const wrap=node("div",undefined,"table-wrap"),t=node("table"),head=t.createTHead().insertRow();
 for(const h of headers){const th=node("th",translateLabel(h));th.scope="col";head.append(th);}
 const body=t.createTBody();for(const row of rows){const tr=body.insertRow();for(const val of row){const td=tr.insertCell();if(val instanceof Node)td.append(val);else td.textContent=String(val);}}
 wrap.append(t);container.append(wrap);
}
function bars(container,rows){
 container.replaceChildren();if(!rows.length){container.append(node("p",translateLabel("No recorded data for these filters."),"empty"));return;}
 const max=Math.max(1,...rows.map(x=>x.cents));
 for(const x of rows){const row=node("div",undefined,"bar-row"),p=node("progress");p.max=max;p.value=x.cents;p.setAttribute("aria-label",x.name);row.append(node("span",translateLabel(x.name)),p,node("strong",money(x.cents)+(x.missing?"*":"")));container.append(row);}
}
const show=v=>v==null?"—":money(v);
const deltaNode=d=>{const n=node("span",translateLabel(d.text),"comparison-delta");n.dataset.direction=d.tone;return n;};
function metric($,id,d){const n=$(id);n.textContent=translateLabel(d.text);n.dataset.direction=d.tone;}
export function renderCostOverview($,r,prior,range){
 const s=r.cost,c=performanceComparison(r,prior);
 $("metric-cost").textContent=show(c.total);
 metric($,"metric-cost-note",c.wasteDelta);
 $("metric-cost-context").textContent=s.logs+" recorded"+(prior?" / "+prior.all.logs+" prior":"")+" periods";
 $("metric-cost-note").title="Compared with "+formatDate(range.from)+"–"+formatDate(range.to);
 $("metric-avg-cost").textContent=show(c.avg);
 metric($,"metric-avg-note",c.avgDelta);
 $("metric-avg-context").textContent=c.priorAvg==null?"Includes recorded zero waste":"Prior: "+money(c.priorAvg);
 const top=c.highest;
 $("metric-top-product").textContent=top?translateLabel(periodLabels[top[0]]):"—";
 $("metric-top-note").textContent=top?money(top[1].cents)+" · "+percent(top[1].cents,s.cents):"No priced waste";
 $("metric-top-context").textContent=top?money(top[1].cents/top[1].logs)+" avg / period":"";
 $("metric-shortage").textContent=rate(r.all)==null?"—":rate(r.all).toFixed(1)+"%";
 metric($,"metric-shortage-note",c.shortDelta);
 $("metric-shortage-context").textContent=r.all.shortages+" / "+r.all.known+" known responses";
 $("cost-coverage").textContent=(s.missing?"Incomplete pricing: "+s.missing+" item lines. ":"")+"Recorded periods only. Lower waste alongside more shortages or different submission counts does not establish improved performance.";
}
export function renderDetailedCost($,r,periodIds,prior){
 const {primary,others}=productComparison(r,prior);
 const topBox=$("cost-product-bars");topBox.replaceChildren();for(const [title,items] of [["Primary products",primary],["Other products",others.slice(0,5)]]){const section=node("div");section.append(node("h4",translateLabel(title)));const body=node("div");bars(body,r.complete?items.filter(p=>p.current>0).map(p=>({name:p.name,cents:p.current,missing:0})):[]);section.append(body);topBox.append(section);}
 const productRow=p=>[translateLabel(p.name),p.total,p.share,p.previous,deltaNode(p.delta)];
 const container=$("cost-products");
 container.replaceChildren();
 for(const [title,items] of [["Primary products: Pizza, Chicken & Chicken Tenders",primary],["Other products",others]]){
  const area=node("div");area.append(node("h4",translateLabel(title)));const body=node("div");table(body,["Product","Recorded waste","Share","Prior","Change"],items.map(productRow));area.append(body);container.append(area);
 }
 table($("cost-periods"),["Period","Total","Avg / period","Prior avg","Change","Current / prior logs"],periodIds.map(key=>{const g=r.periods[key],p=prior?.periods[key],a=costValue(g,r.complete,true),b=costValue(p,prior?.complete,true);return [translateLabel(periodLabels[key]),show(costValue(g,r.complete)),show(a),show(b),deltaNode(change(a,b)),g.logs+" / "+(p?.logs??"—")];}));
 const factorBox=$("factor-breakdown");
 if(factorBox){factorBox.replaceChildren();table(factorBox,["Factor","Current / prior periods","Current / prior prevalence","Change"],factorComparison(r,prior).map(f=>[translateLabel(f.name),f.count+" / "+f.priorCount,f.share+" / "+f.previous,f.delta]));}
}
