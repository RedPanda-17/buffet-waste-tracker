import test from "node:test";
import assert from "node:assert/strict";
import {summarizeCost,previousRange} from "../js/utils/cost-analysis.js";
const rates=[{product_id:"p",unit:"count",count_label:"pieces",effective_from:"2026-09-01",unit_cost:.49},{product_id:"p",unit:"count",count_label:"pieces",effective_from:"2026-10-01",unit_cost:.55}];
const log=(date,quantity,unit="count",label="pieces")=>({business_date:date,period:"lunch",waste_entries:quantity?[{product_id:"p",product_name_snapshot:"Example",quantity,unit_snapshot:unit,count_label_snapshot:label}]:[]});
test("effective historical rates and zero waste",()=>{const s=summarizeCost([log("2026-09-30",10),log("2026-10-01",10),log("2026-10-02",0)],rates);assert.equal(s.cents,1040);assert.equal(s.logs,3);assert.equal(s.missing,0);});
test("unmatched units and dates are missing",()=>{const s=summarizeCost([log("2026-08-31",5),log("2026-10-01",5,"oz",null)],rates);assert.equal(s.missing,2);assert.equal(s.completeLogs,0);});
test("prior equal length range",()=>assert.deepEqual(previousRange("2026-11-01","2026-11-30"),{from:"2026-10-02",to:"2026-10-31"}));
