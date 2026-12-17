import test from "node:test";
import assert from "node:assert/strict";
import {dateRangeForPreset} from "../js/utils/date-presets.js";
import {comparisonPlan,matchedLogs} from "../js/utils/matched-comparison.js";
import {weeklyLocationStatus,summarizeWeek,weekOf} from "../js/utils/weekly-status.js";
import {isLateEntry} from "../js/utils/history.js";
import {loadWeeklyStatus} from "../js/services/dashboard-service.js";
const loc={id:"1",name:"Example",timezone:"America/Chicago",active:true},now=new Date("2026-12-17T20:00:00Z"); // Thursday 2 PM local
const weekly=Array.from({length:7},(_,i)=>({iso_weekday:i+1,buffet_mode:i===6?"closed":"traditional",lunch_at:"13:30:00",dinner_at:"20:00:00"}));
const log=(date,period,time=period==="dinner"?"20:00:00":"13:30:00")=>({id:date+period,location_id:loc.id,business_date:date,period,checkpoint_at_snapshot:time,zero_waste:false});
test("presets align weekdays and calendar month boundaries, not adjacent partial ranges",()=>{
 const today="2026-12-17";
 assert.deepEqual(comparisonPlan("this_week",dateRangeForPreset("this_week",today)).range,{from:"2026-12-07",to:"2026-12-10"});
 assert.deepEqual(comparisonPlan("today",dateRangeForPreset("today",today)).range,{from:"2026-12-10",to:"2026-12-10"});
 assert.deepEqual(comparisonPlan("last_week",dateRangeForPreset("last_week",today)).range,{from:"2026-11-30",to:"2026-12-06"});
 assert.deepEqual(comparisonPlan("this_month",dateRangeForPreset("this_month",today)).range,{from:"2026-11-01",to:"2026-11-17"});
 assert.deepEqual(comparisonPlan("last_month",dateRangeForPreset("last_month",today)).range,{from:"2026-10-01",to:"2026-10-31"});
 assert.equal(comparisonPlan("this_month",dateRangeForPreset("this_month","2026-03-31")).unmatched,true);
 assert.deepEqual(comparisonPlan("custom",{from:"2026-12-01",to:"2026-12-05"}).range,{from:"2026-11-26",to:"2026-11-30"});
});
test("week progress counts only due scheduled periods, respects closure, zero and exceptions",()=>{
 const ex=[{business_date:"2026-12-15",buffet_mode:"closed"}];
 const logs=[log("2026-12-14","lunch"),{...log("2026-12-16","dinner"),zero_waste:true},log("2026-12-17","dinner"),log("2026-12-15","lunch")];
 const g=weeklyLocationStatus(loc,"2026-12-17",weekly,ex,logs,now);
 const s=summarizeWeek([g]);assert.equal(s.due,5);assert.equal(s.submitted,2);assert.equal(s.missing,3);assert.equal(s.upcoming,4);assert.equal(s.unexpected,1);assert.equal(g.days[1].closed,true);assert.equal(g.days[3].rows.find(p=>p.period==="dinner").due,false);
 assert.deepEqual(weekOf("2026-12-20"),{from:"2026-12-14",to:"2026-12-20"});
});
test("unconfigured and future days are not missing; historical demo stops at selected date",()=>{
 const empty=weeklyLocationStatus(loc,"2026-12-17",[],[],[],now);assert.equal(summarizeWeek([empty]).unknownDays,4);assert.equal(summarizeWeek([empty]).missing,0);
 const hist=weeklyLocationStatus({...loc,active:false},"2026-12-08",weekly,[],[],now,true);assert.equal(summarizeWeek([hist]).due,4);assert.equal(hist.days[2].future,true);
});
test("matching elapsed weekdays includes same completed slots and excludes upcoming periods without inventing logs",()=>{
 const f=dateRangeForPreset("this_week","2026-12-17"),plan=comparisonPlan("this_week",f);
 const current=[log("2026-12-16","dinner"),log("2026-12-17","dinner")]; // missing today's lunch; actual dinner entered early
 const prior=[log("2026-12-09","dinner"),log("2026-12-10","lunch","14:30:00"),log("2026-12-10","dinner")];
 const g=weeklyLocationStatus(loc,"2026-12-17",weekly,[],current,now);
 const r=matchedLogs(current,prior,f,plan,[loc],[g],now);assert.equal(r.current.length,1);assert.deepEqual(r.prior.map(x=>x.period),["dinner","lunch"]);
 const closed=weeklyLocationStatus(loc,"2026-12-17",weekly,[{business_date:"2026-12-17",buffet_mode:"closed"}],[],now);
 assert.deepEqual(matchedLogs([],prior,f,plan,[loc],[closed],now).prior.map(x=>x.business_date),["2026-12-09"]);
});
test("shorter prior calendar month suppresses comparisons; missing prior does not become zero",()=>{
 const f=dateRangeForPreset("this_month","2026-03-31"),plan=comparisonPlan("this_month",f);assert.equal(matchedLogs([],[],f,plan,[loc],[],new Date("2026-03-31T20:00:00Z")).prior,null);
 assert.equal(matchedLogs([],null,{from:"2026-12-17",to:"2026-12-17"},comparisonPlan("today",{from:"2026-12-17",to:"2026-12-17"}),[loc],[],now).prior,null);
});
test("late entry uses location's original timezone and date, not UTC or browser time",()=>{
 assert.equal(isLateEntry({business_date:"2026-12-16",submitted_at:"2026-12-17T03:00:00Z",timezone_snapshot:"America/Chicago"}),false);
 assert.equal(isLateEntry({business_date:"2026-12-16",submitted_at:"2026-12-17T08:00:00Z",timezone_snapshot:"America/Chicago"}),true);
});
test("weekly API is batched and restricted to requested locations and date interval",async()=>{
 const calls=[];
 function query(table){const q={select(){return q},in(k,v){calls.push([table,k,v]);return q},gte(k,v){calls.push([table,k,v]);return q},lte(k,v){calls.push([table,k,v]);return q},eq(){return q},then(resolve){return resolve({data:[],error:null});}};return q;}
 const locations=Array.from({length:41},(_,i)=>({...loc,id:String(i)}));
 const groups=await loadWeeklyStatus({from:query},locations,now);
 assert.equal(groups.length,41);assert.equal(calls.filter(x=>x[0]==="waste_logs"&&x[1]==="location_id").length,2);assert.ok(calls.filter(x=>x[1]==="location_id").every(x=>x[2].length<=40));assert.ok(calls.some(x=>x[2]==="2026-12-14"));assert.ok(calls.some(x=>x[2]==="2026-12-20"));
});

