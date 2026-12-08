// Scheduled sender: accepts only a separate high-entropy server-side token.
// No recipient, date, or location overrides are accepted from the caller.
import {buildPerformanceReport} from "../../../js/utils/performance-report.js";
import {coachingData} from "../../../js/utils/coaching-report.js";
import {summarizeCost,previousRange} from "../../../js/utils/cost-analysis.js";
import {reportModel,weeklyHtml} from "./presentation.js";
import {pdfBase64} from "./weekly-pdf.js";
import {dateRangeForPreset} from "../../../js/utils/date-presets.js";
import {weeklyText,localDate,validEmail,validLocation,constantEqual} from "./weekly.js";
const env=(key:string)=>Deno.env.get(key)||"";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
async function rows(table:string,params:Record<string,string>,url:string,key:string){
 const all:Record<string,unknown>[]=[];
 for(let start=0;start<4000;start+=200){
  const endpoint=new URL(url+"/rest/v1/"+table);
  for(const [k,v] of Object.entries(params))endpoint.searchParams.set(k,v);
  const response=await fetch(endpoint,{headers:{apikey:key,Authorization:"Bearer "+key,Range:start+"-"+(start+199)},signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error("read_failed");
  const page=await response.json();if(!Array.isArray(page))throw Error("read_failed");
  all.push(...page);if(page.length<200)return all;
 }
 throw Error("result_limit");
}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"method_not_allowed"},405);
 const expected=env("WASTE_REPORT_CRON_TOKEN"),provided=req.headers.get("x-waste-report-token")||"";
 if(expected.length<32||!constantEqual(expected,provided)){
  // Log only a classification, never credentials, lengths, request headers, or hashes.
  console.warn("weekly_report_auth_rejected: "+(!expected?"secret_missing":expected.length<32?"secret_too_short":!provided?"header_missing":"token_mismatch"));
  return json({error:"unauthorized"},401);
 }
 const url=env("SUPABASE_URL"),key=env("SUPABASE_SERVICE_ROLE_KEY"),apiKey=env("RESEND_API_KEY"),from=env("WASTE_REPORT_FROM");
 // Sender may be a bare address or the exact approved MarginRivet display name.
 const sender=from==="MarginRivet | Waste Tracker <waste@mail.marginrivet.com>"?"waste@mail.marginrivet.com":from;
 let map:Record<string,string>;
 try{map=JSON.parse(env("WASTE_REPORT_RECIPIENTS")||"{}");if(!map||typeof map!=="object"||Array.isArray(map))throw Error();}catch{return json({error:"invalid_recipient_configuration"},503);}
 const ids=Object.keys(map);
 if(!url||!key||!apiKey||!validEmail(sender)||!ids.length||ids.length>10||ids.some(id=>!validLocation(id)||!validEmail(map[id])))return json({error:"delivery_not_configured"},503);
 const mode=req.headers.get("x-waste-report-mode")||"";
 if(mode&&!["preview","test"].includes(mode))return json({error:"invalid_mode"},400);
 const preview=mode==="preview"||new URL(req.url).searchParams.get("preview")==="1";
 const test=mode==="test"&&!preview;
 // Manual sends outside Monday are limited to one demo store and an approved sender.
 if(test&&(ids.length!==1||!["onboarding@resend.dev","waste@mail.marginrivet.com"].includes(sender)))return json({error:"test_requires_single_demo_recipient_and_approved_sender"},403);
 const results:{location:string,status:string}[]=[];
 try{
  const rates=await rows("product_costs",{select:"product_id,effective_from,unit,count_label,unit_cost",order:"id"},url,key);
  // Only explicit allowlisted active locations, not all stores or user-supplied IDs.
  const locations=await rows("locations",{select:"id,name,timezone",id:"in.("+ids.join(",")+")",active:"eq.true",order:"id"},url,key);
  if(locations.length!==ids.length)return json({error:"recipient_location_mismatch"},503);
  if(test&&!String(locations[0].name).startsWith("Demo - "))return json({error:"test_requires_demo_location"},403);
  for(const loc of locations){
   const id=String(loc.id);
   try{
    const today=localDate(String(loc.timezone));
    if(!preview&&!test&&new Date(today+"T12:00:00Z").getUTCDay()!==1){results.push({location:id,status:"not_monday"});continue;}
    const range=dateRangeForPreset("last_week",today);
    if(!range)throw Error("invalid_range");
    // Native REST needs both predicates on the same field; use an and expression.
    const logs=await rows("waste_logs",{select:"id,business_date,period,traffic_observation,shortage_observation,period_factors,zero_waste,waste_entries(product_id,product_name_snapshot,category_name_snapshot,unit_snapshot,count_label_snapshot,quantity,reason_name_snapshot)",location_id:"eq."+id,and:"(business_date.gte."+range.from+",business_date.lte."+range.to+")",order:"id"},url,key);
    const report=buildPerformanceReport(logs,rates,true);
    const priorRange=previousRange(range.from,range.to);
    const priorLogs=await rows("waste_logs",{select:"business_date,period,waste_entries(product_id,product_name_snapshot,unit_snapshot,count_label_snapshot,quantity)",location_id:"eq."+id,and:"(business_date.gte."+priorRange.from+",business_date.lte."+priorRange.to+")",order:"id"},url,key);
    const model=reportModel(String(loc.name),range,coachingData(logs,rates,range,true),summarizeCost(priorLogs,rates),test);
    const html=weeklyHtml(model),pdf=pdfBase64(model);
    if(preview){results.push({location:id,status:"preview_ready"});continue;}
    // Repeated runs on the same local Monday share a provider idempotency key.
    const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+apiKey,"Content-Type":"application/json","Idempotency-Key":(test?(sender==="waste@mail.marginrivet.com"?"waste-test-marginrivet-v1-":"waste-test-pdf-v1-"):"waste-weekly-")+id+"-"+range.from},body:JSON.stringify({from,to:[map[id]],subject:(test?"TEST | ":"")+"Weekly waste summary | "+String(loc.name)+" | "+range.from+" to "+range.to,text:weeklyText(String(loc.name),range,report),html,attachments:[{filename:"weekly-waste-report-"+range.from+".pdf",content:pdf,content_type:"application/pdf"}]}),signal:AbortSignal.timeout(15000)});
    results.push({location:id,status:response.ok?"accepted":"provider_error"});
   }catch{results.push({location:id,status:"report_error"});}
  }
 }catch{return json({error:"report_read_failed"},500);}
 return json({preview,test,results},results.some(r=>r.status.endsWith("error"))?502:200);
});
