import { quantityValue } from "../utils/recording.js";
export function createWasteEntry(catalog,onRemove) {
  const element=document.createElement("div");element.className="waste-row";
  const product=document.createElement("select");product.required=true;product.add(new Option("Select product…",""));
  const groups=new Map();
  for(const p of catalog.products){
    if(!groups.has(p.category)){const group=document.createElement("optgroup");group.label=p.category;groups.set(p.category,group);product.append(group);}
    groups.get(p.category).append(new Option(p.name,p.id));
  }
  const quantity=document.createElement("input");quantity.type="number";quantity.required=true;quantity.min=".001";quantity.max="999999";quantity.step=".001";quantity.inputMode="decimal";
  const unit=document.createElement("span");unit.className="unit-label";unit.textContent="Select product";
  const reason=document.createElement("select");reason.add(new Option("Not specified",""));
  for(const r of catalog.reasons)reason.add(new Option(r.name,r.id));
  function label(text,control,cls=""){const l=document.createElement("label");l.className=cls;const span=document.createElement("span");span.textContent=text;l.append(span,control);return l;}
  const qLabel=label("Quantity",quantity);qLabel.firstChild.append(" · ",unit);
  const remove=document.createElement("button");remove.type="button";remove.className="button";remove.textContent="Remove";remove.addEventListener("click",()=>{element.remove();onRemove();});
  product.addEventListener("change",()=>{
    const p=catalog.products.find(x=>x.id===product.value);
    unit.textContent=p?(p.unit==="count"?p.count_label:p.unit):"Select product";
    quantity.value="";
    quantity.step=p?.unit==="count"?"1":".001";quantity.min=p?.unit==="count"?"1":".001";quantity.inputMode=p?.unit==="count"?"numeric":"decimal";
  });
  element.append(label("Product",product,"product-field"),qLabel,label("Reason (optional)",reason),remove);
  return {element,read(){
    const p=catalog.products.find(x=>x.id===product.value);if(!p)throw new Error("Select a product for each waste item.");
    return {product_id:p.id,quantity:quantityValue(quantity.value,p.unit),unit:p.unit,count_label:p.count_label??null,reason_id:reason.value||null};
  }};
}
