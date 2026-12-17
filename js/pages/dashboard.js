import {t,localizeStatic} from "../i18n/locale.js?v=36";
import {initializePage} from "../core/app.js?v=34";
import {getClient} from "../core/supabase-client.js";
import {loadHistoryLocations,loadHistory,reportingLocations,reportLocationIds,isDemoLocation} from "../services/history-service.js?v=19";
import {loadWeeklyStatus} from "../services/dashboard-service.js?v=18";
import {renderWeeklyStatus} from "../components/weekly-status-view.js";
import {comparisonPlan,matchedLogs} from "../utils/matched-comparison.js";
import {formatDate} from "../utils/date-display.js";
import {localBusinessDate} from "../utils/recording.js";
import {mountDatePresets} from "../components/date-presets.js?v=2";
import {summarizeWaste} from "../utils/dashboard.js?v=4";
import {renderOverview,renderDetailedAnalysis} from "../components/dashboard-view.js?v=32";
import {loadCostRates} from "../services/cost-service.js";
import {coachingData} from "../utils/coaching-report.js?v=2";
import {summarizeCost} from "../utils/cost-analysis.js";
import {renderCostOverview,renderDetailedCost} from "../components/cost-view.js?v=31";
import {selectedPeriodIds,filterDetailLogs,periodSeries} from "../utils/trend-analysis.js?v=14";
import {mountDashboardTabs,mountCurrentOperations} from "../components/dashboard-tabs.js?v=29";
import {mountTrend} from "../components/trend-view.js?v=31";
import {canViewLocation} from "../utils/access.js?v=18";
import {mountExternalMetrics} from "../components/external-metrics.js?v=33";
import {mountPerformanceReport} from "../components/performance-report.js?v=7";
localizeStatic();
const $=id=>document.getElementById(id);
let trend,external,report;
let client,locations=[],applied=null,version=0,dateSelector,refreshController;
function status(text,error=false){$("dashboard-status").textContent=text;$("dashboard-status").dataset.error=String(error);$("dashboard-status").hidden=!text;}
function filters(){return {location:$("dash-location").value,from:$("dash-from").value,to:$("dash-to").value};}
function historyLink(f){const params=new URLSearchParams(f);$("dash-history").href="./history.html?"+params;}
function renderDetails(){
 if(!applied)return;
 const mode=$("detail-period").value,periodIds=selectedPeriodIds(mode),logs=filterDetailLogs(applied.logs,mode);
 const labels=periodSeries.filter(p=>periodIds.includes(p.id)).map(p=>t(p.label));
 $("detail-scope-note").textContent=(periodIds.length===3?t("All periods"):labels.join(" + "))+" · "+logs.length+" submitted period"+(logs.length===1?"":"s");
 renderDetailedAnalysis($,summarizeWaste(logs),logs,periodIds);
 renderDetailedCost($,coachingData(logs,applied.rates,applied.filters,applied.costAvailable),periodIds,applied.priorLogs?coachingData(filterDetailLogs(applied.priorLogs,mode),applied.rates,applied.priorRange,applied.costAvailable):null);
 trend.update(applied.logs,applied.rates,applied.filters);
}
$("detail-period").addEventListener("change",renderDetails);
async function refresh(){
 const serial=++version,f=filters();
 external.setScope(null,"");report.clear();
 refreshController?.abort();refreshController=new AbortController();const signal=refreshController.signal;
 $("analysis-content").hidden=true;applied=null;$("today-summary").replaceChildren();$("today-warning").hidden=true;$("today-locations").textContent=t("Loading current schedules…");
 status(t("Loading dashboard…"));
 if(!f.from||!f.to||f.from>f.to){status(t("Choose a valid date range."),true);$("today-locations").textContent=t("Apply a valid date range to refresh.");return;}
 if((new Date(f.to+"T12:00:00Z")-new Date(f.from+"T12:00:00Z"))/86400000>=366){status(t("Select at most 366 days for dashboard analysis."),true);$("today-locations").textContent=t("Apply a shorter date range to refresh.");return;}
 historyLink(f);
 const locationIds=reportLocationIds(locations,f.location);
 const selected=locations.filter(l=>locationIds.includes(l.id));
 const active=selected.filter(l=>l.active),demo=f.location&&selected.length===1&&isDemoLocation(selected[0])&&!selected[0].active;
 $("week-scope").textContent=demo?t("Inactive demo · historical week preview"):t("This week · local schedules · independent of analysis dates.");
 const now=new Date(),plan=comparisonPlan(dateSelector.active,f),prev=plan.range;
 $("today-summary").textContent=t("Loading recording status…");
 const [today,history,rates,prior]=await Promise.allSettled([loadWeeklyStatus(client,demo?selected:active,now,signal,{historicalDate:demo?f.to:null}),loadHistory(client,f,{analysis:true,signal,locationIds}),loadCostRates(client),plan.unmatched?Promise.resolve(null):loadHistory(client,{...f,...prev},{analysis:"prior",signal,locationIds})]);
 if(serial!==version)return;
 let errors=[];
 if(today.status==="fulfilled")renderWeeklyStatus($("today-summary"),$("today-locations"),$("today-warning"),today.value);else{$("today-summary").textContent=t("Current schedule could not be loaded.");$("today-locations").replaceChildren();errors.push(today.reason.message);}
 if(prior.status==="rejected")errors.push(t("Prior comparison could not be loaded."));
 const scopeNote=t(plan.label)+" · "+formatDate(prev.from)+" – "+formatDate(prev.to)+(plan.elapsed?" · "+t("Through equivalent completed checkpoints"):"")+(plan.unmatched?" · "+t("Comparison unavailable: previous month has fewer elapsed dates."):"")+(plan.elapsed&&today.status==="rejected"?" · "+t("Comparison unavailable: schedules could not be loaded."):"");
 $("dash-comparison-scope").textContent=scopeNote;
 if(history.status==="fulfilled"){
  const costRates=rates.status==="fulfilled"?rates.value:[];
  if(rates.status!=="fulfilled")errors.push(t("Product costs could not be loaded."));
  const matched=matchedLogs(history.value,prior.status==="fulfilled"&&(!plan.elapsed||today.status==="fulfilled")?prior.value:null,f,plan,selected,today.status==="fulfilled"?today.value:[],now);
  applied={logs:matched.current,rates:costRates,filters:f,priorLogs:matched.prior,priorRange:prev,costAvailable:rates.status==="fulfilled"};
  renderOverview($,summarizeWaste(applied.logs),f,f.location?selected[0]?.name:null);
  const cost=summarizeCost(applied.logs,costRates);
  const currentData=coachingData(applied.logs,costRates,f,applied.costAvailable),priorData=applied.priorLogs?coachingData(applied.priorLogs,costRates,prev,applied.costAvailable):null;
  renderCostOverview($,currentData,priorData,prev);
  renderDetails();
  if(JSON.stringify(filters())===JSON.stringify(f)){external.setScope(rates.status==="fulfilled"?cost:null,$("dash-scope").textContent);report.setScope({logs:applied.logs,rates:costRates,filters:f,scope:$("dash-scope").textContent,costAvailable:rates.status==="fulfilled",prior:priorData,priorRange:prev,comparisonNote:scopeNote});}
  $("analysis-content").hidden=false;
 }else errors.push(history.reason.message);
 status(errors.length?t("Some dashboard data could not load: ")+errors.join("; "):"",errors.length>0);
}
$("dashboard-filter").addEventListener("submit",e=>{e.preventDefault();void refresh();});
async function start(){
 const ctx=await initializePage("dashboard");if(!ctx?.access.allowed)return;
 try{
  trend=mountTrend($);
  external=mountExternalMetrics($);report=mountPerformanceReport($,external);
  for(const id of ["analysis-tabs","product-analysis-tabs","trend-analysis-tabs","observation-analysis-tabs"])mountDashboardTabs($(id));
  mountCurrentOperations($("today-toggle"),$("today-locations"));
  client=await getClient();locations=reportingLocations((await loadHistoryLocations(client)).filter(l=>canViewLocation(ctx.access,l.id)),ctx.access);
  for(const l of locations)$("dash-location").add(new Option(l.name+(l.active?"":t(" (inactive)")),l.id));
  const active=locations.filter(l=>l.active&&!isDemoLocation(l));if(active.length===1)$("dash-location").value=active[0].id;
  const getToday=()=>localBusinessDate(locations.find(l=>l.id===$("dash-location").value)?.timezone||Intl.DateTimeFormat().resolvedOptions().timeZone);
  dateSelector=mountDatePresets({container:$("date-presets"),from:$("dash-from"),to:$("dash-to"),getToday,onApply:()=>void refresh()});
  $("dash-location").addEventListener("change",()=>{dateSelector.recalculate();external.setScope(null,"");report.clear();});
  for(const id of ["dash-from","dash-to"])$(id).addEventListener("input",()=>{external.setScope(null,"");report.clear();});
  $("dashboard-filter-fields").disabled=false;await refresh();
 }catch(error){status(t("Unable to load dashboard: ")+error.message,true);}
}
void start();
