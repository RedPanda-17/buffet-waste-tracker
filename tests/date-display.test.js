import test from "node:test";
import assert from "node:assert/strict";
import {formatDate} from "../js/utils/date-display.js";
import {formatSubmitted} from "../js/utils/history.js";
test("display calendar dates without timezone shifts",()=>{
 assert.equal(formatDate("2026-12-01"),"12/01/2026");
 assert.equal(formatDate("2026-01-02"),"01/02/2026");
 assert.equal(formatDate("2024-02-29"),"02/29/2024");
 assert.equal(formatDate("2026-02-30"),"—");
 assert.equal(formatDate(null),"—");
});
test("local submission date and AM/PM",()=>{
 assert.equal(formatSubmitted("2026-12-01T20:04:00Z","America/Chicago"),"12/01/2026, 2:04 PM");
 assert.equal(formatSubmitted("2026-12-01T03:00:00Z","America/Chicago"),"11/30/2026, 9:00 PM");
});