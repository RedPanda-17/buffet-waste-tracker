import {t,localizeStatic} from "../i18n/locale.js?v=40";
import { initializePage } from "../core/app.js?v=40";
import { getClient } from "../core/supabase-client.js";
import { loadConfiguration,saveConfiguration,sendWeeklyReportTest } from "../services/admin-service.js?v=7";
import { sections } from "../components/admin-config.js?v=30";
import { createUserManagement } from "../components/user-management.js?v=1";
import { buildEditor,editorValues } from "../components/admin-editor.js?v=12";

localizeStatic();
const byId=id=>document.getElementById(id);
const nav=byId("settings-nav"),status=byId("admin-status"),list=byId("settings-list"),filter=byId("settings-filter"),editor=byId("settings-editor"),form=byId("settings-form"),add=byId("settings-add"),save=byId("editor-save"),cancel=byId("editor-cancel"),fields=byId("editor-fields");
let userManagement;
let client,data,selected="locations",locationFilter="",original=null,controls=null,busy=false;
function message(text,error=false){status.textContent=text;status.dataset.error=String(error);}
function button(text,handler){const b=document.createElement("button");b.type="button";b.className="button";b.textContent=text;b.addEventListener("click",handler);return b;}
function closeEditor(){editor.hidden=true;fields.replaceChildren();controls=null;original=null;}
function showEditor(row=null){
  if(busy)return;
  original=row;
  const s=sections[selected];
  byId("editor-title").textContent=(row?"Edit ":"Add · ")+s.title;
  controls=buildEditor(fields,s,data,row,locationFilter?{location_id:locationFilter}:{});
  editor.hidden=false;editor.scrollIntoView({block:"nearest"});fields.querySelector("input:not(:disabled),select:not(:disabled)")?.focus();
}
function render(){
  const section=sections[selected];
  const userTab=selected==="users";
  byId("settings-panel").hidden=userTab;byId("user-management").hidden=!userTab;status.hidden=userTab;
  nav.replaceChildren();
  for(const [key,s] of Object.entries(sections)){
    if(key==="location_memberships")continue;
    const b=button(s.title,()=>{if(busy||userManagement?.isBusy())return;userManagement?.leave();closeEditor();selected=key;locationFilter="";render();});
    if(key===selected)b.setAttribute("aria-current","true");
    nav.append(b);
  }
  const usersButton=button(t("User Management"),()=>{if(busy||userManagement?.isBusy())return;closeEditor();selected="users";render();});
  if(userTab)usersButton.setAttribute("aria-current","true");nav.append(usersButton);
  if(userTab){userManagement.show();return;}
  byId("settings-title").textContent=section.title;
  byId("settings-description").textContent=section.description;
  add.disabled=selected==="weekly_report_settings"&&!data.locations.some(l=>l.active&&!data.weekly_report_settings.some(r=>r.location_id===l.id));add.textContent=section.appendOnly?t("Add cost version"):t("Add new");
  filter.replaceChildren();
  if(section.locationFilter){
    const label=document.createElement("label");label.textContent=t("Filter by location");
    const select=document.createElement("select");select.add(new Option(t("All locations"),""));
    for(const loc of [...data.locations].sort((a,b)=>a.name.localeCompare(b.name)))select.add(new Option(loc.name+(loc.active?"":t(" (inactive)")),loc.id));
    select.value=locationFilter;select.addEventListener("change",()=>{if(busy)return;closeEditor();locationFilter=select.value;render();});
    label.append(select);filter.append(label);
  }
  const rows=data[selected].filter(r=>!section.locationFilter||!locationFilter||r.location_id===locationFilter);
  rows.sort((a,b)=>selected==="product_costs"?((data.products.find(p=>p.id===a.product_id)?.name||"").localeCompare(data.products.find(p=>p.id===b.product_id)?.name||"")||b.effective_from.localeCompare(a.effective_from)):selected==="weekly_schedules"?(a.location_id.localeCompare(b.location_id)||a.iso_weekday-b.iso_weekday):selected==="schedule_exceptions"?a.business_date.localeCompare(b.business_date):(a.sort_order??0)-(b.sort_order??0)||(a.name??"").localeCompare(b.name??""));
  list.replaceChildren();
  if(!rows.length){const p=document.createElement("p");p.className="empty";p.textContent=t("No records yet. Select Add new to get started.");list.append(p);return;}
  const wrap=document.createElement("div");wrap.className="table-wrap";
  const table=document.createElement("table"),head=table.createTHead(),tr=head.insertRow();
  for(const text of [...section.headers,...(section.appendOnly?[]:[t("Action")])]){const th=document.createElement("th");th.scope="col";th.textContent=text;tr.append(th);}
  const body=table.createTBody();
  for(const row of rows){
    const tr=body.insertRow();
    for(const value of section.cells(row,data))tr.insertCell().textContent=String(value??"—");
    if(!section.appendOnly){
      const actions=tr.insertCell();actions.append(button(t("Edit"),()=>showEditor(row)));
      if(selected==="weekly_report_settings"){
        const loc=data.locations.find(x=>x.id===row.location_id);
        if(loc?.active&&loc.name.startsWith("Demo - ")&&row.recipients){
          actions.append(button(t("Send test email"),()=>testReport(row,loc)));
        }
      }
    }
  }
  wrap.append(table);list.append(wrap);
}
async function testReport(row,loc){
  if(busy||!editor.hidden){message(t("Save or cancel the editor before sending a test."),true);return;}
  if(!window.confirm(t("Send a test report for this location to the saved recipients?")+"\n"+loc.name+"\n"+row.recipients))return;
  busy=true;add.disabled=true;for(const b of list.querySelectorAll("button"))b.disabled=true;
  message(t("Sending test email…"));
  try{await sendWeeklyReportTest(client,row.location_id);message(t("Test email accepted. Check your inbox and junk folder."));}
  catch(error){message(t(error.message==="test_rate_limited"?"Test limit reached. Wait two minutes before retrying; maximum eight tests per day.":error.message==="forbidden"?"Administrator access could not be verified. Sign in again.":"Test email could not be sent. Check configuration or contact the administrator."),true);}
  finally{busy=false;render();}
}
add.addEventListener("click",()=>showEditor());
cancel.addEventListener("click",()=>{if(!busy)closeEditor();});
form.addEventListener("submit",async event=>{
  event.preventDefault();if(busy||!controls)return;
  let values;
  try{values=editorValues(controls,data);}catch(error){message(error.message,true);return;}
  busy=true;save.disabled=true;cancel.disabled=true;fields.disabled=true;add.disabled=true;
  let saved=false;
  try{
    await saveConfiguration(client,selected,values,original);
    saved=true;
    closeEditor();
    data=await loadConfiguration(client);userManagement=createUserManagement(byId("user-management"),client,data.locations);render();message(t("Configuration saved."));
  }catch(error){message(saved?"Saved, but the list could not refresh. Reload the page.":(t("Could not save: ")+error.message),true);}
  finally{busy=false;save.disabled=false;cancel.disabled=false;fields.disabled=false;add.disabled=!data||(selected==="weekly_report_settings"&&!data.locations.some(l=>l.active&&!data.weekly_report_settings.some(r=>r.location_id===l.id)));}
});
async function start(){
  const context=await initializePage("admin");if(!context?.access.isAdmin)return;
  try{client=await getClient();data=await loadConfiguration(client);userManagement=createUserManagement(byId("user-management"),client,data.locations);render();message(t("Configuration loaded. Select a section to manage its records."));}
  catch(error){message("Unable to load configuration: "+error.message,true);}
}
void start();
