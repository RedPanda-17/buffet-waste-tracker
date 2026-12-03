import test from "node:test";
import assert from "node:assert/strict";
import {csvCell,periodCsv,itemCsv} from "../js/utils/csv-export.js";
import {canCorrect,currentChecklist} from "../js/utils/history.js";
const log={id:"a",location_id:"loc",location_name_snapshot:"Example",business_date:"2026-12-01",period:"lunch",zero_waste:true,period_notes:'Line 1, "quoted"\nLine 2',waste_entries:[],correction_history:[]};
test("CSV quoting and formula protection",()=>{assert.equal(csvCell('=1+1'),'"\'=1+1"');assert.equal(csvCell(' @foo'),'"\' @foo"');assert.equal(csvCell('a"b'),'"a""b"');assert.equal(csvCell(15),"15");});
test("zero waste appears in periods only",()=>{assert.match(periodCsv([log]),/Example/);assert.equal(itemCsv([log]).split("\r\n").length,2);});
test("item CSV retains unit and quantity",()=>{const csv=itemCsv([{...log,zero_waste:false,waste_entries:[{id:"e",product_id:"p",product_name_snapshot:"Chicken",unit_snapshot:"count",count_label_snapshot:"pieces",quantity:15}]}]);assert.match(csv,/"count","pieces",15/);});
test("only assigned managers or study administrators correct",()=>{assert.equal(canCorrect({isAdmin:true},log),true);assert.equal(canCorrect({memberships:[{active:true,role:"manager",location_id:"loc"}]},log),true);assert.equal(canCorrect({memberships:[{active:true,role:"recorder",location_id:"loc"}]},log),false);assert.equal(canCorrect({memberships:[{active:true,role:"manager",location_id:"other"}]},log),false);});

test("complete checklist reconstructs corrected zero quantities without fabricating legacy zeros",()=>{const a={product_id:"a",quantity:5,unit_snapshot:"lb"},b={product_id:"b",quantity:0,unit_snapshot:"count"};const original=[a,b];const log={original_product_checklist:original,waste_entries:[{product_id:"b",quantity:2,id:"e",unit_snapshot:"count"}]};assert.equal(currentChecklist(log)[0].quantity,0);assert.equal(currentChecklist(log)[1].quantity,2);assert.equal(original[0].quantity,5);assert.equal(currentChecklist({waste_entries:[]}),null);});
