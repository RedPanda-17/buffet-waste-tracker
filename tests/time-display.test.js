import test from "node:test";
import assert from "node:assert/strict";
import {formatCheckpoint} from "../js/utils/time-display.js";
test("12-hour checkpoint display",()=>{
 assert.equal(formatCheckpoint("00:00:00"),"12:00 AM");
 assert.equal(formatCheckpoint("09:05"),"9:05 AM");
 assert.equal(formatCheckpoint("12:00"),"12:00 PM");
 assert.equal(formatCheckpoint("13:30:00"),"1:30 PM");
 assert.equal(formatCheckpoint("20:00"),"8:00 PM");
 assert.equal(formatCheckpoint("23:59:59"),"11:59 PM");
 assert.equal(formatCheckpoint(null),"—");
 assert.equal(formatCheckpoint("25:00"),"—");
});