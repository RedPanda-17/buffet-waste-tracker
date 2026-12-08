import {t} from "../i18n/locale.js?v=30";
import { fieldOptions } from "./admin-config.js?v=30";
import { normalizeSchedule } from "../utils/schedules.js";

export function buildEditor(container,section,data,original,prefill={}) {
  container.replaceChildren();
  const controls={};
  for(const field of section.fields) {
    const label=document.createElement("label");
    const caption=document.createElement("span"); caption.textContent=t(field.label);
    const input=document.createElement(field.type==="select"?"select":"input");
    input.name=field.name; input.id="edit-"+field.name;
    if(field.type==="select") {
      const placeholder=new Option("Select…","");input.add(placeholder);
      for(const opt of fieldOptions(field,data,original))input.add(new Option(t(opt.label),opt.value));
    } else input.type=field.type;
    const value=original?.[field.name]??prefill[field.name]??field.default??"";
    if(field.type==="checkbox") {input.checked=value===true;label.className="check-field";label.append(input,caption);}
    else {
      input.value=field.type==="time"?String(value).slice(0,5):String(value);
      input.required=!field.optional;
      if(field.type==="number"){input.min=String(field.min??0);input.max=String(field.max??9999);input.step=String(field.step??1);}
      if(field.max&&field.type==="text")input.maxLength=field.max;
      label.append(caption,input);
    }
    if(original&&field.key)input.disabled=true;
    controls[field.name]={input,label,field};
    container.append(label);
  }
  function toggle(name,show) {
    if(!controls[name])return;
    controls[name].label.hidden=!show;
    controls[name].input.disabled=!show;
    controls[name].input.required=show;
  }
  function sync() {
    if(controls.unit)toggle("count_label",controls.unit.input.value==="count");
    if(controls.buffet_mode) {
      const mode=controls.buffet_mode.input.value;
      toggle("lunch_at",mode!=="closed");toggle("dinner_at",mode!=="closed");toggle("midday_at",mode==="all_day");
    }
  }
  controls.unit?.input.addEventListener("change",sync);
  controls.buffet_mode?.input.addEventListener("change",sync);
  sync();
  return controls;
}
export function editorValues(controls,data) {
  const result={};
  for(const [key,{input,field}] of Object.entries(controls)){
    const value=field.type==="checkbox"?input.checked:input.value.trim();
    if(field.type!=="checkbox" && !input.disabled && !field.optional && !value)throw new Error("Enter "+field.label+".");
    result[key]=field.type==="number"||field.number?Number(value):value;
  }
  if("recipients" in result){
    const emails=result.recipients?result.recipients.split(",").map(x=>x.trim()):[];
    if(emails.length>3||emails.some(x=>x.length>254||! /^[^\s<>,@]+@[^\s<>,@]+\.[^\s<>,@]+$/.test(x))||new Set(emails.map(x=>x.toLowerCase())).size!==emails.length)throw new Error(t("Enter up to three distinct valid email addresses."));
    if(result.enabled&&!emails.length)throw new Error(t("Enter at least one email to enable weekly reports."));
    result.recipients=emails.join(",");
  }
  if("unit_cost" in result){
    const p=data.products.find(x=>x.id===result.product_id);
    if(!p)throw new Error("Select a product.");
    if(!Number.isFinite(result.unit_cost)||result.unit_cost<0||result.unit_cost>99999)throw new Error("Enter a valid nonnegative cost.");
    result.unit=p.unit;result.count_label=p.count_label??null;
  }
  if("unit" in result)result.count_label=result.unit==="count"?result.count_label:null;
  if("buffet_mode" in result)Object.assign(result,normalizeSchedule(result.buffet_mode,result.lunch_at,result.midday_at,result.dinner_at));
  if(result.user_id&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(result.user_id))throw new Error("Enter a valid Supabase User UID.");
  if(result.timezone){try{new Intl.DateTimeFormat("en-US",{timeZone:result.timezone});}catch{throw new Error("Enter a valid IANA time zone, such as America/Chicago.");}}
  return result;
}
