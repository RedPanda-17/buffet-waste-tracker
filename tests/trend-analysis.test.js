import test from "node:test";
import assert from "node:assert/strict";
import {bucketKey,buildTrend,trendOptions,buildTrendSeries,summarizeTrendSeries,automaticGrouping,selectedPeriodIds,filterDetailLogs,nearestTrendIndex} from "../js/utils/trend-analysis.js";
const rate={product_id:"p",unit:"lb",count_label:null,effective_from:"2026-09-01",unit_cost:2};
const entry=(quantity,unit="lb",label=null)=>({product_id:"p",product_name_snapshot:"Example",quantity,unit_snapshot:unit,count_label_snapshot:label});
const log=(date,entries,shortage="no")=>({business_date:date,waste_entries:entries,shortage_observation:shortage});
const f={from:"2026-09-01",to:"2026-09-03"};
test("Monday weekly bucket and month boundary",()=>{assert.equal(bucketKey("2026-12-01","weekly"),"2026-11-30");assert.equal(bucketKey("2026-12-01","monthly"),"2026-12-01");});
test("zero submissions and gaps are distinct",()=>{const s=buildTrend([log("2026-09-01",[entry(3)]),log("2026-09-03",[])],[rate],f,{metric:"total",product:"",group:"daily"});assert.deepEqual(s.rows.map(r=>r.value),[6,null,0]);});
test("average includes all submitted periods",()=>{const s=buildTrend([log("2026-09-01",[entry(3)]),log("2026-09-01",[])],[rate],f,{metric:"average",product:"p",group:"weekly"});assert.equal(s.rows[0].value,3);assert.equal(s.rows[0].partial,true);});
test("unknown shortages excluded",()=>{const s=buildTrend([log("2026-09-01",[],"unknown"),log("2026-09-02",[],"yes"),log("2026-09-02",[],"no")],[],f,{metric:"shortage",product:"",group:"daily"});assert.deepEqual(s.rows.map(r=>r.value),[null,50,null]);});
test("quantity never mixes incompatible units",()=>{const logs=[log("2026-09-01",[entry(16,"oz"),entry(2,"count","pieces"),entry(1)])];const options=trendOptions(logs,"quantity");assert.equal(options.length,2);assert.equal(buildTrend(logs,[],f,{metric:"quantity",product:"all_weight",group:"daily"}).rows[0].value,2);assert.equal(buildTrend(logs,[],f,{metric:"quantity",product:options.find(p=>p.unit==="pieces").value,group:"daily"}).rows[0].value,2);});
test("unpriced bucket is a gap",()=>{assert.equal(buildTrend([log("2026-09-01",[entry(2)])],[],f,{metric:"total",product:"",group:"daily"}).rows[0].value,null);});

test("period comparisons share buckets but not denominators",()=>{
 const logs=[{...log("2026-09-01",[entry(3)]),period:"lunch"},{...log("2026-09-01",[]),period:"lunch"},{...log("2026-09-02",[entry(2)]),period:"midday"},{...log("2026-09-03",[entry(5)]),period:"dinner"}];
 const opts={metric:"average",product:"",group:"daily"};
 const series=buildTrendSeries(logs,[rate],f,opts,"compare");
 assert.deepEqual(series.map(s=>s.rows.map(r=>r.value)),[[3,null,null],[null,4,null],[null,null,10]]);
 assert.deepEqual(series.map(s=>summarizeTrendSeries(s,"average").value),[3,4,10]);
 assert.equal(buildTrendSeries(logs,[rate],{...f,period:"midday"},opts,"compare").length,1);
 assert.equal(buildTrendSeries(logs,[rate],f,opts,"midday")[0].id,"midday");
});
test("summary average is weighted by submitted logs, not bucket averages",()=>{
 const logs=[{...log("2026-09-01",[entry(3)]),period:"midday"},{...log("2026-09-02",[entry(1)]),period:"midday"},{...log("2026-09-02",[]),period:"midday"}];
 const [s]=buildTrendSeries(logs,[rate],f,{metric:"average",product:"",group:"daily"},"midday");
 assert.equal(summarizeTrendSeries(s,"average").value,8/3);
});
test("missing rates and absent periods stay unavailable",()=>{
 const logs=[{...log("2026-09-01",[entry(3)]),period:"midday"}];
 const series=buildTrendSeries(logs,[],f,{metric:"average",product:"",group:"daily"},"compare");
 assert.deepEqual(series.map(s=>summarizeTrendSeries(s,"average").value),[null,null,null]);
 assert.equal(summarizeTrendSeries(series[1],"average").missing,1);
});

test("pairwise comparison excludes the third period",()=>{
 const logs=[{...log("2026-09-01",[entry(3)]),period:"lunch"},{...log("2026-09-01",[entry(10)]),period:"midday"},{...log("2026-09-01",[entry(5)]),period:"dinner"}];
 const options={metric:"average",product:"",group:"daily"};
 for(const [mode,expected] of [["lunch_dinner",["lunch","dinner"]],["lunch_midday",["lunch","midday"]],["midday_dinner",["midday","dinner"]]])assert.deepEqual(buildTrendSeries(logs,[rate],f,options,mode).map(s=>s.id),expected);
});
test("automatic grouping follows applied range",()=>{assert.equal(automaticGrouping("2026-09-01","2026-09-14"),"daily");assert.equal(automaticGrouping("2026-09-01","2026-09-30"),"weekly");assert.equal(automaticGrouping("2026-09-01","2026-11-30"),"monthly");});

test("shared detailed scope matches selected trend series and preserves global records",()=>{
 const logs=[{...log("2026-09-01",[entry(3)]),period:"lunch"},{...log("2026-09-01",[entry(10)]),period:"midday"},{...log("2026-09-01",[entry(5)]),period:"dinner"}];
 for(const mode of ["all","compare","lunch_dinner","lunch_midday","midday_dinner","lunch","midday","dinner"]){
  const ids=selectedPeriodIds(mode),filtered=filterDetailLogs(logs,mode);
  assert.deepEqual(filtered.map(l=>l.period),ids);
  const series=buildTrendSeries(logs,[rate],f,{metric:"total",product:"",group:"daily"},mode);
  assert.equal(series.reduce((a,s)=>a+s.rows.reduce((b,r)=>b+(r.value??0),0),0),filtered.reduce((a,l)=>a+l.waste_entries[0].quantity*2,0));
 }
 assert.equal(logs.length,3);
});

test("chart hover selects nearest date across the entire plot and clamps edges",()=>{
 assert.equal(nearestTrendIndex(90,90,645,5),0);
 assert.equal(nearestTrendIndex(400,90,645,5),2);
 assert.equal(nearestTrendIndex(171,90,645,5),1);
 assert.equal(nearestTrendIndex(735,90,645,5),4);
 assert.equal(nearestTrendIndex(800,90,645,5),4);
 assert.equal(nearestTrendIndex(0,90,645,5),0);
 assert.equal(nearestTrendIndex(400,90,645,1),0);
 assert.equal(nearestTrendIndex(400,90,645,0),-1);
 assert.equal(nearestTrendIndex(400,90,0,5),-1);
 assert.equal(nearestTrendIndex(NaN,90,645,5),-1);
});
