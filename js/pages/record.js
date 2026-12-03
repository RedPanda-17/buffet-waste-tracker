import {formatDate} from "../utils/date-display.js";
import {formatCheckpoint} from "../utils/time-display.js";
import { initializePage } from "../core/app.js?v=18";
import { getClient } from "../core/supabase-client.js";
import { loadRecordingCatalog,loadRecordingPeriods,submitWasteLog } from "../services/waste-service.js?v=18";
import { localBusinessDate,scheduledPeriods,periodLabels,suggestRecordingPeriod,recordingFactors,validSurveyChoices } from "../utils/recording.js?v=23";
import {mountProductChecklist} from "../components/product-checklist.js?v=22";
import { renderPeriodStatus } from "../components/period-status.js?v=18";

import {mountFactorEditor} from "../components/factor-editor.js";
import {canViewLocation} from "../utils/access.js?v=18";
const $=id=>document.getElementById(id);
const form=$("waste-form"),status=$("record-status"),locationSelect=$("record-location"),date=$("record-date"),period=$("record-period"),hint=$("schedule-hint"),rows=$("waste-rows"),receipt=$("record-receipt");
const contextFields=$("record-context"),itemFields=$("record-items"),observationFields=$("record-observations");
let access,client,catalog,factorEditor,checklist,periods=[],loading=false,saving=false,requestId=0,dirty=false,committedContext=null,autoSelected=false,reviewing=false;
function message(text,error=false){status.textContent=text;status.dataset.error=String(error);status.hidden=!text;}
function selection(){return catalog?.locations.find(l=>l.id===locationSelect.value);}
function rememberSelection(){const url=new URL(window.location.href);if(locationSelect.value)url.searchParams.set("location",locationSelect.value);else url.searchParams.delete("location");if(date.value)url.searchParams.set("date",date.value);else url.searchParams.delete("date");window.history.replaceState(null,"",url);}
function updateControls(){
 const ready=Boolean(periods.find(p=>p.period===period.value&&!p.submitted))&&!loading&&!saving&&Boolean(catalog?.products.length&&catalog.products.length<=200);
 contextFields.disabled=!catalog||saving;
 itemFields.disabled=!ready;observationFields.disabled=!ready;
}
function resetObservations(){dirty=false;factorEditor=mountFactorEditor($("period-factors"),{...catalog,reasons:recordingFactors(catalog.reasons)});checklist=mountProductChecklist(rows,$("checklist-progress"),catalog.products,new Map(),{allowBlank:true});for(const input of observationFields.querySelectorAll('input[type="radio"]'))input.checked=false;$("period-notes").value="";}
function surveyValue(name){return observationFields.querySelector('input[name="'+name+'"]:checked')?.value||"";}
function contextSnapshot(){return {location:locationSelect.value,date:date.value,period:period.value};}
function rememberContext(){committedContext=contextSnapshot();}
function confirmContextChange(){
 if(!dirty)return true;
 if(window.confirm("Discard the unsaved waste quantities and observations, and change the recording details?")){resetObservations();return true;}
 if(committedContext){locationSelect.value=committedContext.location;date.value=committedContext.date;period.value=committedContext.period;}
 return false;
}
for(const field of [itemFields,observationFields]){
 field.addEventListener("input",()=>{dirty=true;});
 field.addEventListener("change",()=>{dirty=true;});
}
window.addEventListener("beforeunload",event=>{if(dirty){event.preventDefault();event.returnValue="";}});
function updateHint(){
 const p=periods.find(p=>p.period===period.value);const loc=selection();
 if(!p||!loc)return;
 const late=date.value<localBusinessDate(loc.timezone);
 hint.textContent=late?"Late entry — current schedule applies.":autoSelected?"Auto-selected. Change if needed.":"";
}
async function refreshPeriods(){
 const serial=++requestId;loading=true;periods=[];autoSelected=false;period.replaceChildren(new Option("Loading…",""));hint.textContent="";$("period-status").replaceChildren();updateControls();
 const loc=selection();
 try{
  if(!loc||!date.value){period.replaceChildren(new Option("Select location and date",""));return;}
  date.max=localBusinessDate(loc.timezone);
  if(date.value>date.max){period.replaceChildren(new Option("Choose today or earlier",""));hint.textContent="Future dates are not allowed.";return;}
  const data=await loadRecordingPeriods(client,loc.id,date.value);
  if(serial!==requestId)return;
  periods=scheduledPeriods(data.schedule,data.logs);
  renderPeriodStatus($("period-status"),periods,data.logs,loc.timezone);
  rememberSelection();
  period.replaceChildren(new Option("Select period…",""));
  for(const p of periods){const option=new Option(periodLabels[p.period]+" · "+formatCheckpoint(p.time)+(p.submitted?" · Submitted":""),p.period);option.disabled=p.submitted;period.add(option);}
  if(!data.schedule)hint.textContent="No schedule configured. Contact your administrator.";
  else if(!periods.length)hint.textContent="No recordings scheduled.";
  else if(periods.every(p=>p.submitted))hint.textContent="All periods submitted.";
  else {
   const suggested=suggestRecordingPeriod(periods,date.value,loc.timezone);
   if(suggested){period.value=suggested;autoSelected=true;updateHint();}
   else hint.textContent=data.override?"Date-specific schedule.":"";
  }
 }catch(error){if(serial===requestId){period.replaceChildren(new Option("Unable to load periods",""));message("Unable to load schedule: "+error.message,true);}}
 finally{if(serial===requestId){loading=false;rememberContext();updateControls();}}
}
locationSelect.addEventListener("change",()=>{if(!confirmContextChange())return;const loc=selection();if(loc)date.value=localBusinessDate(loc.timezone);receipt.hidden=true;void refreshPeriods();});
date.addEventListener("change",()=>{if(!confirmContextChange())return;receipt.hidden=true;void refreshPeriods();});
period.addEventListener("change",()=>{if(!confirmContextChange())return;autoSelected=false;receipt.hidden=true;rememberContext();if(period.value)updateHint();else hint.textContent="";updateControls();});
async function confirmBlankItems(blanks){
 if(!blanks.length)return true;
 const dialog=$("blank-review");
 const summary=blanks.length+" blank item"+(blanks.length===1?"":"s")+" will be saved as 0.";
 if(typeof dialog.showModal!=="function")return window.confirm(summary+"\n\n"+blanks.join(", ")+"\n\nSubmit?");
 $("blank-review-summary").textContent=summary;
 $("blank-review-names").textContent=blanks.join(", ");
 dialog.returnValue="";
 return new Promise(resolve=>{
  dialog.addEventListener("close",()=>resolve(dialog.returnValue==="confirm"),{once:true});
  dialog.showModal();
 });
}
$("blank-review-cancel").addEventListener("click",()=>$("blank-review").close("review"));
$("blank-review-confirm").addEventListener("click",()=>$("blank-review").close("confirm"));
form.addEventListener("submit",async event=>{
 event.preventDefault();if(saving||loading||reviewing)return;
 const p=periods.find(x=>x.period===period.value&&!x.submitted);if(!p)return;
 let items,blanks;
 try{
  ({items,blanks}=checklist.readForReview());
  if(!items.length||!items.some(e=>e.quantity>0))throw new Error("At least one product must have recorded waste. If there truly was no waste, contact your administrator.");
  if(!validSurveyChoices(surveyValue("traffic"),surveyValue("shortage")))throw new Error("Select guest traffic and shortages.");
  if(!$("period-notes").value.trim())throw new Error("Briefly describe what impacted buffet operations.");
 }catch(error){message(error.message,true);status.scrollIntoView({block:"nearest"});return;}
 if(blanks.length){
  reviewing=true;
  let confirmed=false;
  try{confirmed=await confirmBlankItems(blanks);}catch(error){message("Unable to open review. Please try again.",true);}finally{reviewing=false;}
  if(!confirmed){checklist.focusFirstBlank();return;}
 }
 const payload={p_location_id:locationSelect.value,p_business_date:date.value,p_period:p.period,p_traffic:surveyValue("traffic"),p_shortage:surveyValue("shortage"),p_notes:$("period-notes").value.trim(),p_zero_waste:false,p_entries:items,p_factor_ids:factorEditor.read()};
 saving=true;updateControls();message("Saving waste log…");
 let saved=false;
 try{
  const id=await submitWasteLog(client,payload);saved=true;
  receipt.replaceChildren();
  const h=document.createElement("h2");h.textContent="Waste log saved";
  const text=document.createElement("p");text.textContent=selection().name+" · "+formatDate(payload.p_business_date)+" · "+periodLabels[p.period]+" · "+(items.length+" products recorded · "+items.filter(e=>e.quantity>0).length+" with waste");
  const ref=document.createElement("p");ref.className="muted";ref.textContent="Submission reference: "+id;
  const link=document.createElement("a");link.className="button";link.href="./history.html?log="+encodeURIComponent(id);link.textContent="View saved submission";
  receipt.append(h,text,ref);if(canViewLocation(access,payload.p_location_id))receipt.append(link);receipt.hidden=false;receipt.scrollIntoView({block:"nearest"});
  resetObservations();message("Submission saved successfully.");
  await refreshPeriods();
 }catch(error){message(saved?"Saved, but the schedule could not refresh. Reload before recording again.":"Could not save: "+error.message+" Your entries have been retained. If the connection was interrupted, check the period status before retrying.",true);}
 finally{saving=false;updateControls();}
});
async function start(){
 const ctx=await initializePage("record");if(!ctx?.access.allowed)return;access=ctx.access;
 try{
  client=await getClient();catalog=await loadRecordingCatalog(client);
  locationSelect.replaceChildren(new Option("Select location…",""));
  for(const loc of catalog.locations)locationSelect.add(new Option(loc.name,loc.id));
  if(!catalog.locations.length){message("No active locations are assigned to this account. Ask the study administrator.",true);return;}
  const params=new URLSearchParams(window.location.search);const previous=params.get("location");
  if(catalog.locations.some(l=>l.id===previous))locationSelect.value=previous;else if(catalog.locations.length===1)locationSelect.value=catalog.locations[0].id;
  const loc=selection();if(loc){date.max=localBusinessDate(loc.timezone);const previousDate=params.get("date");date.value=previousDate&&/^\d{4}-\d{2}-\d{2}$/.test(previousDate)&&previousDate<=date.max?previousDate:date.max;}
  if(!catalog.products.length)message("No active products are configured. Ask the administrator to configure products before recording waste.",true);
  else if(catalog.products.length>200)message("Too many configured products. Ask the administrator to review the catalog.",true);
  else message("");
  resetObservations();await refreshPeriods();
 }catch(error){message("Unable to load recording configuration: "+error.message,true);}
}
void start();
