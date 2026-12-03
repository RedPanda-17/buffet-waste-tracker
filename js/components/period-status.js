import {formatCheckpoint} from "../utils/time-display.js";
import {periodLabels,formatSubmitted} from "../utils/history.js?v=5";
export function renderPeriodStatus(container,periods,logs,timezone){
  container.replaceChildren();
  const list=[...periods];
  for(const log of logs)if(!list.some(p=>p.period===log.period))list.push({period:log.period,time:log.checkpoint_at_snapshot,submitted:true,unscheduled:true});
  for(const p of list){
    const log=logs.find(l=>l.period===p.period);
    const row=document.createElement("div");row.className="period-status-row"+(log?" saved":"");
    const info=document.createElement("div");const title=document.createElement("strong");title.textContent=periodLabels[p.period]+" · "+(log?(log.zero_waste?"Submitted — zero waste":"Submitted"):"Not yet submitted");
    const sub=document.createElement("div");sub.className="muted";
    sub.textContent=log?formatSubmitted(log.submitted_at,timezone)+(p.unscheduled?" · Previously scheduled period":""):"Checkpoint: "+formatCheckpoint(p.time)+" local";
    info.append(title,sub);row.append(info);
    if(log?.id){const a=document.createElement("a");a.className="button";a.href="./history.html?log="+encodeURIComponent(log.id);a.textContent="View saved log";row.append(a);}
    container.append(row);
  }
}
