// Management is restricted to existing, verified study administrators.
// The ONLY non-admin operation sets the caller's own pending password.
import {createClient} from "npm:@supabase/supabase-js@2.120.0";
import {UUID,nameValue,emailValue,assignmentsValue,targetValue,passwordValue,temporaryPassword,legacyStatus} from "./validation.js";
import {usernameEmail,usernameFromEmail,isPilotEmail,displayLogin} from "./account-identity.js";
const env=(key:string)=>Deno.env.get(key)||"";
// The pilot uses temporary credentials. Only enable email flows after SMTP is configured and tested.
const emailSetupEnabled=env("ACCOUNT_EMAIL_ENABLED")==="true";
const origin="https://redpanda-17.github.io";
const redirect=origin+"/buffet-waste-tracker/account.html";
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
const fail=(code:string,status=400)=>json({error:code},status);
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
function check(result:any,code="operation_failed"){if(result.error)throw Error(code);return result.data;}
function displayName(user:any){
 const name=user.user_metadata?.full_name;
 return typeof name==="string"&&name.trim()?name.trim().slice(0,120):String(displayLogin(user.email)||"Unnamed user").slice(0,120);
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return fail("method_not_allowed",405);
 if(req.headers.get("origin")&&req.headers.get("origin")!==origin)return fail("forbidden",403);
 const token=req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
 if(!token)return fail("unauthorized",401);
 const url=env("SUPABASE_URL"),anon=env("SUPABASE_ANON_KEY"),secret=env("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!secret)return fail("configuration_required",503);
 const caller=createClient(url,anon,{...options,global:{headers:{Authorization:"Bearer "+token}}});
 const server=createClient(url,secret,options);
 try{
  const verified=await caller.auth.getUser(token);
  const actor=verified.data?.user;
  if(verified.error||!actor||actor.is_anonymous||!actor.email_confirmed_at)return fail("unauthorized",401);
  // Auth has verified the JWT; require a real session claim as well. The gate checks it in auth.sessions.
  const tokenPayload=JSON.parse(atob(token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));
  if(!UUID.test(tokenPayload.session_id||""))return fail("unauthorized",401);
  const gate=check(await caller.rpc("account_gate"),"access_unavailable");
  const raw=await req.text();if(raw.length>24000)return fail("invalid_request",413);
  let b:any;try{b=JSON.parse(raw);}catch{return fail("invalid_request");}
  if(!b||typeof b!=="object"||Array.isArray(b))return fail("invalid_request");
  const profile=async(id:string)=>check(await server.from("account_profiles").select("*").eq("user_id",id).maybeSingle());
  const apply=async(id:string,revision:number,action:string,name:string|null,status:string|null,assignments:any=null)=>{
   const result=await server.rpc("apply_account_change",{p_actor:actor.id,p_target:id,p_revision:revision,p_action:action,p_name:name,p_status:status,p_assignments:assignments});
   if(result.error)throw Error(result.error.code==="40001"?"account_changed":"operation_failed");
   return result.data as number;
  };
  if(b.action==="complete"){
   if(!["invited","temporary"].includes(gate))return fail("forbidden",403);
   const password=passwordValue(b.password);
   const p=await profile(actor.id);
   if(!p||p.status!==gate)return fail("account_changed",409);
   // Use the verified caller's own Auth endpoint, not an arbitrary target.
   // A direct Auth password update cannot clear the DB setup restriction.
   const result=await fetch(url+"/auth/v1/user",{method:"PUT",headers:{apikey:anon,Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({password}),signal:AbortSignal.timeout(15000)});
   if(!result.ok)return fail("password_rejected");
   await apply(actor.id,p.revision,"complete",null,null);
   // Cutoff in account_gate rejects ALL prior sessions, including this one.
   return json({ok:true});
  }
  if(gate!=="active")return fail("forbidden",403);
  const admin=check(await caller.from("study_admins").select("user_id").eq("user_id",actor.id).maybeSingle(),"access_unavailable");
  if(admin?.user_id!==actor.id)return fail("forbidden",403);
  if(b.action==="list"){
   // Explicit pilot bounds; never silently truncate.
   const {users}=check(await server.auth.admin.listUsers({page:1,perPage:501}));
   if(users.length>500)return fail("account_limit",409);
   const [profiles,admins,memberships]=await Promise.all([
    server.from("account_profiles").select("*").range(0,500),
    server.from("study_admins").select("user_id").range(0,500),
    server.from("location_memberships").select("user_id,location_id,role,active").range(0,999)
   ]).then(results=>results.map(r=>check(r)));
   if(profiles.length>500||admins.length>500||memberships.length>=1000)return fail("account_limit",409);
   const list=users.map((u:any)=>{
    const p=profiles.find((x:any)=>x.user_id===u.id),protectedAdmin=admins.some((x:any)=>x.user_id===u.id);
    return {id:u.id,email:isPilotEmail(u.email)?"":u.email||"",username:usernameFromEmail(u.email),name:p?.display_name||displayName(u),status:p?.status||legacyStatus(u),revision:p?.revision||0,protected_admin:protectedAdmin,assignments:memberships.filter((m:any)=>m.user_id===u.id&&m.active).map((m:any)=>({location_id:m.location_id,role:m.role})),last_sign_in_at:u.last_sign_in_at||null};
   });
   return json({users:list,email_setup_enabled:emailSetupEnabled});
  }
  async function validateLocations(assignments:any[]){
   if(!assignments.length)return;
   const locations=check(await server.from("locations").select("id").in("id",assignments.map(x=>x.location_id)));
   if(locations.length!==assignments.length)throw Error("invalid_assignments");
  }
  if(b.action==="create"){
   const name=nameValue(b.name),assignments=assignmentsValue(b.assignments,true);
   // New pilot accounts use usernames. Retain legacy email creation for older clients.
   const usingUsername=b.username!==undefined;
   if(usingUsername&&b.email!==undefined)return fail("invalid_username");
   const email=usingUsername?usernameEmail(b.username):emailValue(b.email);
   if(!usingUsername&&isPilotEmail(email))return fail("invalid_username");
   if(!["invite","temporary"].includes(b.method))return fail("invalid_method");
   if(b.method==="invite"&&usingUsername)return fail("email_not_configured",409);
   if(b.method==="invite"&&!emailSetupEnabled)return fail("email_not_configured",409);
   // Refuse duplicate identities before sending mail or changing assignments.
   const existing=check(await server.auth.admin.listUsers({page:1,perPage:501}));
   if(existing.users.length>=500||(existing.total??0)>=500)return fail("account_limit",409);
   if(existing.users.some((u:any)=>u.email?.toLowerCase()===email))return fail(usingUsername?"username_taken":"create_failed",409);
   await validateLocations(assignments);
   const locs=check(await server.from("locations").select("id").in("id",assignments.map(x=>x.location_id)).eq("active",true));
   if(locs.length!==assignments.length)return fail("invalid_assignments");
   let user:any,password:string|undefined;
   if(b.method==="invite"){
    const r=await server.auth.admin.inviteUserByEmail(email,{redirectTo:redirect,data:{full_name:name}});
    if(r.error||!r.data.user)return fail("invite_failed");user=r.data.user;
   }else{
    password=temporaryPassword();
    const r=await server.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name:name}});
    if(r.error||!r.data.user)return fail(usingUsername&&["email_exists","user_already_exists"].includes(r.error?.code||"")?"username_taken":"create_failed");user=r.data.user;
   }
   // If the Auth account was created but this write fails it has NO data access.
   // Never delete the identity; an admin can find it and finish setup or reissue credentials.
   try{await apply(user.id,0,"create",name,b.method==="invite"?"invited":"temporary",assignments);}
   catch{return fail("created_assignment_failed",409);}
   return json({ok:true,login:displayLogin(email),...(password?{temporary_password:password}:{})});
  }
  const id=targetValue(b);
  if(id===actor.id)return fail("protected_admin",403);
  const protectedRow=check(await server.from("study_admins").select("user_id").eq("user_id",id).maybeSingle());
  if(protectedRow)return fail("protected_admin",403);
  const target=check(await server.auth.admin.getUserById(id),"account_not_found").user;
  if(!target||!UUID.test(target.id)||target.is_anonymous)return fail("account_not_found",404);
  const p=await profile(id),revision=p?.revision||0,status=p?.status||legacyStatus(target);
  if(revision!==b.revision)return fail("account_changed",409);
  const name=p?.display_name||displayName(target);
  if(b.action==="audit"){
   const entries=check(await server.from("account_audit").select("actor_id,action,created_at,previous_values,new_values").eq("target_id",id).order("created_at",{ascending:false}).limit(50));
   return json({entries});
  }
  if(b.action==="edit"){
   const assignments=assignmentsValue(b.assignments);
   await validateLocations(assignments);
   await apply(id,revision,"edit",nameValue(b.name),status,assignments);
   return json({ok:true});
  }
  if(b.action==="deactivate"){
   await apply(id,revision,"deactivate",name,null);
   // State is already blocked even if the Auth ban fails.
   const banned=await server.auth.admin.updateUserById(id,{ban_duration:"876000h"});
   return banned.error?fail("blocked_ban_failed",409):json({ok:true});
  }
  if(b.action==="temporary"){
   // Lock first, then issue a fresh credential. Failure leaves access blocked.
   const locked=await apply(id,revision,"deactivate",name,null);
   const password=temporaryPassword();
   const updated=await server.auth.admin.updateUserById(id,{password,ban_duration:"none",email_confirm:true});
   if(updated.error)return fail("blocked_password_failed",409);
   await apply(id,locked,"temporary",null,null);
   return json({ok:true,login:displayLogin(target.email),temporary_password:password});
  }
  if(b.action==="email_reset"){
   if(!emailSetupEnabled||isPilotEmail(target.email))return fail("email_not_configured",409);
   if(status==="inactive"||!target.email)return fail("inactive_account",409);
   // Existing unconfirmed invitees get another invitation, confirmed users a recovery email.
   const sent=target.email_confirmed_at
    ?await server.auth.resetPasswordForEmail(target.email,{redirectTo:redirect})
    :await server.auth.admin.inviteUserByEmail(target.email,{redirectTo:redirect});
   if(sent.error)return fail("email_failed");
   await apply(id,revision,"email_reset",name,status);
   return json({ok:true});
  }
  return fail("invalid_action");
 }catch(error){
  const code=error instanceof Error?error.message:"operation_failed";
  const safe=["invalid_username","invalid_name","invalid_email","invalid_assignments","invalid_target","invalid_password","account_changed","access_unavailable","operation_failed","account_not_found"];
  return fail(safe.includes(code)?code:"operation_failed",code==="account_changed"?409:400);
 }
});
