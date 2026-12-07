import {t} from "../i18n/locale.js?v=29";
// Capture observed factors once per buffet period. Legacy records remain unassessed until explicitly reviewed.
export function mountFactorEditor(container,catalog,previous=undefined){
 container.replaceChildren();
 const list=document.createElement("div");list.className="factor-grid";
 const controls=[];
 const existing=Array.isArray(previous)?previous:[];
 const items=catalog.reasons.map(r=>({id:r.id,name:existing.find(f=>f.id===r.id)?.name||r.name}));
 for(const f of existing)if(!items.some(r=>r.id===f.id))items.push(f);
 let assess=null;
 if(previous===null){
  const label=document.createElement("label");label.className="factor-check";
  assess=document.createElement("input");assess.type="checkbox";
  label.append(assess,t("Review contributing factors for this historical period"));container.append(label);
  list.hidden=true;
  assess.addEventListener("change",()=>{list.hidden=!assess.checked;});
 }
 for(const r of items){
  const label=document.createElement("label");label.className="factor-check";
  const input=document.createElement("input");input.type="checkbox";input.value=r.id;input.checked=existing.some(f=>f.id===r.id);
  const unknown=r.name.toLowerCase()==="unknown";
  input.addEventListener("change",()=>{
   if(input.checked)for(const c of controls)if(c.input!==input&&(unknown||c.unknown))c.input.checked=false;
  });
  label.append(input,t(r.name));list.append(label);controls.push({input,unknown});
 }
 container.append(list);
 return {read(){return assess&&!assess.checked?null:controls.filter(c=>c.input.checked).map(c=>c.input.value);}};
}
