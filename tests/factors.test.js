import test from "node:test";
import assert from "node:assert/strict";
import {summarizeFactors,factorText} from "../js/utils/factors.js";
test("factors count once per assessed period and exclude unknown and legacy",()=>{
 const a={id:"a",name:"Overproduction"},b={id:"b",name:"Holding time exceeded"},u={id:"u",name:"Unknown"};
 const s=summarizeFactors([{period_factors:[a,b,a]},{period_factors:[a]},{period_factors:[]},{period_factors:[u]},{period_factors:null}]);
 assert.equal(s.assessed,3);assert.equal(s.none,1);assert.equal(s.unknown,1);assert.equal(s.legacy,1);assert.deepEqual(s.factors.map(f=>f.value),[2,1]);assert.equal(factorText(null),"Not collected (legacy record)");
});