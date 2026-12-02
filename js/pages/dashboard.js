import {initializePage} from "../core/app.js";
import {getClient} from "../core/supabase-client.js";
import {loadHistoryLocations,loadHistory} from "../services/history-service.js";
import {loadToday} from "../services/dashboard-service.js";
import {localBusinessDate} from "../utils/recording.js";
import {mountDatePresets} from "../components/date-presets.js?v=2";
import {summarizeWaste} from "../utils/dashboard.js?v=4";
import {renderToday,renderAnalysis} from "../components/dashboard-view.js?v=10";
import {loadCostRates} from "../services/cost-service.js";
import {summarizeCost,previousRange} from "../utils/cost-analysis.js";
import {renderCost} from "../components/cost-view.js?v=11";
import {mountDashboardTabs,mountCurrentOperations} from "../components/dashboard-tabs.js";
import {mountTrend} from "../components/trend-view.js?v=12";
const $=id=>document.getElementById(id);
const trend=mountTrend($);
mountDashboardTabs($("analysis-tabs"));
mountCurrentOperations($("today-toggle"),$("today-locations"));
let client,locations=[],summary=null,version=0,dateSelector;
function status(text,error=false){$("dashboard-status").textContent=text;$("dashboard-status").dataset.error=String(error);}
function filters(){return {location:$("dash-location").value,from:$("dash-from").value,to:$("dash-to").value,period:$("dash-period").value};}
function historyLink(f){const params=new URLSearchParams(f);$("dash-history").href="./history.html?"+params;}
async function refresh(){
 const serial=++version,f=filters();
 $("analysis-content").hidden=true;summary=null;$("today-summary").replaceChildren();$("today-warning").hidden=true;$("today-locations").textContent="Loading current schedules…";
 status("Loading dashboard…");
 if(!f.from||!f.to||f.from>f.to){status("Choose a valid date range.",true);$("today-locations").textContent="Apply a valid date range to refresh.";return;}
 historyLink(f);
 const selected=locations.filter(l=>!f.location||l.id===f.location);
 const active=selected.filter(l=>l.active);
 const prev=previousRange(f.from,f.to);
 const [today,history,rates,prior]=await Promise.allSettled([loadToday(client,active),loadHistory(client,f),loadCostRates(client),loadHistory(client,{...f,...prev})]);
 if(serial!==version)return;
 let errors=[];
 if(today.status==="fulfilled")renderToday($("today-summary"),$("today-locations"),today.value);else{$("today-locations").textContent="Current schedule could not be loaded.";errors.push(today.reason.message);}
 if(history.status==="fulfilled"){summary=summarizeWaste(history.value);renderAnalysis($,summary,history.value,f,f.location?selected[0]?.name:null);trend.update(history.value,rates.status==="fulfilled"?rates.value:[],f);if(rates.status==="fulfilled"){renderCost($,summarizeCost(history.value,rates.value),prior.status==="fulfilled"?summarizeCost(prior.value,rates.value):null,prev);}else{renderCost($,summarizeCost(history.value,[]),null,prev);errors.push("Product costs could not be loaded.");}}else errors.push(history.reason.message);
 status(errors.length?"Some dashboard data could not load: "+errors.join("; "):"Dashboard updated from saved records.",errors.length>0);
}
$("dashboard-filter").addEventListener("submit",e=>{e.preventDefault();void refresh();});
async function start(){
 const ctx=await initializePage("dashboard");if(!ctx?.access.allowed)return;
 try{
  client=await getClient();locations=await loadHistoryLocations(client);
  for(const l of locations)$("dash-location").add(new Option(l.name+(l.active?"":" (inactive)"),l.id));
  const active=locations.filter(l=>l.active);if(active.length===1)$("dash-location").value=active[0].id;
  const getToday=()=>localBusinessDate(locations.find(l=>l.id===$("dash-location").value)?.timezone||Intl.DateTimeFormat().resolvedOptions().timeZone);
  dateSelector=mountDatePresets({container:$("date-presets"),from:$("dash-from"),to:$("dash-to"),getToday,onApply:()=>void refresh()});
  $("dash-location").addEventListener("change",()=>dateSelector.recalculate());
  $("dashboard-filter-fields").disabled=false;await refresh();
 }catch(error){status("Unable to load dashboard: "+error.message,true);}
}
void start();
