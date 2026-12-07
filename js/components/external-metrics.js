import {t as translateLabel} from "../i18n/locale.js?v=29";
import {calculateExternalMetrics} from "../utils/external-metrics.js?v=26";
const money=n=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n);
const pct=n=>n.toFixed(2)+"%";
export function mountExternalMetrics($){
 const fields=$("external-fields"),inputs=[$("external-buffets"),$("external-buffet-sales"),$("external-total-sales")];
 const error=$("external-error"),unavailable=$("external-unavailable");
 let summary=null;
 function render(){
  const [b,s,t]=inputs.map(i=>i.value);
  const r=calculateExternalMetrics(summary,{b,s,t});
  const invalid=inputs.some(i=>i.validity.badInput||!i.validity.valid);
  const format=(v,fn)=>!invalid&&v!==null?fn(v):"—";
  $("external-per-buffet").textContent=format(r.perBuffet,money);
  $("external-buffet-rate").textContent=format(r.buffetRate,pct);
  $("external-total-rate").textContent=format(r.totalRate,pct);
  error.textContent=invalid?translateLabel("Enter valid positive totals."):translateLabel(r.error);
  error.hidden=!error.textContent;
 }
 function clear(){for(const i of inputs)i.value="";render();}
 function setScope(s,label){summary=s;clear();$("external-scope").textContent=label||"";fields.disabled=!s||!s.logs||Boolean(s.missing);unavailable.hidden=!fields.disabled;unavailable.textContent=fields.disabled?(s?translateLabel("Ratios unavailable: no submissions or incomplete waste costs."):translateLabel("Apply filters to calculate ratios.")):"";}
 for(const i of inputs)i.addEventListener("input",render);
 $("external-clear").addEventListener("click",clear);
 window.addEventListener("pagehide",clear);
 window.addEventListener("pageshow",clear);
 setScope(null,"");
 return {clear,setScope};
}
