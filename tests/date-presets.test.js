import test from "node:test";
import assert from "node:assert/strict";
import {dateRangeForPreset} from "../js/utils/date-presets.js";
const range=(preset,today,from,to)=>assert.deepEqual(dateRangeForPreset(preset,today),{from,to});
test("Tuesday reference date",()=>{
 range("today","2026-12-01","2026-12-01","2026-12-01");
 range("yesterday","2026-12-01","2026-11-30","2026-11-30");
 range("this_week","2026-12-01","2026-11-30","2026-12-01");
 range("last_week","2026-12-01","2026-11-23","2026-11-29");
 range("this_month","2026-12-01","2026-12-01","2026-12-01");
 range("last_month","2026-12-01","2026-11-01","2026-11-30");
 range("last_30_days","2026-12-01","2026-11-02","2026-12-01");
});
test("month, year, leap year, and week boundaries",()=>{
 range("last_month","2024-03-01","2024-02-01","2024-02-29");
 range("last_month","2027-01-01","2026-12-01","2026-12-31");
 range("last_week","2026-12-07","2026-11-30","2026-12-06");
 range("this_week","2026-12-06","2026-11-30","2026-12-06");
 assert.equal(dateRangeForPreset("custom","2026-12-01"),null);
 assert.throws(()=>dateRangeForPreset("today","2026-02-30"));
});
