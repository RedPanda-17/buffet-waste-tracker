import {t} from "../i18n/locale.js?v=29";
import { quantityValue } from "../utils/recording.js";
import { unitLabel,currentChecklist } from "../utils/history.js?v=17";
import {mountProductChecklist} from "./product-checklist.js?v=29";
import { createWasteEntry } from "./waste-entry.js?v=10";
function existingEntry(entry,catalog,onRemove){
  const element=document.createElement("div");element.className="waste-row";
  const product=document.createElement("label");product.className="product-field";
  const productText=document.createElement("span");productText.textContent="Original product";
  const value=document.createElement("span");value.textContent=entry.product_name_snapshot+" · "+entry.category_name_snapshot;product.append(productText,value);
  const quantity=document.createElement("input");quantity.type="number";quantity.required=true;quantity.min=entry.unit_snapshot==="count"?"1":".001";quantity.step=entry.unit_snapshot==="count"?"1":".001";quantity.max="999999";quantity.value=String(entry.quantity);
  function label(text,input){const l=document.createElement("label");l.textContent=text;l.append(input);return l;}
  const remove=document.createElement("button");remove.type="button";remove.className="button";remove.textContent="Remove";remove.addEventListener("click",()=>{element.remove();onRemove();});
  element.append(product,label("Quantity · "+unitLabel(entry),quantity),remove);
  return {element,read:()=>({entry_id:entry.id,quantity:quantityValue(quantity.value,entry.unit_snapshot),reason_id:entry.reason_id??null})};
}
export function buildCorrectionEditor(container,log,catalog,onChange){
  container.replaceChildren();let rows=[];
  const checked=currentChecklist(log);
  if(checked){
    const progress=document.createElement("p");progress.className="muted";
    const list=document.createElement("div");list.className="product-checklist";container.append(progress,list);
    const products=checked.map(p=>({id:p.product_id,category_id:p.category_name_snapshot,category:p.category_name_snapshot,name:p.product_name_snapshot,unit:p.unit_snapshot,count_label:p.count_label_snapshot}));
    const checklist=mountProductChecklist(list,progress,products,new Map(checked.map(p=>[p.product_id,p.quantity])));
    return {full:true,addNew(){},count(){return products.length;},setZero(){},read(){return checklist.read();}};
  }
  function add(factory){if(rows.length>=200)return;const row=factory(()=>{rows=rows.filter(x=>x!==row);onChange();});rows.push(row);container.append(row.element);}
  for(const e of log.waste_entries)add(remove=>existingEntry(e,catalog,remove));
  return {addNew(){add(remove=>createWasteEntry(catalog,remove));onChange();},count(){return rows.length;},setZero(zero){for(const row of rows)for(const el of row.element.querySelectorAll("input,select,button"))el.disabled=zero;},read(){return rows.map(r=>r.read());}};
}
