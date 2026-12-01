import { quantityValue } from "../utils/recording.js";
import { unitLabel } from "../utils/history.js";
import { createWasteEntry } from "./waste-entry.js";
function existingEntry(entry,catalog,onRemove){
  const element=document.createElement("div");element.className="waste-row";
  const product=document.createElement("label");product.className="product-field";
  const productText=document.createElement("span");productText.textContent="Original product";
  const value=document.createElement("span");value.textContent=entry.product_name_snapshot+" · "+entry.category_name_snapshot;product.append(productText,value);
  const quantity=document.createElement("input");quantity.type="number";quantity.required=true;quantity.min=entry.unit_snapshot==="count"?"1":".001";quantity.step=entry.unit_snapshot==="count"?"1":".001";quantity.max="999999";quantity.value=String(entry.quantity);
  const reason=document.createElement("select");reason.add(new Option("Not specified",""));
  for(const r of catalog.reasons)reason.add(new Option(r.name,r.id));
  if(entry.reason_id){const opt=[...reason.options].find(o=>o.value===entry.reason_id);if(opt)opt.textContent=entry.reason_name_snapshot+" (original)";else reason.add(new Option(entry.reason_name_snapshot+" (original)",entry.reason_id));reason.value=entry.reason_id;}
  function label(text,input){const l=document.createElement("label");l.textContent=text;l.append(input);return l;}
  const remove=document.createElement("button");remove.type="button";remove.className="button";remove.textContent="Remove";remove.addEventListener("click",()=>{element.remove();onRemove();});
  element.append(product,label("Quantity · "+unitLabel(entry),quantity),label("Reason (optional)",reason),remove);
  return {element,read:()=>({entry_id:entry.id,quantity:quantityValue(quantity.value,entry.unit_snapshot),reason_id:reason.value||null})};
}
export function buildCorrectionEditor(container,log,catalog,onChange){
  container.replaceChildren();let rows=[];
  function add(factory){if(rows.length>=200)return;const row=factory(()=>{rows=rows.filter(x=>x!==row);onChange();});rows.push(row);container.append(row.element);}
  for(const e of log.waste_entries)add(remove=>existingEntry(e,catalog,remove));
  return {addNew(){add(remove=>createWasteEntry(catalog,remove));onChange();},count(){return rows.length;},setZero(zero){for(const row of rows)for(const el of row.element.querySelectorAll("input,select,button"))el.disabled=zero;},read(){return rows.map(r=>r.read());}};
}
