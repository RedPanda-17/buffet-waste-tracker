import {t as translateLabel} from "../i18n/locale.js?v=29";
import {buildTrendSeries,summarizeTrendSeries,trendOptions,automaticGrouping,nearestTrendIndex} from "../utils/trend-analysis.js?v=14";
import {formatDate} from "../utils/date-display.js";
const metricLabels={total:translateLabel("Total waste cost"),average:translateLabel("Waste per buffet period"),quantity:translateLabel("Recorded quantity"),shortage:translateLabel("Shortage rate")};
const money=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"});
const number=new Intl.NumberFormat("en-US",{maximumFractionDigits:2});
const ns="http://www.w3.org/2000/svg";
function svg(tag,attrs={},text){const n=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))n.setAttribute(key,String(value));if(text!==undefined)n.textContent=text;return n;}
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n;}
function rangeLabel(row){return row.from===row.to?formatDate(row.from):formatDate(row.from)+" – "+formatDate(row.to);}
function tickLabel(row,group){return group==="monthly"?new Intl.DateTimeFormat("en-US",{month:"short",year:"2-digit",timeZone:"UTC"}).format(new Date(row.key+"T12:00:00Z")):formatDate(row.from).slice(0,5);}
function formatter(metric,unit){return v=>v===null?"—":metric==="shortage"?number.format(v)+"%":metric==="quantity"?number.format(v)+" "+unit:money.format(v);}
function chart(container,series,format,group,metric,detail,tooltip){
 container.replaceChildren();detail.textContent="";tooltip.hidden=true;
 const rows=series[0]?.rows||[];
 if(!series.some(s=>s.rows.some(r=>r.value!==null))){container.append(node("p",translateLabel("No plottable data for this selection."),"empty"));return;}
 const w=760,h=286,left=90,right=25,top=20,bottom=46,ph=h-top-bottom,pw=w-left-right;
 const maxValue=Math.max(...series.flatMap(s=>s.rows.map(r=>r.value??0)));
 const rough=maxValue/4||1,power=10**Math.floor(Math.log10(rough)),step=([1,2,2.5,5,10].find(x=>x*power>=rough)||10)*power;
 const max=metric==="shortage"?100:Math.ceil(Math.max(maxValue,step)/step)*step;
 const x=i=>rows.length===1?left+pw/2:left+i*pw/(rows.length-1),y=v=>top+ph*(1-v/max);
 const plot=svg("svg",{viewBox:"0 0 "+w+" "+h,role:"img","aria-label":metricLabels[metric]+translateLabel(" line chart: ")+series.map(s=>translateLabel(s.label)).join(", ")+translateLabel(". Use arrow keys to select dates.")});
 const ticks=metric==="shortage"?4:Math.round(max/step);
 for(let i=0;i<=ticks;i++){const val=max*i/ticks,yy=y(val);plot.append(svg("line",{x1:left,y1:yy,x2:w-right,y2:yy,class:"trend-gridline"}),svg("text",{x:left-9,y:yy+4,"text-anchor":"end",class:"trend-axis"},format(val)));}
 const tickIndices=new Set([0,rows.length-1]);for(let i=1;i<5;i++)tickIndices.add(Math.round(i*(rows.length-1)/5));
 for(const i of [...tickIndices].sort((a,b)=>a-b))plot.append(svg("text",{x:x(i),y:h-15,"text-anchor":"middle",class:"trend-axis"},tickLabel(rows[i],group)));
 for(const s of series){
  let path="",previous=false;
  s.rows.forEach((r,i)=>{if(r.value===null){previous=false;return;}path+=(previous?" L ":" M ")+x(i)+" "+y(r.value);previous=true;});
  if(path)plot.append(svg("path",{d:path,class:"trend-line trend-series-"+s.id}));
 }
 const dots=[];let selected=-1;
 const latest=rows.findLastIndex((r,i)=>series.some(s=>s.rows[i].value!==null));
 const guide=svg("line",{x1:x(latest),x2:x(latest),y1:top,y2:h-bottom,class:"trend-guide"});plot.append(guide);
 function choose(i){
  if(i<0||i>=rows.length||i===selected)return;selected=i;
  guide.setAttribute("x1",x(i));guide.setAttribute("x2",x(i));
  for(const [j,d] of dots)d.classList.toggle("selected",i===j);
  const date=rangeLabel(rows[i])+(rows[i].partial?translateLabel(" · partial"):"");
  detail.replaceChildren(node("strong",date));
  tooltip.replaceChildren(node("strong",date,"trend-tooltip-date"));
  for(const s of series){
   const r=s.rows[i],label=translateLabel(s.label),value=format(r.value);
   const status=r.missing?translateLabel("Cost unavailable"):!r.logs?translateLabel("No submissions"):metric==="shortage"&&!r.known?translateLabel("No known responses"):"";
   const context=r.logs+translateLabel(" submitted")+(metric==="shortage"?" · "+r.known+translateLabel(" known"):"")+(status?" · "+status:"");
   detail.append(node("span",label+": "+value+" · "+context));
   const item=node("div",undefined,"trend-tooltip-row trend-series-"+s.id);
   const name=node("span",undefined,"trend-tooltip-label");
   name.append(node("i",undefined,"trend-swatch"),node("span",label));
   item.append(name,node("strong",value,"trend-tooltip-value"),node("small",context,"trend-tooltip-context"));
   tooltip.append(item);
  }
 }
 for(const s of series)s.rows.forEach((r,i)=>{
  if(r.value===null)return;
  const dot=svg("circle",{cx:x(i),cy:y(r.value),r:rows.length>60?2.5:4,class:"trend-point trend-series-"+s.id});
  dots.push([i,dot]);plot.append(dot);
 });
 // A single hit area covers the plot; the x-coordinate selects every series for that date.
 const hit=svg("rect",{x:left,y:top,width:pw,height:ph,class:"trend-hit-area","aria-hidden":"true"});plot.append(hit);
 const shell=container.parentElement;
 const hide=()=>{tooltip.hidden=true;};
 function show(){
  if(selected<0)return;
  const bounds=plot.getBoundingClientRect(),outer=shell.getBoundingClientRect();
  if(!bounds.width||!outer.width)return;
  const anchor=bounds.left+x(selected)/w*bounds.width-outer.left;
  if(anchor<0||anchor>outer.width){hide();return;}
  tooltip.hidden=false;
  const width=tooltip.offsetWidth,margin=8,gap=12;
  const preferred=anchor+gap+width<=outer.width-margin?anchor+gap:anchor-gap-width;
  tooltip.style.left=Math.max(margin,Math.min(outer.width-width-margin,preferred))+"px";
 }
 function selectAt(e){
  const bounds=plot.getBoundingClientRect();
  if(!bounds.width)return;
  const i=nearestTrendIndex((e.clientX-bounds.left)*w/bounds.width,left,pw,rows.length);
  if(i>=0){choose(i);show();}
 }
 const hover=e=>{if(e.pointerType!=="touch")selectAt(e);};
 hit.addEventListener("pointerenter",hover);
 hit.addEventListener("pointermove",hover);
 hit.addEventListener("pointerleave",e=>{if(e.pointerType!=="touch")hide();});
 // Click handles touch taps without interfering with horizontal scrolling or page gestures.
 hit.addEventListener("click",selectAt);
 container.onscroll=hide;
 container.onblur=hide;
 container.tabIndex=0;container.setAttribute("aria-label",translateLabel("Trend chart; left and right arrows select dates"));
 container.onfocus=()=>{if(container.matches(":focus-visible"))show();};
 container.onkeydown=e=>{
  if(e.key==="Escape"){hide();return;}
  if(!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;e.preventDefault();
  const next=e.key==="Home"?0:e.key==="End"?rows.length-1:selected+(e.key==="ArrowLeft"?-1:1);
  choose(Math.max(0,Math.min(rows.length-1,next)));show();
 };
 container.append(plot);choose(latest);
}
export function mountTrend($){
 const metric=$("trend-metric"),product=$("trend-product"),groupButtons=$("trend-group-buttons"),period=$("detail-period"),plot=$("trend-chart"),tableWrap=$("trend-table"),detail=$("trend-point-detail"),tooltip=$("trend-tooltip");
 let logs=[],rates=[],filters=null,previousMetric=metric.value,preferredGroup="auto";
 function setProducts(){
  const old=product.value;
  product.replaceChildren();
  if(metric.value==="quantity")product.add(new Option("All weighed products · lb","all_weight"));
  else product.add(new Option(translateLabel("All products"),""));
  if(metric.value!=="shortage")for(const p of trendOptions(logs,metric.value))product.add(new Option(translateLabel(p.label),p.value));
  product.disabled=metric.value==="shortage";
  if((previousMetric===metric.value||["average","total"].includes(previousMetric)&&["average","total"].includes(metric.value))&&[...product.options].some(o=>o.value===old))product.value=old;
  previousMetric=metric.value;
 }
 function render(){
  if(!filters)return;
  const selected=metric.value,unit=selected==="quantity"?(product.value==="all_weight"?"lb":trendOptions(logs,"quantity").find(o=>o.value===product.value)?.unit||""):"";
  const format=formatter(selected,unit);
  const grouping=preferredGroup==="auto"?automaticGrouping(filters.from,filters.to):preferredGroup;
  for(const b of groupButtons.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.group===preferredGroup));
  $("trend-group-hint").textContent=preferredGroup==="auto"?"Using "+grouping+" grouping":"";
  const series=buildTrendSeries(logs,rates,filters,{metric:selected,product:product.value,group:grouping},period.value);
  const priceWarning=$("trend-price-warning");
  const incomplete=series.some(s=>s.rows.some(r=>r.missing));
  priceWarning.hidden=!incomplete;priceWarning.textContent=incomplete?translateLabel("Some cost estimates are unavailable. Contact the administrator to review product pricing."):"";
  const rows=series[0]?.rows||[],compare=series.length>1,tooMany=series.some(s=>s.tooMany);
  plot.replaceChildren();plot.removeAttribute("tabindex");plot.onkeydown=null;plot.onfocus=null;plot.onblur=null;plot.onscroll=null;tooltip.hidden=true;tooltip.replaceChildren();tableWrap.replaceChildren();detail.textContent="";
  const comparison=$("trend-comparison"),legend=$("trend-legend");
  comparison.replaceChildren();legend.replaceChildren();comparison.hidden=!compare;legend.hidden=!compare;comparison.classList.toggle("two-series",series.length===2);
  $("trend-highlight").hidden=compare;
  const latest=rows.findLast(r=>r.value!==null);
  $("trend-latest").textContent=latest?format(latest.value):"—";
  $("trend-latest-caption").textContent=latest?translateLabel("Latest available: ")+rangeLabel(latest):translateLabel("No comparable observations");
  $("trend-change").textContent="";
  if(!compare&&latest){const i=rows.indexOf(latest),prior=rows[i-1];if(prior&&prior.value!==null&&!prior.partial&&!latest.partial){
    const delta=latest.value-prior.value;
    $("trend-change").textContent=selected==="shortage"?(delta>=0?"+":"")+number.format(delta)+translateLabel(" percentage points vs previous bucket"):prior.value!==0?(delta>=0?"+":"")+number.format(delta/prior.value*100)+translateLabel("% vs previous bucket"):translateLabel("Previous bucket was zero");
  }}
  if(tooMany){comparison.hidden=true;legend.hidden=true;plot.append(node("p",translateLabel("Choose weekly or monthly grouping, or a shorter date range."),"notice"));$("trend-note").textContent=translateLabel("Up to 400 calendar buckets can be displayed at once.");return;}
  if(compare){
   for(const s of series){
    const total=summarizeTrendSeries(s,selected);
    const card=node("div",undefined,"trend-period-card trend-series-"+s.id);card.append(node("span",translateLabel(s.label),"trend-period-label"),node("strong",format(total.value)),node("span",total.logs+translateLabel(" submitted")+(selected==="shortage"?" · "+total.known+translateLabel(" known"):""),"muted"));
    if(total.missing)card.append(node("span",translateLabel("Cost unavailable"),"muted"));
    if(!total.logs)card.append(node("span","No records","muted"));
    comparison.append(card);
    const key=node("span",undefined,"trend-legend-item trend-series-"+s.id);key.append(node("i",undefined,"trend-swatch"),node("span",translateLabel(s.label)));legend.append(key);
   }
  }
  chart(plot,series,format,grouping,selected,detail,tooltip);
  $("trend-note").textContent=selected==="shortage"?translateLabel("Shortage rate uses known responses within each buffet period, not a specific product."):selected==="quantity"?translateLabel("Quantities are kept compatible: weights in pounds, counts by product and count label."):selected==="average"?translateLabel("Average per submitted period, including zero waste and periods with no waste for the selected product."):translateLabel("Estimated recorded waste cost at effective unit rates.");
  $("trend-note").textContent+=translateLabel(" Gaps mean no submissions")+(selected==="shortage"?translateLabel(" or known responses"):selected==="quantity"?"":translateLabel(" or incomplete pricing"))+translateLabel(". Partial weeks/months are marked in the table.")+(compare?translateLabel(" Compare averages rather than totals when periods run different numbers of times. Guest counts are needed to compare efficiency fairly."):"");
  if(!rows.length)return;
  const t=node("table"),head=t.createTHead().insertRow();
  const headers=compare?[translateLabel("Date range"),...series.map(s=>translateLabel(s.label)+" · "+metricLabels[selected])]:[translateLabel("Date range"),metricLabels[selected],translateLabel("Submitted")+(selected==="shortage"?translateLabel(" / known"):""),translateLabel("Status")];
  for(const label of headers){const th=node("th",label);th.scope="col";head.append(th);}
  const body=t.createTBody();
  for(let i=0;i<rows.length;i++){const r=rows[i],tr=body.insertRow();const status=!r.logs?translateLabel("No submissions"):selected==="shortage"&&!r.known?translateLabel("No known responses"):r.missing?translateLabel("Cost unavailable"):r.partial?translateLabel("Partial bucket"):translateLabel("Recorded");
   if(compare){
    tr.insertCell().textContent=rangeLabel(r)+(r.partial?translateLabel(" · partial"):"");
    for(const s of series){const item=s.rows[i],cell=tr.insertCell();cell.append(node("strong",format(item.value)),node("div",item.logs+translateLabel(" logs")+(selected==="shortage"?" / "+item.known+translateLabel(" known"):"")+(item.missing?translateLabel(" · Cost unavailable"):""),"muted"));}
   }else for(const val of [rangeLabel(r),format(r.value),selected==="shortage"?r.logs+" / "+r.known:r.logs,status])tr.insertCell().textContent=String(val);
  }
  tableWrap.append(t);
 }
 metric.addEventListener("change",()=>{setProducts();render();});product.addEventListener("change",render);groupButtons.addEventListener("click",e=>{const b=e.target.closest("button[data-group]");if(!b)return;preferredGroup=b.dataset.group;render();});
 $("trend-reset").addEventListener("click",()=>{metric.value="average";preferredGroup="auto";setProducts();product.value="";render();});
 return {update(nextLogs,nextRates,nextFilters){logs=nextLogs;rates=nextRates;filters=nextFilters;
 setProducts();render();}};
}
