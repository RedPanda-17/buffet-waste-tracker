import test from "node:test";
import assert from "node:assert/strict";
import {calculateExternalMetrics} from "../js/utils/external-metrics.js";
const summary={logs:100,cents:150000,missing:0};
test("ratios",()=>{const r=calculateExternalMetrics(summary,{b:"5000",s:"65000",t:"120000"});assert.equal(r.perBuffet.toFixed(2),"0.30");assert.equal(r.buffetRate.toFixed(2),"2.31");assert.equal(r.totalRate.toFixed(2),"1.25");});
test("invalid and incomplete",()=>{for(const b of ["","0","3.5","-2","Infinity"])assert.equal(calculateExternalMetrics(summary,{b,s:"",t:""}).perBuffet,null);assert.equal(calculateExternalMetrics({...summary,missing:1},{b:"100",s:"500",t:"1000"}).buffetRate,null);assert.equal(calculateExternalMetrics({...summary,logs:0},{b:"100",s:"500",t:"1000"}).buffetRate,null);assert.equal(calculateExternalMetrics(summary,{b:"100",s:"500",t:"400"}).buffetRate,null);});

test("actual food usage ratio and optional input",()=>{const r=calculateExternalMetrics({logs:3,cents:42000,missing:0},{b:"1750",s:"24500",t:"32000",f:"10500"});assert.equal(r.foodRate,4);assert.equal(calculateExternalMetrics(summary,{b:"",s:"",t:"",f:""}).foodRate,null);for(const f of ["0","-5","Infinity","1.234"])assert.equal(calculateExternalMetrics(summary,{b:"",s:"",t:"",f}).foodRate,null);});
