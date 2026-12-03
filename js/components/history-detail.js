import {formatDate} from "../utils/date-display.js";
import {formatCheckpoint} from "../utils/time-display.js";
import {trafficLabels,shortageLabels,periodLabels,unitLabel,formatSubmitted,currentChecklist} from "../utils/history.js?v=17";
import {factorText} from "../utils/factors.js";
function node(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=String(text);if(cls)el.className=cls;return el;}
function grid(values){const dl=node("dl",undefined,"detail-grid");for(const [key,value] of values){const box=node("div");box.append(node("dt",key),node("dd",value??"—"));dl.append(box);}return dl;}
export function itemTable(entries,zero){
  if(zero)return node("p","No buffet waste was recorded.","notice");
  if(!entries?.length)return node("p","No item records available.","muted");
  const wrap=node("div",undefined,"table-wrap"),table=node("table"),head=table.createTHead().insertRow();
  const legacy=entries.some(e=>e.reason_name_snapshot);
  for(const title of ["Category","Product","Quantity","Unit",...(legacy?["Legacy item reason"]:[])]){const th=node("th",title);th.scope="col";head.append(th);}
  const body=table.createTBody();for(const e of entries){const tr=body.insertRow();for(const value of [e.category_name_snapshot,e.product_name_snapshot,e.quantity,unitLabel(e),...(legacy?[e.reason_name_snapshot||"—"]:[])])tr.append(node("td",value));}
  wrap.append(table);return wrap;
}
function observations(log,entries){
  const section=node("div");
  section.append(grid([["Traffic",trafficLabels[log.traffic_observation]],["Shortages",shortageLabels[log.shortage_observation]],["Waste status",log.zero_waste?"Zero waste":"Items recorded"]]),node("h3","Contributing factors"),node("p",factorText(log.period_factors),"muted"),node("h3","Period observations"),node("p",log.period_notes,"history-note"),itemTable(currentChecklist({...log,waste_entries:entries})??entries,log.zero_waste));
  return section;
}
export function renderLogDetail(container,log,{allowCorrection,onCorrect,onClose}){
  container.replaceChildren();
  const head=node("div",undefined,"history-heading");
  const title=node("div");title.append(node("h2",log.location_name_snapshot+" · "+periodLabels[log.period]),node("p",formatDate(log.business_date),"muted"));
  const actions=node("div",undefined,"history-actions");
  if(allowCorrection){const b=node("button","Correct submission","button primary");b.type="button";b.addEventListener("click",onCorrect);actions.append(b);}
  const close=node("button","Close","button");close.type="button";close.addEventListener("click",onClose);actions.append(close);head.append(title,actions);
  container.append(head,grid([["Submitted (location time)",formatSubmitted(log.submitted_at,log.timezone_snapshot)],["Scheduled checkpoint",formatCheckpoint(log.checkpoint_at_snapshot)+" local"],["Buffet mode",log.buffet_mode_snapshot==="all_day"?"All-day buffet":"Lunch and dinner"],["Submission reference",log.id],["Submitted by (UID)",log.submitted_by||"Account removed"]]),observations(log,log.waste_entries));
  if(Array.isArray(log.original_product_checklist)){const details=node("details",undefined,"audit-details");details.append(node("summary","Original product checklist · "+log.original_product_checklist.length+" products"),node("p","Quantities entered at original submission, including explicit zeros. Corrections appear separately above and below.","muted"),itemTable(log.original_product_checklist,false));container.append(details);}
  container.append(node("h3","Correction history"));
  if(!log.correction_history.length)container.append(node("p","No corrections recorded.","muted"));
  for(const audit of log.correction_history){
    const details=node("details",undefined,"audit-details");details.append(node("summary",formatSubmitted(audit.changed_at,log.timezone_snapshot)+" · "+audit.correction_reason),node("p","Corrected by: "+(audit.changed_by||"Account removed"),"muted"));
    for(const [label,version] of [["Before correction",audit.before_values],["After correction",audit.after_values]]){
      const block=node("div",undefined,"audit-snapshot");block.append(node("h3",label));
      if(version?.log)block.append(observations(version.log,version.entries||[]));else block.append(node("p","Snapshot unavailable.","muted"));
      details.append(block);
    }container.append(details);
  }
  container.hidden=false;
}
