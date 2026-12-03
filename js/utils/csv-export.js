import {factorText} from "./factors.js";
import {currentChecklist} from "./history.js?v=17";
// Escape quotes/newlines and neutralize spreadsheet formulas in untrusted text.
// Numeric quantities remain numbers; user text is never emitted as a formula.
export function csvCell(value) {
  if(value===null||value===undefined)return '""';
  if(typeof value==="number"&&Number.isFinite(value))return String(value);
  let s=String(value);
  if(/^[\s\uFEFF]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}
export function toCsv(rows) {return "\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n")+"\r\n";}
const commonHeaders=["Log ID","Location ID","Location","Business Date","Period","Buffet Mode","Scheduled Checkpoint Local","Location Time Zone","Submitted At UTC","Submitted By UID","Zero Waste","Traffic","Shortages","Period Notes","Correction Count","Period Contributing Factors","Factor Collection Status"];
function common(l){return [l.id,l.location_id,l.location_name_snapshot,l.business_date,l.period,l.buffet_mode_snapshot,l.checkpoint_at_snapshot,l.timezone_snapshot,l.submitted_at,l.submitted_by,l.zero_waste?"Yes":"No",l.traffic_observation,l.shortage_observation,l.period_notes,l.correction_history?.length??0,factorText(l.period_factors),Array.isArray(l.period_factors)?"Collected":"Legacy / not collected"];}
export function periodCsv(logs) {
  return toCsv([[...commonHeaders,"Item Line Count"],...logs.map(l=>[...common(l),l.waste_entries?.length??0])]);
}
export function itemCsv(logs) {
  const rows=[[...commonHeaders,"Item ID","Product ID","Category","Product","Measurement Unit","Count Label","Quantity","Legacy Item Reason","Product Collection Status"]];
  for(const l of logs){const checked=currentChecklist(l);for(const e of checked??l.waste_entries??[])rows.push([...common(l),e.id,e.product_id,e.category_name_snapshot,e.product_name_snapshot,e.unit_snapshot,e.count_label_snapshot,Number(e.quantity),e.reason_name_snapshot,checked?"Complete checklist":"Legacy / positive items only"]);}
  return toCsv(rows);
}
export function downloadCsv(csv,name) {
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
