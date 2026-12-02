import test from "node:test";
import assert from "node:assert/strict";
import {localBusinessDate,isoWeekday,scheduledPeriods,quantityValue,checklistQuantity} from "../js/utils/recording.js";
test("local date and weekday",()=>{assert.equal(localBusinessDate("America/Chicago",new Date("2026-12-01T03:00:00Z")),"2026-11-30");assert.equal(isoWeekday("2026-11-28"),6);});
test("split and all-day periods",()=>{const s={buffet_mode:"split",lunch_at:"14:00",midday_at:"16:00",dinner_at:"20:00"};assert.deepEqual(scheduledPeriods(s).map(x=>x.period),["lunch","dinner"]);assert.equal(scheduledPeriods({...s,buffet_mode:"all_day"},[{period:"midday"}])[1].submitted,true);assert.deepEqual(scheduledPeriods({buffet_mode:"closed"}),[]);assert.deepEqual(scheduledPeriods(null),[]);});
test("quantities",()=>{assert.equal(quantityValue("1.25","lb"),1.25);assert.equal(quantityValue("4","count"),4);for(const value of ["0","-2","1.2","NaN"])assert.throws(()=>quantityValue(value,"count"));assert.throws(()=>quantityValue("1.2345","oz"));});

test("checklist requires explicit nonnegative quantities and keeps zero distinct from blank",()=>{assert.equal(checklistQuantity("0","count"),0);assert.equal(checklistQuantity("0","lb"),0);assert.equal(checklistQuantity("2.125","oz"),2.125);for(const x of ["","-1","1.2","1000000","NaN"])assert.throws(()=>checklistQuantity(x,"count"));assert.throws(()=>checklistQuantity("1.2345","lb"));});
