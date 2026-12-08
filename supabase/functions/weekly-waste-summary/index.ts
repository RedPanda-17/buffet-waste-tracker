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
const cors={"Access-Control-Allow-Origin":"https://redpanda-17.github.io","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type, x-waste-report-mode","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
async function rows(table:string,params:Record<string,string>,url:string,key:string,bearer=key){
 const all:Record<string,unknown>[]=[];
 for(let start=0;start<4000;start+=200){
  const endpoint=new URL(url+"/rest/v1/"+table);
  for(const [k,v] of Object.entries(params))endpoint.searchParams.set(k,v);
  const response=await fetch(endpoint,{headers:{apikey:key,Authorization:"Bearer "+bearer,Range:start+"-"+(start+199)},signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error("read_failed");
  const page=await response.json();if(!Array.isArray(page))throw Error("read_failed");
  all.push(...page);if(page.length<200)return all;
 }
 throw Error("result_limit");
}
function recipients(raw:unknown):string[]{
 if(typeof raw!=="string"||!raw)return [];
 const values=raw.split(",");
 if(values.length>3||values.some(x=>!validEmail(x))||new Set(values.map(x=>x.toLowerCase())).size!==values.length)throw Error("invalid_recipient_configuration");
 return values;
}
async function verifyAdmin(req:Request,url:string):Promise<boolean>{
 const token=(req.headers.get("authorization")||"").match(/^Bearer (\S+)$/i)?.[1];
 const anon=env("SUPABASE_ANON_KEY");
 if(!token||!anon)return false;
 try{
  const response=await fetch(url+"/auth/v1/user",{headers:{apikey:anon,Authorization:"Bearer "+token},signal:AbortSignal.timeout(10000)});
  if(!response.ok)return false;
  const user=await response.json();
  if(!validLocation(user.id))return false;
  const admins=await rows("study_admins",{select:"user_id",user_id:"eq."+user.id},url,anon,token);
  return admins.length===1&&admins[0].user_id===user.id;
 }catch{return false;}
}
async function reserveTest(location:string,url:string,key:string){
 const response=await fetch(url+"/rest/v1/rpc/reserve_weekly_report_test",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({p_location:location}),signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("rate_limit_unavailable");
 return (await response.json())===true;
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return json({error:"method_not_allowed"},405);
 const mode=req.headers.get("x-waste-report-mode")||"";
 const adminTest=mode==="admin-test";
 const url=env("SUPABASE_URL"),key=env("SUPABASE_SERVICE_ROLE_KEY"),apiKey=env("RESEND_API_KEY"),from=env("WASTE_REPORT_FROM");
 let requestedLocation="";
 if(adminTest){
  if(!url||!await verifyAdmin(req,url))return json({error:"forbidden"},403);
  try{const body=await req.json();if(!body||Object.keys(body).length!==1||!validLocation(body.location_id))throw Error();requestedLocation=body.location_id;}catch{return json({error:"invalid_location"},400);}
 }else{
  const expected=env("WASTE_REPORT_CRON_TOKEN"),provided=req.headers.get("x-waste-report-token")||"";
  if(expected.length<32||!constantEqual(expected,provided)){
   console.warn("weekly_report_auth_rejected: "+(!expected?"secret_missing":expected.length<32?"secret_too_short":!provided?"header_missing":"token_mismatch"));
   return json({error:"unauthorized"},401);
  }
  if(mode&&!["preview","test"].includes(mode))return json({error:"invalid_mode"},400);
 }
 const sender=from==="MarginRivet | Waste Tracker <waste@mail.marginrivet.com>"?"waste@mail.marginrivet.com":from;
 if(!url||!key||!apiKey||!validEmail(sender))return json({error:"delivery_not_configured"},503);
 const preview=!adminTest&&(mode==="preview"||new URL(req.url).searchParams.get("preview")==="1");
 const test=adminTest||mode==="test"&&!preview;
 if(test&&!["onboarding@resend.dev","waste@mail.marginrivet.com"].includes(sender))return json({error:"test_requires_approved_sender"},403);
 const results:{location:string,status:string}[]=[];
 try{
  // The database is the only recipient source. An unchecked or absent setting never sends.
  const settings=await rows("weekly_report_settings",{select:"location_id,enabled,recipients",order:"location_id",...(adminTest?{location_id:"eq."+requestedLocation}:{enabled:"eq.true"})},url,key);
  const map:Record<string,string[]>={};
  for(const setting of settings){const id=String(setting.location_id);if(!validLocation(id))throw Error("invalid_location");map[id]=recipients(setting.recipients);if(!map[id].length)return json({error:"delivery_not_configured"},503);}
  const ids=Object.keys(map);
  if(test&&ids.length!==1)return json({error:"test_requires_single_demo_location_with_saved_recipient"},403);
  if(ids.length>10)return json({error:"too_many_reporting_locations"},503);
  if(!ids.length)return json({preview,test,results});
  const locations=await rows("locations",{select:"id,name,timezone",id:"in.("+ids.join(",")+")",active:"eq.true",order:"id"},url,key);
  if(test&&(locations.length!==1||!String(locations[0].name).startsWith("Demo - ")))return json({error:"test_requires_active_demo_location"},403);
  if(test&&!await reserveTest(String(locations[0].id),url,key))return json({error:"test_rate_limited"},429);
  if(!locations.length)return json({preview,test,results});
  const rates=await rows("product_costs",{select:"product_id,effective_from,unit,count_label,unit_cost",order:"id"},url,key);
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
    const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+apiKey,"Content-Type":"application/json","Idempotency-Key":test?"waste-test-"+crypto.randomUUID():"waste-weekly-"+id+"-"+range.from},body:JSON.stringify({from,to:map[id],subject:(test?"TEST | ":"")+"Weekly waste summary | "+String(loc.name)+" | "+range.from+" to "+range.to,text:weeklyText(String(loc.name),range,report),html,attachments:[{filename:"weekly-waste-report-"+range.from+".pdf",content:pdf,content_type:"application/pdf"}]}),signal:AbortSignal.timeout(15000)});
    results.push({location:id,status:response.ok?"accepted":"provider_error"});
   }catch{results.push({location:id,status:"report_error"});}
  }
 }catch{return json({error:"report_read_failed"},500);}
 return json({preview,test,results},results.some(r=>r.status.endsWith("error"))?502:200);
});
