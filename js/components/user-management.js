import {t,language} from "../i18n/locale.js?v=41";
import {normalizeUsername,USERNAME_HELP} from "../../supabase/functions/manage-users/account-identity.js?v=1";
import {manageUsers} from "../services/user-service.js?v=1";
const statusText={active:"Active",invited:"Invited",temporary:"Password change required",inactive:"Inactive"};
const errors={invalid_username:USERNAME_HELP,username_taken:"That username is already in use. Choose another.",email_not_configured:"Email setup is not configured. Issue a temporary password instead.",invalid_name:"Enter a valid name.",invalid_email:"Enter a valid email address.",invalid_assignments:"Choose valid restaurant assignments.",invalid_password:"Choose a different password with at least 12 characters.",account_changed:"This account changed. Reload the list before trying again.",protected_admin:"Study administrators are managed separately.",invite_failed:"Invitation could not be sent. Check Auth email configuration and reload the list.",create_failed:"Account could not be created. Check whether the username already exists.",created_assignment_failed:"An account may have been created without access. Reload the list and finish its setup or issue a new temporary password.",blocked_ban_failed:"Application access is blocked, but the sign-in ban could not be confirmed. Retry deactivation.",blocked_password_failed:"Application access is blocked, but the temporary password could not be issued. Retry.",email_failed:"Email could not be sent. Check email delivery settings or try again later.",account_limit:"Pilot account limit reached. Contact the administrator.",inactive_account:"Reactivate the account before sending a password reset.",operation_failed:"The operation could not be confirmed. Reload the list before retrying.",forbidden:"Administrator access could not be verified. Sign in again."};
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
function button(text,fn,cls="button"){const node=el("button",t(text),cls);node.type="button";node.addEventListener("click",fn);return node;}
function label(text,control){const node=el("label",t(text));node.append(control);return node;}
function field(type,value="",max=254){const node=el("input");node.type=type;node.value=value;node.maxLength=max;return node;}
function select(options,value){const node=el("select");for(const [key,title] of options)node.add(new Option(t(title),key));node.value=value;return node;}
const actionText={create:"Account created",edit:"Account details updated",deactivate:"Account deactivated",temporary:"Temporary password issued",invited:"Invitation issued",complete:"Password setup completed",email_reset:"Setup or reset email requested"};
export function createUserManagement(root,client,locations){
 let users=[],busy=false,loaded=false,editing=null,emailSetupEnabled=false;
 const heading=el("div",undefined,"settings-heading");
 const introduction=el("div");introduction.append(el("h2",t("User Management")),el("p",t("Create accounts and manage restaurant access."),"muted"));
 const create=button("Create user",()=>open(null),"button primary"),reload=button("Refresh",()=>load());
 heading.append(introduction,create,reload);
 const notice=el("p","","notice");notice.setAttribute("role","status");notice.setAttribute("aria-live","polite");
 const credential=el("div",undefined,"panel user-credential");credential.hidden=true;
 const search=field("search");search.placeholder=t("Search users");search.setAttribute("aria-label",t("Search users"));
 const statusFilter=select([["all","All users"],["active","Active"],["invited","Invited"],["temporary","Password change required"],["inactive","Inactive"]],"all");
 statusFilter.setAttribute("aria-label",t("Filter by account status"));
 const filters=el("div",undefined,"user-filters");filters.append(search,statusFilter);
 const list=el("div",undefined,"user-list"),editor=el("section",undefined,"panel user-editor"),activity=el("section",undefined,"panel");editor.hidden=true;activity.hidden=true;
 root.replaceChildren(heading,notice,credential,filters,list,editor,activity);
 const say=(message,error=false)=>{notice.textContent=t(message);notice.dataset.error=String(error);};
 function clearCredential(){credential.replaceChildren();credential.hidden=true;}
 function reveal(password,login){
  clearCredential();const value=field("text",password,72);value.readOnly=true;value.autocomplete="off";
  credential.append(el("h3",t("Temporary password")),el("p",t("Share this password securely. It is shown only once and must be changed at first sign-in.")));
  if(login)credential.append(el("p",t("Sign-in name")+": "+login));
  credential.append(value,button("Copy password",async()=>{try{await navigator.clipboard.writeText(value.value);say("Password copied.");}catch{value.select();say("Select and copy the password manually.");}}),button("Dismiss",clearCredential));credential.hidden=false;credential.scrollIntoView({block:"nearest"});
 }
 function disable(value){busy=value;for(const node of root.querySelectorAll("button,input,select"))node.disabled=value;create.disabled=value||!loaded;}
 async function load(){
  if(busy)return;disable(true);say("Loading users…");
  try{const data=await manageUsers(client,{action:"list"});users=data.users;emailSetupEnabled=data.email_setup_enabled===true;loaded=true;render();say("User accounts loaded.");}
  catch(error){loaded=false;users=[];render();say(errors[error.message]||errors.operation_failed,true);}
  finally{disable(false);}
 }
 function target(u){return {user_id:u.id,revision:u.revision};}
 async function perform(body,confirmText=null){
  if(busy||confirmText&&!window.confirm(t(confirmText)))return;
  clearCredential();disable(true);say("Saving account…");
  try{
   const response=await manageUsers(client,body);
   if(response.temporary_password)reveal(response.temporary_password,response.login||body.username||users.find(u=>u.id===body.user_id)?.username||users.find(u=>u.id===body.user_id)?.email);
   close();activity.hidden=true;
   try{const data=await manageUsers(client,{action:"list"});users=data.users;emailSetupEnabled=data.email_setup_enabled===true;render();say("Account operation completed.");}
   catch{say("Saved, but the list could not refresh. Reload the page.",true);}
  }catch(error){say(errors[error.message]||errors.operation_failed,true);}
  finally{disable(false);}
 }
 function render(){
  list.replaceChildren();const query=search.value.trim().toLowerCase();
  const rows=users.filter(u=>(statusFilter.value==="all"||statusFilter.value===u.status)&&[u.name,u.username,u.email,...u.assignments.map(a=>locations.find(l=>l.id===a.location_id)?.name||"")].join(" ").toLowerCase().includes(query)).sort((a,b)=>Number(b.protected_admin)-Number(a.protected_admin)||a.name.localeCompare(b.name));
  if(!rows.length){list.append(el("p",t("No matching accounts."),"empty"));return;}
  for(const u of rows){
   const card=el("article",undefined,"user-card");const title=el("div",undefined,"user-card-heading");
   const identity=el("div");identity.append(el("strong",u.name),el("p",u.username||u.email,"muted"));
   title.append(identity,el("span",t(u.protected_admin?"Study administrator":statusText[u.status]||"Unknown"),"status-pill"+(u.status==="inactive"?" inactive":"")));
   const assignments=el("p",u.protected_admin?t("All locations"):u.assignments.map(a=>(locations.find(l=>l.id===a.location_id)?.name||t("Unknown location"))+" · "+t(a.role==="manager"?"Manager":"Recorder")).join(" / ")||t("No assigned restaurants"),"user-assignments");
   card.append(title,assignments);
   if(!u.protected_admin){
    const controls=el("div",undefined,"editor-actions");
    controls.append(button("Manage",()=>open(u)),button("Activity",()=>audit(u)));
    card.append(controls);
   }
   list.append(card);
  }
 }
 function close(){editor.hidden=true;editor.replaceChildren();editing=null;}
 function open(u){
  if(busy)return;clearCredential();activity.hidden=true;editing=u;editor.replaceChildren();
  editor.append(el("h3",t(u?"Manage account":"Create user")));
  const form=el("form");form.method="post";
  const name=field("text",u?.name||"",120);name.required=true;name.autocomplete="off";form.append(label("Full name",name));
  let username;
  if(u){form.append(el("p",u.username||u.email,"muted"));}
  else{username=field("text","",48);username.required=true;username.autocomplete="off";username.autocapitalize="none";username.spellcheck=false;username.placeholder="orangecity.manager";form.append(label("Username",username),el("p",t(USERNAME_HELP),"muted"));}
  const assignmentGroup=el("fieldset");assignmentGroup.className="user-assignment-grid";assignmentGroup.append(el("legend",t("Restaurant permissions")));
  const controls=[];
  for(const loc of locations.filter(l=>l.active||u?.assignments.some(a=>a.location_id===l.id)).sort((a,b)=>a.name.localeCompare(b.name))){
   const selected=u?.assignments.find(a=>a.location_id===loc.id)?.role||"";
   const s=select([["","No access"],["recorder","Recorder"],["manager","Manager"]],selected);assignmentGroup.append(label(loc.name+(loc.active?"":t(" (inactive)")),s));controls.push([loc.id,s]);
  }
  form.append(assignmentGroup);
  const actions=el("div",undefined,"editor-actions");const save=el("button",t(u?"Save changes":"Create account"),"button primary");save.type="submit";
  actions.append(save,button("Cancel",close));form.append(actions);
  form.addEventListener("submit",event=>{
   event.preventDefault();const assignments=controls.filter(([,s])=>s.value).map(([location_id,s])=>({location_id,role:s.value}));
   if(!u&&!assignments.length){say("Assign at least one restaurant.",true);return;}
   let normalized;
   if(!u){try{normalized=normalizeUsername(username.value);}catch{say(USERNAME_HELP,true);username.focus();return;}}
   const body=u?{action:"edit",...target(u),name:name.value.trim(),assignments}:{action:"create",name:name.value.trim(),username:normalized,method:"temporary",assignments};
   void perform(body);
  });
  editor.append(form);
  if(u){
   const security=el("div",undefined,"user-security");security.append(el("h3",t("Account security")));
   const securityActions=el("div",undefined,"editor-actions");
   if(u.status!=="inactive"){if(emailSetupEnabled&&!u.username)securityActions.append(button(u.status==="invited"?"Resend invitation / setup email":"Send password reset",()=>perform({action:"email_reset",...target(u)},"Send a password setup or reset email to this user?")));securityActions.append(button("Issue temporary password",()=>perform({action:"temporary",...target(u)},"Replace the current password and require a new sign-in?")),button("Deactivate account",()=>perform({action:"deactivate",...target(u)},"Deactivate this account and block restaurant access?")));}
   else securityActions.append(button("Reactivate with temporary password",()=>perform({action:"temporary",...target(u)},"Reactivate this account with a new temporary password?")),button("Retry deactivation",()=>perform({action:"deactivate",...target(u)},"Deactivate this account and block restaurant access?")));
   security.append(securityActions);editor.append(security);
  }
  editor.hidden=false;editor.scrollIntoView({block:"nearest"});name.focus();
 }
 async function audit(u){
  if(busy)return;clearCredential();close();activity.replaceChildren(el("h3",t("Account activity")+" · "+u.name));activity.hidden=false;disable(true);say("Loading account activity…");
  try{const data=await manageUsers(client,{action:"audit",...target(u)});if(!data.entries.length)activity.append(el("p",t("No account changes recorded yet."),"muted"));
   for(const entry of data.entries){
    const row=el("div",undefined,"user-audit-row");
    const actor=users.find(x=>x.id===entry.actor_id);row.append(el("strong",t(actionText[entry.action]||entry.action)),el("p",new Date(entry.created_at).toLocaleString(language==="es"?"es-US":"en-US")+" · "+(actor?.name||t("Former account")),"muted"));
    if(entry.action==="edit"||entry.action==="create"){
     const details=el("p",(entry.new_values?.assignments||[]).filter(a=>a.active).map(a=>(locations.find(l=>l.id===a.location_id)?.name||t("Unknown location"))+" · "+t(a.role==="manager"?"Manager":"Recorder")).join(" / ")||t("No assigned restaurants"));row.append(details);
    }
    activity.append(row);
   }say("Account activity loaded.");activity.scrollIntoView({block:"nearest"});
  }catch(error){say(errors[error.message]||errors.operation_failed,true);}finally{disable(false);}
 }
 search.addEventListener("input",render);statusFilter.addEventListener("change",render);
 root.addEventListener("keydown",e=>{if(e.key==="Escape"&&!busy)close();});
 create.disabled=true;
 return {show:()=>{if(!loaded)void load();},isBusy:()=>busy,leave:()=>{clearCredential();close();activity.hidden=true;},hasEditor:()=>!editor.hidden};
}