import {renderWeeklyStatus} from "../js/components/weekly-status-view.js";
import {renderPaperLog} from "../js/components/paper-log.js";
// Small structural DOM harness verifies headings, accessible controls, actual link parameters and catalog rows.
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.value="";this.attributes={};}
 append(...v){this.children.push(...v);}
 replaceChildren(...v){this.children=v;}
 set textContent(v){this.value=String(v);this.children=[];}
 get textContent(){return this.value+this.children.map(c=>typeof c==="string"?c:c.textContent).join(" ");}
 setAttribute(k,v){this.attributes[k]=v;}
 createTHead(){const x=new Element("thead");this.append(x);return x;}
 createTBody(){const x=new Element("tbody");this.append(x);return x;}
 insertRow(){const x=new Element("tr");this.append(x);return x;}
 insertCell(){const x=new Element("td");this.append(x);return x;}
}
function descendants(n){return [n,...n.children.filter(c=>c instanceof Element).flatMap(descendants)];}
test("weekly view shows direct links with date, location and exact missed period; demos read-only",()=>{
 global.document={createElement:tag=>new Element(tag)};
 try{
  const summary=new Element("div"),content=new Element("div"),warning=new Element("p");
  const g=weeklyLocationStatus(loc,"2026-12-17",weekly,[],[],now);
  renderWeeklyStatus(summary,content,warning,[g]);
  const hrefs=descendants(content).filter(x=>x.href).map(x=>new URL(x.href,"https://example.invalid/"));
  assert.ok(hrefs.some(x=>x.pathname==="/record.html"&&x.searchParams.get("date")==="2026-12-14"&&x.searchParams.get("period")==="dinner"&&x.searchParams.get("location")==="1"));
  assert.ok(!hrefs.some(x=>x.searchParams.get("date")==="2026-12-17"&&x.searchParams.get("period")==="dinner"));
  renderWeeklyStatus(summary,content,warning,[weeklyLocationStatus({...loc,active:false},"2026-12-15",weekly,[],[],now,true)]);
  assert.ok(!descendants(content).some(x=>x.href?.includes("record.html")));assert.match(content.textContent,/historical preview/);
 }finally{delete global.document;}
});
test("paper form uses configured catalog, correct units, factors and team-friendly instructions",()=>{
 global.document={createElement:tag=>new Element(tag)};
 try{
  const root=new Element("article");
  renderPaperLog(root,{products:[{name:"Pizza",category:"Pizza",unit:"count",count_label:"slice"},{name:"Chicken",category:"Chicken",unit:"lb"}],reasons:[{name:"Weather"},{name:"Unknown"}]},{location:"Example"});
  for(const text of ["Example","Pizza","Chicken","slice","lb","Weather","Leave items with no waste blank.","Employee initials","Guest traffic","Any product shortages","have a manager or buffet coordinator complete this section.","use the original date and buffet period.","If no waste occurred, notify your manager."])assert.ok(root.textContent.includes(text),text);
  assert.ok(!root.textContent.includes("Unknown"));
  for(const redundant of ["Write 0 only","recorded on paper","names or initials in digital notes","Unable to determine"])assert.ok(!root.textContent.includes(redundant),redundant);
 }finally{delete global.document;}
});
