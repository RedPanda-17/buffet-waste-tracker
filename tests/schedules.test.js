import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSchedule } from "../js/utils/schedules.js";
test("split ignores midday",()=>assert.deepEqual(normalizeSchedule("split","14:00","16:00","20:00"),{buffet_mode:"split",lunch_at:"14:00",midday_at:null,dinner_at:"20:00"}));
test("all-day requires ordered checkpoints",()=>{assert.equal(normalizeSchedule("all_day","14:00","16:00","20:00").midday_at,"16:00");assert.throws(()=>normalizeSchedule("all_day","14:00","","20:00"));assert.throws(()=>normalizeSchedule("all_day","14:00","21:00","20:00"));});
test("closed clears checkpoints",()=>assert.deepEqual(normalizeSchedule("closed","14:00","16:00","20:00"),{buffet_mode:"closed",lunch_at:null,midday_at:null,dinner_at:null}));
test("rejects invalid times",()=>assert.throws(()=>normalizeSchedule("split","25:00","","20:00")));
