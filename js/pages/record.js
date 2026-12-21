import {t,localizeStatic,blankSummary,receiptCounts} from "../i18n/locale.js?v=36";
import {renderPaperLog} from "../components/paper-log.js?v=2";
import {formatDate} from "../utils/date-display.js";
import {formatCheckpoint} from "../utils/time-display.js";
import { initializePage } from "../core/app.js?v=40";
import { getClient } from "../core/supabase-client.js";
import { loadRecordingCatalog,loadRecordingPeriods,submitWasteLog } from "../services/waste-service.js?v=18";
import { localBusinessDate,scheduledPeriods,periodLabels,suggestRecordingPeriod,recordingFactors,validSurveyChoices } from "../utils/recording.js?v=23";
import {mountProductChecklist} from "../components/product-checklist.js?v=29";
import { renderPeriodStatus } from "../components/period-status.js?v=29";

import {mountFactorEditor} from "../components/factor-editor.js?v=29";
import {canViewLocation} from "../utils/access.js?v=18";
localizeStatic();
const $=id=>document.getElementById(id);
const form=$("waste-form"),status=$("record-status"),locationSelect=$("record-location"),date=$("record-date"),period=$("record-period"),hint=$("schedule-hint"),rows=$("waste-rows"),receipt=$("record-receipt");
const contextFields=$("record-context"),itemFields=$("record-items"),observationFields=$("record-observations");
let access,client,catalog,factorEditor,checklist,periods=[],loading=false,saving=false,requestId=0,dirty=false,committedContext=null,autoSelected=false,reviewing=false;
function message(text,error=false){status.textContent=text;status.dataset.error=String(error);status.hidden=!text;}
function selection(){return catalog?.locations.find(l=>l.id===locationSelect.value);}
function rememberSelection(){const url=new URL(window.location.href);if(locationSelect.value)url.searchParams.set("location",locationSelect.value);else url.searchParams.delete("location");if(date.value)url.searchParams.set("date",date.value);else url.searchParams.delete("date");url.searchParams.delete("period");window.history.replaceState(null,"",url);}
function updateControls(){
 const ready=Boolean(periods.find(p=>p.period===period.value&&!p.submitted))&&!loading&&!saving&&Boolean(catalog?.products.length&&catalog.products.length<=200);
 contextFields.disabled=!catalog||saving;
 itemFields.disabled=!ready;observationFields.disabled=!ready;
}
function resetObservations(){dirty=false;$("late-reason").value="";$("late-detail").value="";$("late-detail-label").hidden=true;factorEditor=mountFactorEditor($("period-factors"),{...catalog,reasons:recordingFactors(catalog.reasons)});checklist=mountProductChecklist(rows,$("checklist-progress"),catalog.products,new Map(),{allowBlank:true});for(const input of observationFields.querySelectorAll('input[type="radio"]'))input.checked=false;$("period-notes").value="";}
function surveyValue(name){return observationFields.querySelector('input[name="'+name+'"]:checked')?.value||"";}
function contextSnapshot(){return {location:locationSelect.value,date:date.value,period:period.value};}
function rememberContext(){committedContext=contextSnapshot();}
function confirmContextChange(){
 if(!dirty)return true;
 if(window.confirm(t("Discard the unsaved waste quantities and observations, and change the recording details?"))){resetObservations();return true;}
 if(committedContext){locationSelect.value=committedContext.location;date.value=committedContext.date;period.value=committedContext.period;}
 return false;
}
for(const field of [itemFields,observationFields]){
 field.addEventListener("input",()=>{dirty=true;});
 field.addEventListener("change",()=>{dirty=true;});
}
window.addEventListener("beforeunload",event=>{if(dirty){event.preventDefault();event.returnValue="";}});
document.addEventListener("app-language-change",event=>{if(saving||reviewing){event.preventDefault();window.alert(t("Please finish saving before changing the language."));return;}if(dirty){if(!window.confirm(t("Changing language reloads the page. Unsaved changes will be lost. Continue?"))){event.preventDefault();return;}dirty=false;}});
function lateEntry(){const loc=selection();return Boolean(loc&&date.value&&date.value<localBusinessDate(loc.timezone));}
function syncLateEntry(){
 const late=lateEntry();$("late-entry").hidden=!late;$("late-reason").required=late;
 const other=late&&$("late-reason").value==="other";$("late-detail-label").hidden=!other;$("late-detail").required=other;
}
$("late-reason").addEventListener("change",()=>{dirty=true;syncLateEntry();});
$("late-detail").addEventListener("input",()=>{dirty=true;});
function updateHint(){
 const p=periods.find(p=>p.period===period.value);const loc=selection();
 if(!p||!loc)return;
 const late=date.value<localBusinessDate(loc.timezone);
 hint.textContent=late?t("Late entry — original date is retained; current schedule applies."):autoSelected?t("Auto-selected. Change if needed."):"";
}
async function refreshPeriods(requestedPeriod=""){
 const serial=++requestId;loading=true;periods=[];autoSelected=false;period.replaceChildren(new Option(t("Loading…"),""));hint.textContent="";syncLateEntry();$("period-status").replaceChildren();updateControls();
 const loc=selection();
 try{
  if(!loc||!date.value){period.replaceChildren(new Option(t("Select location and date"),""));return;}
  date.max=localBusinessDate(loc.timezone);
  if(date.value>date.max){period.replaceChildren(new Option(t("Choose today or earlier"),""));hint.textContent=t("Future dates are not allowed.");return;}
  const data=await loadRecordingPeriods(client,loc.id,date.value);
  if(serial!==requestId)return;
  periods=scheduledPeriods(data.schedule,data.logs);
  renderPeriodStatus($("period-status"),periods,data.logs,loc.timezone);
  rememberSelection();
  period.replaceChildren(new Option(t("Select period…"),""));
  for(const p of periods){const option=new Option(t(periodLabels[p.period])+" · "+formatCheckpoint(p.time)+(p.submitted?t(" · Submitted"):""),p.period);option.disabled=p.submitted;period.add(option);}
  if(!data.schedule)hint.textContent=t("No schedule configured. Contact your administrator.");
  else if(!periods.length)hint.textContent=t("No recordings scheduled.");
  else if(periods.every(p=>p.submitted))hint.textContent=t("All periods submitted.");
  else {
   if(requestedPeriod){
    if(periods.some(p=>p.period===requestedPeriod&&!p.submitted)){period.value=requestedPeriod;updateHint();}
    else hint.textContent=t("Requested period is no longer available. Verify the date and period.");
   }else{
    const suggested=suggestRecordingPeriod(periods,date.value,loc.timezone);
    if(suggested){period.value=suggested;autoSelected=true;updateHint();}
    else hint.textContent=data.override?t("Date-specific schedule."):"";
   }
  }
 }catch(error){if(serial===requestId){period.replaceChildren(new Option(t("Unable to load periods"),""));message(t("Unable to load schedule: ")+error.message,true);}}
 finally{if(serial===requestId){loading=false;rememberContext();updateControls();}}
}
locationSelect.addEventListener("change",()=>{if(!confirmContextChange())return;const loc=selection();if(loc)date.value=localBusinessDate(loc.timezone);receipt.hidden=true;void refreshPeriods();});
date.addEventListener("change",()=>{if(!confirmContextChange())return;receipt.hidden=true;void refreshPeriods();});
period.addEventListener("change",()=>{if(!confirmContextChange())return;autoSelected=false;receipt.hidden=true;rememberContext();if(period.value)updateHint();else hint.textContent="";updateControls();});
async function confirmBlankItems(blanks){
 if(!blanks.length)return true;
 const dialog=$("blank-review");
 const summary=blankSummary(blanks.length);
 if(typeof dialog.showModal!=="function")return window.confirm(summary+"\n\n"+blanks.map(t).join(", ")+"\n\n"+t("Submit?"));
 $("blank-review-summary").textContent=summary;
 $("blank-review-names").textContent=blanks.map(t).join(", ");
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
 let items,blanks,notes;
 try{
  ({items,blanks}=checklist.readForReview());
  if(!items.length||!items.some(e=>e.quantity>0))throw new Error(t("At least one product must have recorded waste. If there truly was no waste, contact your administrator."));
  if(!validSurveyChoices(surveyValue("traffic"),surveyValue("shortage")))throw new Error(t("Select guest traffic and shortages."));
  notes=$("period-notes").value.trim();
  if(!notes)throw new Error(t("Briefly describe what impacted buffet operations."));
  if(lateEntry()){
   if(blanks.length)throw new Error(t("For a historical entry, enter every measured quantity, including confirmed zeros. Unmeasured waste must not be estimated."));
   const reasons={paper:"Recorded on paper",delayed:"Delayed digital entry",other:"Other reason"};
   const reason=reasons[$("late-reason").value],detail=$("late-detail").value.trim();
   if(!reason||($("late-reason").value==="other"&&!detail))throw new Error(t("Enter the reason for the late entry."));
   notes="["+t("Late entry")+": "+t(reason)+($("late-reason").value==="other"?"; "+detail:"")+"]\n"+notes;
   if(notes.length>5000)throw new Error(t("Observations and late-entry reason must total 5000 characters or fewer."));
  }
 }catch(error){message(t(error.message),true);status.scrollIntoView({block:"nearest"});return;}
 if(blanks.length){
  reviewing=true;
  let confirmed=false;
  try{confirmed=await confirmBlankItems(blanks);}catch(error){message(t("Unable to open review. Please try again."),true);}finally{reviewing=false;}
  if(!confirmed){checklist.focusFirstBlank();return;}
 }
 const payload={p_location_id:locationSelect.value,p_business_date:date.value,p_period:p.period,p_traffic:surveyValue("traffic"),p_shortage:surveyValue("shortage"),p_notes:notes,p_zero_waste:false,p_entries:items,p_factor_ids:factorEditor.read()};
 saving=true;updateControls();message(t("Saving waste log…"));
 let saved=false;
 try{
  const id=await submitWasteLog(client,payload);saved=true;
  receipt.replaceChildren();
  const h=document.createElement("h2");h.textContent=t("Waste log saved");
  const text=document.createElement("p");text.textContent=selection().name+" · "+formatDate(payload.p_business_date)+" · "+t(periodLabels[p.period])+" · "+receiptCounts(items.length,items.filter(e=>e.quantity>0).length);
  const ref=document.createElement("p");ref.className="muted";ref.textContent=t("Submission reference: ")+id;
  const link=document.createElement("a");link.className="button";link.href="./history.html?log="+encodeURIComponent(id);link.textContent=t("View saved submission");
  receipt.append(h,text,ref);if(canViewLocation(access,payload.p_location_id))receipt.append(link);receipt.hidden=false;receipt.scrollIntoView({block:"nearest"});
  resetObservations();message(t("Submission saved successfully."));
  await refreshPeriods();
 }catch(error){message(saved?t("Saved, but the schedule could not refresh. Reload before recording again."):t("Could not save: ")+error.message+t(" Your entries have been retained. If the connection was interrupted, check the period status before retrying."),true);}
 finally{saving=false;updateControls();}
});
async function start(){
 const ctx=await initializePage("record");if(!ctx?.access.allowed)return;access=ctx.access;
 try{
  client=await getClient();catalog=await loadRecordingCatalog(client);
  locationSelect.replaceChildren(new Option(t("Select location…"),""));
  for(const loc of catalog.locations)locationSelect.add(new Option(loc.name,loc.id));
  if(!catalog.locations.length){message(t("No active locations are assigned to this account. Ask the study administrator."),true);return;}
  const params=new URLSearchParams(window.location.search);const previous=params.get("location");
  const requestedAvailable=Boolean(previous&&catalog.locations.some(l=>l.id===previous));
  if(requestedAvailable)locationSelect.value=previous;else if(!previous&&catalog.locations.length===1)locationSelect.value=catalog.locations[0].id;
  const loc=selection();if(loc){date.max=localBusinessDate(loc.timezone);const previousDate=params.get("date");date.value=previousDate&&/^\d{4}-\d{2}-\d{2}$/.test(previousDate)&&previousDate<=date.max?previousDate:date.max;}
  if(!catalog.products.length)message(t("No active products are configured. Ask the administrator to configure products before recording waste."),true);
  else if(catalog.products.length>200)message(t("Too many configured products. Ask the administrator to review the catalog."),true);
  else if(previous&&!requestedAvailable)message(t("Requested location is unavailable. Select an active assigned location."),true);
  else message("");
  $("paper-log").disabled=!catalog.products.length||catalog.products.length>200;resetObservations();await refreshPeriods(requestedAvailable?params.get("period")||"":"");
 }catch(error){message(t("Unable to load recording configuration: ")+error.message,true);}
}
$("paper-log").addEventListener("click",()=>{
 if(!catalog?.products.length)return;
 const root=$("paper-log-print");
 // A blank, reusable paper form. Selected restaurant is included but date/period stay blank.
 renderPaperLog(root,catalog,{location:selection()?.name});
 root.hidden=false;document.body.classList.add("printing-paper-log");
 try{window.print();}finally{document.body.classList.remove("printing-paper-log");root.hidden=true;}
});
void start();
