import {t,language} from "../i18n/locale.js?v=36";
import {formatDate} from "../utils/date-display.js";
import {periodLabels} from "../utils/recording.js";
import {summarizeWeek} from "../utils/weekly-status.js";
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n;};
const b=(en,es)=>language==="es"?es:en;
function link(text,url,cls){const a=el("a",text,cls);a.href=url;return a;}
function logUrl(id){return "./history.html?"+new URLSearchParams({log:id});}
function recordUrl(g,d,p){return "./record.html?"+new URLSearchParams({location:g.location.id,date:d.date,period:p.period});}
function badge(text,state){return el("span",text,"week-badge "+state);}
function countLabel(s){return s.due?s.submitted+" / "+s.due+" "+b("due periods recorded","periodos vencidos registrados"):b("No scheduled periods due","No hay periodos vencidos programados");}
export function renderWeeklyStatus(summary,container,warning,groups){
 summary.replaceChildren();container.replaceChildren();warning.hidden=true;
 if(!groups.length){summary.append(el("span",b("No active locations in this selection.","No hay restaurantes activos en esta selección."),"muted"));return;}
 const historical=groups.every(g=>g.historical),s=summarizeWeek(groups);
 const completion=el("div",undefined,"week-completion");
 completion.append(el("strong",countLabel(s)));
 if(s.due){const progress=el("progress");progress.max=s.due;progress.value=s.submitted;progress.setAttribute("aria-label",b("Completion of due periods","Cumplimiento de periodos vencidos"));completion.append(progress,el("span",Math.round(100*s.submitted/s.due)+"%","muted"));}
 summary.append(completion,badge(s.missing?s.missing+" "+b(historical?"missing (demo)":"missing",historical?"faltantes (demo)":"faltantes"):s.unknownDays?b("Schedule incomplete","Horario incompleto"):b("0 missing","0 faltantes"),s.missing||s.unknownDays?"missing":s.due?"clear":"upcoming"));
 if(s.unknownDays){warning.hidden=false;warning.textContent=s.unknownDays+" "+b("elapsed location-days have no configured schedule and are excluded from completion.","días de restaurante sin horario configurado se excluyen del cumplimiento.");}
 if(historical)container.append(el("p",b("Inactive demo • historical preview only. No live reminders or recording links.","Demo inactiva • vista histórica. Sin recordatorios ni enlaces de registro."),"notice"));
 container.append(el("p",b("Monday–Sunday, local dates. Based on current schedules and date-specific exceptions; earlier schedule changes may affect completeness.","Lunes–domingo, fechas locales. Según horarios actuales y excepciones por fecha; cambios anteriores pueden afectar la cobertura."),"muted"));
 const missing=groups.flatMap(g=>g.days.flatMap(d=>d.rows.filter(p=>p.scheduled&&p.due&&!p.log).map(p=>({g,d,p}))));
 if(missing.length){
  const section=el("div",undefined,"week-missing");section.append(el("h3",b("Missing submissions","Registros faltantes")));
  for(const {g,d,p} of missing){const row=el("div",undefined,"week-missing-row");row.append(el("span",(groups.length>1?g.location.name+" · ":"")+formatDate(d.date)+" · "+t(periodLabels[p.period])));if(!g.historical&&g.location.active)row.append(link(t("Record"),recordUrl(g,d,p),"button"));else row.append(badge(b("Historical","Histórico"),"missing"));section.append(row);}
  container.append(section);
 }
 for(const g of groups){
  const section=el("section",undefined,"week-location");const stats=summarizeWeek([g]);section.append(el("h3",g.location.name+" · "+formatDate(g.from)+" – "+formatDate(g.to)),el("p",countLabel(stats),"muted"));
  const wrap=el("div",undefined,"table-wrap"),table=el("table",undefined,"week-table"),head=table.createTHead().insertRow();
  for(const label of [b("Date","Fecha"),...Object.values(periodLabels).map(t)]){const th=el("th",label);th.scope="col";head.append(th);}
  const body=table.createTBody();
  for(const day of g.days){
   const tr=body.insertRow(),dateCell=el("th",new Intl.DateTimeFormat(language==="es"?"es":"en-US",{weekday:"short",month:"numeric",day:"numeric",timeZone:"UTC"}).format(new Date(day.date+"T12:00:00Z")));dateCell.scope="row";tr.append(dateCell);
   for(const key of Object.keys(periodLabels)){
    const td=tr.insertCell(),p=day.rows.find(x=>x.period===key);
    if(p?.log)td.append(link(b("Recorded","Registrado")+(p.scheduled?"":" *"),logUrl(p.log.id),"week-badge clear"));
    else if(p?.due){if(g.historical)td.append(badge(b("Missing","Faltante"),"missing"));else td.append(link(b("Missing","Faltante"),recordUrl(g,day,p),"week-badge missing"));}
    else if(p)td.append(badge(t("Upcoming"),"upcoming"));
    else td.append(el("span",day.unconfigured?b("No schedule","Sin horario"):day.closed?b("Closed","Cerrado"):"—","muted"));
   }
  }
  wrap.append(table);section.append(wrap);container.append(section);
 }
 if(s.unexpected)container.append(el("p",b("* Recorded under an earlier schedule; not counted toward today's configured completion.","* Registrado bajo un horario anterior; no se incluye en el cumplimiento configurado."),"muted"));
}
