import {t,localizeStatic} from "../i18n/locale.js?v=36";
import {formatDate} from "../utils/date-display.js";
import { initializePage } from "../core/app.js?v=40";
import { getClient } from "../core/supabase-client.js";
import { getVerifiedContext } from "../core/auth.js";
import { loadRecordingCatalog } from "../services/waste-service.js?v=10";
import { loadHistoryLocations,loadHistory,loadLogDetail,correctWasteLog,reportingLocations,reportLocationIds } from "../services/history-service.js?v=18";
import { periodLabels,formatSubmitted,canCorrect,isLateEntry } from "../utils/history.js?v=6";
import { localBusinessDate } from "../utils/recording.js";
import { periodCsv,itemCsv,downloadCsv } from "../utils/csv-export.js?v=17";
import { renderLogDetail } from "../components/history-detail.js?v=29";
import { buildCorrectionEditor } from "../components/correction-editor.js?v=29";

import {mountFactorEditor} from "../components/factor-editor.js?v=29";
import {canViewLocation} from "../utils/access.js?v=18";
localizeStatic();
const $=id=>document.getElementById(id);
let locations=[];
let client,context,factorEditor,logs=[],detail=null,editor=null,catalog=null,busy=false,detailVersion=0,filterVersion=0;
const status=$("history-status"),detailPanel=$("history-detail"),editorPanel=$("history-editor"),filterFields=$("history-filter-fields");
function msg(text,error=false){status.textContent=text;status.dataset.error=String(error);}
function editMsg(text,error=false){$("correction-status").textContent=text;$("correction-status").dataset.error=String(error);}
function filters(){return {location:$("history-location").value,from:$("history-from").value,to:$("history-to").value,period:$("history-period").value};}
function renderList(){
  const container=$("history-list");container.replaceChildren();
  $("history-count").textContent=logs.length+t(" submission")+(logs.length===1?"":"s");
  $("export-logs").disabled=!logs.length;$("export-items").disabled=!logs.length;
  if(!logs.length){const p=document.createElement("p");p.className="empty";p.textContent=t("No submissions match these filters.");container.append(p);return;}
  const wrap=document.createElement("div");wrap.className="table-wrap";
  const table=document.createElement("table"),head=table.createTHead().insertRow();
  for(const label of [t("Business date"),t("Location"),t("Period"),t("Item lines"),t("Status"),t("Submitted (local)"),t("Action")]){const th=document.createElement("th");th.scope="col";th.textContent=label;head.append(th);}
  const body=table.createTBody();
  for(const log of logs){
    const tr=body.insertRow();
    for(const v of [formatDate(log.business_date),log.location_name_snapshot,t(periodLabels[log.period]),log.waste_entries.length,(log.zero_waste?t("Zero waste"):t("Submitted"))+(log.correction_history.length?t(" · Corrected"):"")+(isLateEntry(log)?" · "+t("Late entry"):""),formatSubmitted(log.submitted_at,log.timezone_snapshot)])tr.insertCell().textContent=String(v);
    const b=document.createElement("button");b.type="button";b.className="button";b.textContent=t("View");b.addEventListener("click",()=>{if(!busy)void openDetail(log.id);});tr.insertCell().append(b);
  }
  wrap.append(table);container.append(wrap);
}
async function refresh(){
  const serial=++filterVersion;const f=filters();
  $("export-logs").disabled=true;$("export-items").disabled=true;logs=[];renderList();msg(t("Loading submissions…"));
  if(f.from&&f.to&&f.from>f.to){msg("From date must not be after To date.",true);return;}
  try{const data=await loadHistory(client,f,{locationIds:reportLocationIds(locations,f.location)});if(serial!==filterVersion)return;logs=data;renderList();msg("Showing saved submissions. Zero waste and missing submissions are not the same.");}
  catch(error){if(serial===filterVersion)msg("Unable to load history: "+error.message,true);}
}
function closeEditor(){editorPanel.hidden=true;editor=null;$("correct-rows").replaceChildren();editMsg("");}
function closeDetail(){if(busy)return;++detailVersion;closeEditor();detailPanel.hidden=true;detailPanel.replaceChildren();detail=null;}
async function openDetail(id){
  if(busy)return;
  const serial=++detailVersion;closeEditor();detail=null;detailPanel.hidden=false;detailPanel.textContent=t("Loading submission…");
  try{
    const log=await loadLogDetail(client,id);if(serial!==detailVersion)return;
    if(!locations.some(l=>l.id===log.location_id))throw new Error("Submission not accessible.");
    detail=log;renderLogDetail(detailPanel,log,{allowCorrection:canCorrect(context.access,log),onCorrect:()=>void openEditor(),onClose:closeDetail});
    detailPanel.scrollIntoView({block:"nearest"});
  }catch(error){if(serial===detailVersion){detailPanel.textContent=error.message;msg(error.message,true);}}
}
function syncEditor(){
  if(!editor)return;const zero=$("correct-zero").checked;
  $("correct-zero").closest("label").hidden=Boolean(editor.full);
  $("correct-add").hidden=Boolean(editor.full);
  $("correct-item-area").hidden=zero&&!editor.full;editor.setZero(zero&&!editor.full);
  $("correct-add").disabled=zero||editor.count()>=200||!catalog?.products.length;
}
async function openEditor(){
  if(!detail||busy)return;const target=detail;
  try{
    const current=await getVerifiedContext(client);if(!current||!canCorrect(current.access,target))throw new Error("You no longer have permission to correct this submission.");
    catalog=await loadRecordingCatalog(client);if(detail!==target)return;
    $("correct-traffic").value=target.traffic_observation;$("correct-shortage").value=target.shortage_observation;
    $("correct-notes").value=target.period_notes;$("correct-zero").checked=target.zero_waste&&!Array.isArray(target.original_product_checklist);$("correct-reason").value="";
    factorEditor=mountFactorEditor($("correct-factors"),catalog,target.period_factors??null);
    editor=buildCorrectionEditor($("correct-rows"),target,catalog,syncEditor);syncEditor();editMsg("");editorPanel.hidden=false;editorPanel.scrollIntoView({block:"nearest"});
  }catch(error){msg(error.message,true);}
}
$("correct-zero").addEventListener("change",syncEditor);
$("correct-add").addEventListener("click",()=>editor?.addNew());
$("correct-cancel").addEventListener("click",()=>{if(!busy)closeEditor();});
$("correction-form").addEventListener("submit",async event=>{
  event.preventDefault();if(busy||!editor||!detail)return;
  let entries;
  try{entries=$("correct-zero").checked?[]:editor.read();if(editor.full&&!entries.some(e=>e.quantity>0))throw new Error("At least one product must have recorded waste. Contact the study administrator if there truly was none.");if(!$("correct-zero").checked&&!entries.length)throw new Error(t("Add an item or select zero waste."));if(!$("correct-notes").value.trim()||!$("correct-reason").value.trim())throw new Error(t("Enter observations and a correction reason."));}
  catch(error){editMsg(error.message,true);return;}
  const id=detail.id;const payload={p_log_id:id,p_expected_revision:detail.correction_history.length,p_traffic:$("correct-traffic").value,p_shortage:$("correct-shortage").value,p_notes:$("correct-notes").value.trim(),p_zero_waste:$("correct-zero").checked,p_entries:entries,p_reason:$("correct-reason").value.trim(),p_factor_ids:factorEditor.read()};
  busy=true;$("correction-fields").disabled=true;$("correct-save").disabled=true;$("correct-cancel").disabled=true;editMsg(t("Saving correction…"));
  let saved=false;
  try{await correctWasteLog(client,payload);saved=true;closeEditor();}
  catch(error){editMsg(t("Could not save: ")+error.message,true);}
  finally{busy=false;$("correction-fields").disabled=false;$("correct-save").disabled=false;$("correct-cancel").disabled=false;}
  if(saved){await refresh();await openDetail(id);msg("Correction saved. The original and revised values are in the audit history.");}
});
$("history-filter").addEventListener("submit",event=>{event.preventDefault();if(!busy){closeDetail();void refresh();}});
$("history-clear").addEventListener("click",()=>{if(busy)return;$("history-filter").reset();closeDetail();void refresh();});
$("export-logs").addEventListener("click",()=>{if(logs.length)downloadCsv(periodCsv(logs),"buffet-waste-periods.csv");});
$("export-items").addEventListener("click",()=>{if(logs.length)downloadCsv(itemCsv(logs),"buffet-waste-items.csv");});
async function start(){
  context=await initializePage("history");if(!context?.access.allowed)return;
  try{
    client=await getClient();locations=reportingLocations((await loadHistoryLocations(client)).filter(l=>canViewLocation(context.access,l.id)),context.access);
    for(const l of locations)$("history-location").add(new Option(l.name+(l.active?"":t(" (inactive)")),l.id));
    const params=new URLSearchParams(location.search),linked=params.get("log");
    if(linked&&/^[0-9a-f-]{36}$/i.test(linked)){
      const log=await loadLogDetail(client,linked);if(!locations.some(l=>l.id===log.location_id))throw new Error("Submission not accessible.");$("history-location").value=log.location_id;$("history-from").value=log.business_date;$("history-to").value=log.business_date;
    }else{
      const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone;
      const today=localBusinessDate(timezone);const startDate=new Date(today+"T12:00:00Z");startDate.setUTCDate(startDate.getUTCDate()-29);
      const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||"");
      $("history-from").value=validDate(params.get("from"))?params.get("from"):startDate.toISOString().slice(0,10);
      $("history-to").value=validDate(params.get("to"))?params.get("to"):today;
      if(locations.some(l=>l.id===params.get("location")))$("history-location").value=params.get("location");
      if(["lunch","midday","dinner"].includes(params.get("period")))$("history-period").value=params.get("period");
    }
    filterFields.disabled=false;await refresh();if(linked&&/^[0-9a-f-]{36}$/i.test(linked))await openDetail(linked);
  }catch(error){filterFields.disabled=false;msg("Unable to load history: "+error.message,true);}
}
void start();
