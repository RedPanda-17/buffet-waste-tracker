import test from "node:test";
import assert from "node:assert/strict";
import {summarizeWaste,todayStatus,summarizeToday} from "../js/utils/dashboard.js";
const entry=(product,quantity,unit,count_label=null)=>({product_id:product,product_name_snapshot:product,category_name_snapshot:"Food",quantity,unit_snapshot:unit,count_label_snapshot:count_label,reason_name_snapshot:"End of buffet"});
const log=(period,entries,extra={})=>({business_date:"2026-12-01",period,zero_waste:!entries.length,traffic_observation:"as_expected",shortage_observation:"no",waste_entries:entries,...extra});
test("normalizes weights and separates incompatible counts",()=>{
 const s=summarizeWaste([log("lunch",[entry("Potatoes",1,"lb"),entry("Potatoes",8,"oz"),entry("Chicken",12,"count","pieces"),entry("Pizza",8,"count","slices")]),log("dinner",[])]);
 assert.equal(s.weightLb,1.5);assert.equal(s.weightProducts.length,1);assert.equal(s.countProducts.length,2);assert.equal(s.zero,1);assert.equal(s.logs,2);assert.equal(s.periods[2].averageLb,0);
});
test("no missing-date zeros or unknown shortage denominator",()=>{
 const s=summarizeWaste([log("lunch",[],{shortage_observation:"unknown"}),log("dinner",[],{business_date:"2026-12-03",shortage_observation:"yes"})]);
 assert.deepEqual(s.days.map(d=>d.date),["2026-12-01","2026-12-03"]);assert.equal(s.shortages.yes+s.shortages.no,1);
 assert.equal(summarizeWaste([]).days.length,0);
});
test("different historical count labels remain separate",()=>{
 const s=summarizeWaste([log("lunch",[entry("Chicken",2,"count","pieces"),entry("Chicken",1,"count","batches")])]);assert.equal(s.countProducts.length,2);
});
test("today distinguishes due, early submission and unconfigured",()=>{
 const schedule={buffet_mode:"all_day",lunch_at:"14:00",midday_at:"16:00",dinner_at:"20:00"};
 const logs=[{period:"lunch"},{period:"dinner",zero_waste:true}];
 const s=todayStatus(schedule,logs,"17:00");assert.equal(s.due,2);assert.equal(s.dueSubmitted,1);assert.equal(s.submitted,2);assert.equal(s.rows[1].status,"due");assert.equal(todayStatus(null,logs,"17:00").unconfigured,true);assert.equal(todayStatus({buffet_mode:"closed"},[],"17:00").scheduled,0);
});

test("today summary counts only scheduled submissions and overdue unsaved periods",()=>{
 const split={buffet_mode:"split",lunch_at:"13:30",dinner_at:"20:00"};
 assert.deepEqual(summarizeToday([todayStatus(split,[],"14:00")]),{scheduled:2,submitted:0,overdue:1});
 assert.deepEqual(summarizeToday([todayStatus(split,[{period:"dinner",zero_waste:true}],"14:00")]),{scheduled:2,submitted:1,overdue:1});
 assert.deepEqual(summarizeToday([todayStatus(split,[{period:"lunch"}],"14:00"),todayStatus(null,[{period:"dinner"}],"14:00")]),{scheduled:2,submitted:1,overdue:0});
 assert.deepEqual(summarizeToday([todayStatus({buffet_mode:"closed"},[],"14:00")]),{scheduled:0,submitted:0,overdue:0});
});
