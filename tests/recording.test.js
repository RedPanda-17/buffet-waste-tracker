import test from "node:test";
import assert from "node:assert/strict";
import {localBusinessDate,isoWeekday,scheduledPeriods,quantityValue,checklistQuantity,suggestRecordingPeriod,reviewedChecklistQuantity,recordingFactors,validSurveyChoices} from "../js/utils/recording.js";
test("local date and weekday",()=>{assert.equal(localBusinessDate("America/Chicago",new Date("2026-12-01T03:00:00Z")),"2026-11-30");assert.equal(isoWeekday("2026-11-28"),6);});
test("split and all-day periods",()=>{const s={buffet_mode:"split",lunch_at:"14:00",midday_at:"16:00",dinner_at:"20:00"};assert.deepEqual(scheduledPeriods(s).map(x=>x.period),["lunch","dinner"]);assert.equal(scheduledPeriods({...s,buffet_mode:"all_day"},[{period:"midday"}])[1].submitted,true);assert.deepEqual(scheduledPeriods({buffet_mode:"closed"}),[]);assert.deepEqual(scheduledPeriods(null),[]);});
test("quantities",()=>{assert.equal(quantityValue("1.25","lb"),1.25);assert.equal(quantityValue("4","count"),4);for(const value of ["0","-2","1.2","NaN"])assert.throws(()=>quantityValue(value,"count"));assert.throws(()=>quantityValue("1.2345","oz"));});

test("checklist requires explicit nonnegative quantities and keeps zero distinct from blank",()=>{assert.equal(checklistQuantity("0","count"),0);assert.equal(checklistQuantity("0","lb"),0);assert.equal(checklistQuantity("2.125","oz"),2.125);for(const x of ["","-1","1.2","1000000","NaN"])assert.throws(()=>checklistQuantity(x,"count"));assert.throws(()=>checklistQuantity("1.2345","lb"));});

test("all-day suggestions follow local checkpoints including time spent recording",()=>{
 const periods=scheduledPeriods({buffet_mode:"all_day",lunch_at:"13:30:00",midday_at:"16:00:00",dinner_at:"20:00:00"});
 const at=(t,ps=periods)=>suggestRecordingPeriod(ps,"2026-12-03","America/Chicago",new Date(t));
 assert.equal(at("2026-12-03T19:29:59Z"),"");
 assert.equal(at("2026-12-03T19:30:00Z"),"lunch");
 assert.equal(at("2026-12-03T21:59:59Z"),"lunch");
 assert.equal(at("2026-12-03T22:00:00Z"),"midday");
 assert.equal(at("2026-12-04T02:00:00Z"),"dinner");
 assert.equal(at("2026-12-04T04:59:00Z"),"dinner");
 assert.equal(at("2026-12-03T21:00:00Z",periods.map(p=>({...p,submitted:p.period==="lunch"}))),"");
 assert.equal(at("2026-12-03T22:00:00Z",periods.map(p=>({...p,submitted:p.period==="midday"}))),"");
 assert.equal(at("2026-12-03T22:00:00Z",periods.map(p=>({...p,submitted:true}))),"");
});
test("split schedule and timezone-aware date handling",()=>{
 const p=scheduledPeriods({buffet_mode:"split",lunch_at:"14:00",dinner_at:"20:00"});
 const at=(t,date="2026-12-03",ps=p)=>suggestRecordingPeriod(ps,date,"America/Chicago",new Date(t));
 assert.equal(at("2026-12-03T19:45:00Z"),"");
 assert.equal(at("2026-12-03T20:00:00Z"),"lunch");
 assert.equal(at("2026-12-04T01:59:00Z"),"lunch");
 assert.equal(at("2026-12-04T02:00:00Z"),"dinner");
 assert.equal(at("2026-12-04T06:00:00Z"),"");
 assert.equal(at("2026-12-04T06:00:00Z","2026-12-03",p.map(x=>({...x,submitted:x.period==="lunch"}))),"dinner");
 assert.equal(at("2026-12-03T20:00:00Z","2026-12-04"),"");
 assert.equal(at("2026-12-03T20:00:00Z","2026-12-03",[]),"");
 assert.equal(suggestRecordingPeriod(p,"2026-12-03","America/New_York",new Date("2026-12-03T19:00:00Z")),"lunch");
});

test("recording review distinguishes blanks, entered zeros, and invalid numbers",()=>{
 assert.deepEqual(reviewedChecklistQuantity("","count",false,true),{quantity:0,blank:true});
 assert.deepEqual(reviewedChecklistQuantity("0","count",false,true),{quantity:0,blank:false});
 assert.deepEqual(reviewedChecklistQuantity("2.125","lb",false,true),{quantity:2.125,blank:false});
 assert.throws(()=>reviewedChecklistQuantity("","count",true,true));
 assert.throws(()=>reviewedChecklistQuantity("","count",false,false));
 for(const value of ["-1","1.5","1000000","invalid"])assert.throws(()=>reviewedChecklistQuantity(value,"count",false,true));
 assert.throws(()=>reviewedChecklistQuantity("","invalid",false,true));
});

test("new survey excludes duplicate traffic and unknown factors without modifying the catalog",()=>{
 const names=["Slower than expected traffic","Unexpected increase in traffic","Unknown","End of Buffet","Overproduction","Holding time exceeded","Quality issue","Prep error","Other"];
 const catalog=names.map((name,id)=>({id,name}));
 assert.deepEqual(recordingFactors(catalog).map(r=>r.name),names.slice(3));
 assert.equal(catalog.length,9);
 for(const traffic of ["slower","as_expected","busier"])for(const shortage of ["yes","no"])assert.equal(validSurveyChoices(traffic,shortage),true);
 for(const traffic of ["","unknown","other"])assert.equal(validSurveyChoices(traffic,"yes"),false);
 for(const shortage of ["","unknown","other"])assert.equal(validSurveyChoices("as_expected",shortage),false);
});
