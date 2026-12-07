import {t,checklistProgress} from "../i18n/locale.js?v=29";
import {checklistQuantity,reviewedChecklistQuantity} from "../utils/recording.js?v=22";
export function mountProductChecklist(container,progress,products,initial=new Map(),{allowBlank=false}={}){
 container.replaceChildren();const controls=[],groups=new Map();
 function update(){
  let filled=0;
  for(const {input,product} of controls){
   let valid=false;try{checklistQuantity(input.value,product.unit);valid=true;}catch{}
   if(valid)filled++;
   input.closest(".checklist-item").classList.toggle("is-complete",valid);
  }
  progress.textContent=checklistProgress(filled,products.length,controls.filter(c=>c.input.value===""&&!c.input.validity.badInput).length,allowBlank);
 }
 for(const product of products){
  const key=product.category_id;
  if(!groups.has(key)){
   const section=document.createElement("section");section.className="checklist-category";
   const heading=document.createElement("h3");heading.textContent=t(product.category);
   const list=document.createElement("div");list.className="checklist-items";section.append(heading,list);container.append(section);groups.set(key,list);
  }
  const label=document.createElement("label");label.className="checklist-item";
  const info=document.createElement("span");info.className="checklist-product";
  const name=document.createElement("strong");name.textContent=t(product.name);
  const unit=document.createElement("span");unit.className="unit-label";unit.textContent=product.unit==="count"?t(product.count_label):product.unit;
  info.append(name,unit);
  const input=document.createElement("input");input.type="number";input.required=!allowBlank;input.min="0";input.max="999999";input.step=product.unit==="count"?"1":"0.001";input.inputMode=product.unit==="count"?"numeric":"decimal";input.placeholder=allowBlank?"0":t("Enter qty");if(initial.has(product.id))input.value=String(initial.get(product.id));
  input.addEventListener("input",update);label.append(info,input);groups.get(key).append(label);controls.push({input,product});
 }
 update();
 function readForReview(){
  const blanks=[];
  const items=controls.map(({input,product})=>{
   let result;try{result=reviewedChecklistQuantity(input.value,product.unit,input.validity.badInput,allowBlank);}catch(error){input.focus();throw new Error(t(product.name)+": "+t(error.message));}
   if(result.blank)blanks.push(product.name);
   return {product_id:product.id,quantity:result.quantity,unit:product.unit,count_label:product.count_label??null};
  });
  return {items,blanks};
 }
 return {read(){return readForReview().items;},readForReview,focusFirstBlank(){controls.find(c=>c.input.value===""&&!c.input.validity.badInput)?.input.focus();}};
}
