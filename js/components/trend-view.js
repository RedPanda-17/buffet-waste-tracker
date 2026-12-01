import {buildTrend,trendOptions} from "../utils/trend-analysis.js";
import {formatDate} from "../utils/date-display.js";
const metricLabels={total:"Total waste cost",average:"Waste per buffet period",quantity:"Recorded quantity",shortage:"Shortage rate"};
const money=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"});
const number=new Intl.NumberFormat("en-US",{maximumFractionDigits:2});
const ns="http://www.w3.org/2000/svg";
function svg(tag,attrs={},text){const n=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))n.setAttribute(key,String(value));if(text!==undefined)n.textContent=text;return n;}
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n;}
function rangeLabel(row){return row.from===row.to?formatDate(row.from):formatDate(row.from)+" – "+formatDate(row.to);}
function tickLabel(row,group){return group==="monthly"?new Intl.DateTimeFormat("en-US",{month:"short",year:"2-digit",timeZone:"UTC"}).format(new Date(row.key+"T12:00:00Z")):formatDate(row.from).slice(0,5);}
function formatter(metric,unit){return v=>v===null?"—":metric==="shortage"?number.format(v)+"%":metric==="quantity"?number.format(v)+" "+unit:money.format(v);}
function chart(container,rows,format,group,metric,detail){
 container.replaceChildren();detail.textContent="";
 if(!rows.some(r=>r.value!==null)){container.append(node("p","No plottable data for this selection.","empty"));return;}
 const w=760,h=286,left=90,right=25,top=20,bottom=46,ph=h-top-bottom,pw=w-left-right;
 const maxValue=Math.max(...rows.map(r=>r.value??0));
 const rough=maxValue/4||1,power=10**Math.floor(Math.log10(rough)),step=([1,2,2.5,5,10].find(x=>x*power>=rough)||10)*power;
 const max=metric==="shortage"?100:Math.ceil(Math.max(maxValue,step)/step)*step;
 const x=i=>rows.length===1?left+pw/2:left+i*pw/(rows.length-1),y=v=>top+ph*(1-v/max);
 const plot=svg("svg",{viewBox:"0 0 "+w+" "+h,role:"img","aria-label":metricLabels[metric]+" line chart. Use arrow keys or select a point for details."});
 const ticks=metric==="shortage"?4:Math.round(max/step);
 for(let i=0;i<=ticks;i++){const v=max*i/ticks,yy=y(v);plot.append(svg("line",{x1:left,y1:yy,x2:w-right,y2:yy,class:"trend-gridline"}),svg("text",{x:left-9,y:yy+4,"text-anchor":"end",class:"trend-axis"},format(v)));}
 const tickIndices=new Set([0,rows.length-1]);for(let i=1;i<5;i++)tickIndices.add(Math.round(i*(rows.length-1)/5));
 for(const i of [...tickIndices].sort((a,b)=>a-b))plot.append(svg("text",{x:x(i),y:h-15,"text-anchor":"middle",class:"trend-axis"},tickLabel(rows[i],group)));
 let path="",previous=false;
 rows.forEach((r,i)=>{if(r.value===null){previous=false;return;}path+=(previous?" L ":" M ")+x(i)+" "+y(r.value);previous=true;});
 plot.append(svg("path",{d:path,class:"trend-line"}));
 const dots=[];
 let selected=rows.findLastIndex(r=>r.value!==null);
 const describe=i=>{const r=rows[i];detail.textContent=rangeLabel(r)+" · "+format(r.value)+" · "+r.logs+" submitted period"+(r.logs===1?"":"s")+(metric==="shortage"?" · "+r.known+" known responses":"")+(r.missing?" · "+r.missing+" unpriced lines":"")+(r.partial?" · partial calendar bucket":"");};
 function choose(i){if(i<0||i>=rows.length)return;selected=i;for(const [j,d] of dots)d.classList.toggle("selected",i===j);describe(i);}
 rows.forEach((r,i)=>{if(r.value===null)return;const dot=svg("circle",{cx:x(i),cy:y(r.value),r:rows.length>60?2.5:4,class:"trend-point"});dot.append(svg("title",{},rangeLabel(r)+": "+format(r.value)));dot.addEventListener("pointerenter",()=>choose(i));dot.addEventListener("click",()=>choose(i));dots.push([i,dot]);plot.append(dot);});
 container.tabIndex=0;container.setAttribute("aria-label","Trend chart; left and right arrows select data points");
 container.onkeydown=e=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;e.preventDefault();const next=e.key==="Home"?0:e.key==="End"?rows.length-1:selected+(e.key==="ArrowLeft"?-1:1);choose(Math.max(0,Math.min(rows.length-1,next)));};
 container.append(plot);choose(selected);
}
export function mountTrend($){
 const metric=$("trend-metric"),product=$("trend-product"),group=$("trend-group"),plot=$("trend-chart"),tableWrap=$("trend-table"),detail=$("trend-point-detail");
 let logs=[],rates=[],filters=null,previousMetric=metric.value,initialized=false;
 function setProducts(){
  const old=product.value;
  product.replaceChildren();
  if(metric.value==="quantity")product.add(new Option("All weighed products · lb","all_weight"));
  else product.add(new Option("All products",""));
  if(metric.value!=="shortage")for(const p of trendOptions(logs,metric.value))product.add(new Option(p.label,p.value));
  product.disabled=metric.value==="shortage";
  if(previousMetric===metric.value&&[...product.options].some(o=>o.value===old))product.value=old;
  previousMetric=metric.value;
 }
 function render(){
  if(!filters)return;
  const selected=metric.value,unit=selected==="quantity"?(product.value==="all_weight"?"lb":trendOptions(logs,"quantity").find(o=>o.value===product.value)?.unit||""):"";
  const format=formatter(selected,unit);
  const result=buildTrend(logs,rates,filters,{metric:selected,product:product.value,group:group.value});
  const {rows}=result;plot.replaceChildren();plot.removeAttribute("tabindex");plot.onkeydown=null;tableWrap.replaceChildren();detail.textContent="";
  const latest=rows.findLast(r=>r.value!==null);
  $("trend-latest").textContent=latest?format(latest.value):"—";
  $("trend-latest-caption").textContent=latest?"Latest available: "+rangeLabel(latest):"No comparable observations";
  $("trend-change").textContent="";
  if(latest){const i=rows.indexOf(latest),prior=rows[i-1];if(prior&&prior.value!==null&&!prior.partial&&!latest.partial){
    const delta=latest.value-prior.value;
    $("trend-change").textContent=selected==="shortage"?(delta>=0?"+":"")+number.format(delta)+" percentage points vs previous bucket":prior.value!==0?(delta>=0?"+":"")+number.format(delta/prior.value*100)+"% vs previous bucket":"Previous bucket was zero";
  }}
  if(result.tooMany){plot.append(node("p","Choose weekly or monthly grouping, or a shorter date range.","notice"));$("trend-note").textContent="Up to 400 calendar buckets can be displayed at once.";return;}
  chart(plot,rows,format,group.value,selected,detail);
  $("trend-note").textContent=selected==="shortage"?"Shortage rate is for all submitted buffet periods with known responses, not a specific product.":selected==="quantity"?"Quantities are kept compatible: weights in pounds, counts by product and count label.":selected==="average"?"Average per submitted period, including zero waste and periods with no waste for the selected product.":"Estimated recorded waste cost at effective unit rates.";
  $("trend-note").textContent+=" Gaps mean no submissions"+(selected==="shortage"?" or known responses":selected==="quantity"?"":" or incomplete pricing")+". Partial weeks/months are marked in the table.";
  if(!rows.length)return;
  const t=node("table"),head=t.createTHead().insertRow();
  for(const label of ["Date range",metricLabels[selected],"Submitted"+(selected==="shortage"?" / known":""),"Status"]){const th=node("th",label);th.scope="col";head.append(th);}
  const body=t.createTBody();
  for(const r of rows){const tr=body.insertRow();const status=!r.logs?"No submissions":selected==="shortage"&&!r.known?"No known responses":r.missing?r.missing+" unpriced lines":r.partial?"Partial bucket":"Recorded";
    for(const value of [rangeLabel(r),format(r.value),selected==="shortage"?r.logs+" / "+r.known:r.logs,status])tr.insertCell().textContent=String(value);
  }
  tableWrap.append(t);
 }
 metric.addEventListener("change",()=>{setProducts();render();});product.addEventListener("change",render);group.addEventListener("change",render);
 return {update(nextLogs,nextRates,nextFilters){logs=nextLogs;rates=nextRates;filters=nextFilters;if(!initialized){const days=(new Date(filters.to)-new Date(filters.from))/86400000+1;group.value=days<=14?"daily":days<=62?"weekly":"monthly";initialized=true;}setProducts();render();}};
}
