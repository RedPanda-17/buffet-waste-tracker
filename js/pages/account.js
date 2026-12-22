import {t,localizeStatic} from "../i18n/locale.js?v=41";
import {displayLogin} from "../../supabase/functions/manage-users/account-identity.js?v=1";
import {getClient} from "../core/supabase-client.js";
import {getVerifiedContext} from "../core/auth.js?v=40";
import {renderNavigation} from "../components/navigation.js?v=40";
import {manageUsers} from "../services/user-service.js?v=1";
import {parseAccountLink} from "../utils/account-link.js?v=1";
localizeStatic();renderNavigation(document.querySelector("#app-navigation"),"account");
const form=document.querySelector("#account-form"),fields=document.querySelector("#account-fields"),status=document.querySelector("#account-status"),password=document.querySelector("#new-password"),confirm=document.querySelector("#confirm-password"),email=document.querySelector("#account-email");
let client,context;
const link=parseAccountLink(new URL(location.href));
// Do not persist callback tokens in history, logs, or an external navigation.
if(link.kind!=="none")history.replaceState(null,"",location.pathname);
const say=text=>status.textContent=t(text);
document.querySelector("#account-return").addEventListener("click",async()=>{
 try{if(client)await client.auth.signOut({scope:"local"});}finally{location.replace("./index.html");}
});
async function start(){
 try{
  if(link.kind==="error"){say("This link is invalid or expired. Request a new email from the study administrator.");return;}
  client=await getClient();
  let response;
  if(link.kind==="session")response=await client.auth.setSession({access_token:link.access_token,refresh_token:link.refresh_token});
  if(link.kind==="otp")response=await client.auth.verifyOtp({token_hash:link.token_hash,type:link.type});
  if(link.kind==="code")response=await client.auth.exchangeCodeForSession(link.code);
  if(response?.error||response&&!response.data.session){say("This link is invalid or expired. Request a new email from the study administrator.");return;}
  context=await getVerifiedContext(client);
  if(!context||!["active","invited","temporary"].includes(context.gate)){say("Account access restricted. Sign in again or contact the study administrator.");return;}
  if(context.gate==="active"&&!context.access.allowed){say("Your account has not been assigned to this study. Contact the study administrator.");return;}
  email.textContent=displayLogin(context.user.email);form.hidden=false;fields.disabled=false;say("Enter your new password.");
 }catch{say("Unable to verify account status.");}
}
form.addEventListener("submit",async event=>{
 event.preventDefault();if(fields.disabled||!context)return;
 if(password.value!==confirm.value){say("Passwords do not match.");return;}
 if(password.value.length<12||new TextEncoder().encode(password.value).length>72||password.value.startsWith("BWT-")){say("Choose a different password with at least 12 characters.");return;}
 fields.disabled=true;say("Saving password…");
 try{
  // Reverify current user before any operation; do not trust a cached identity after another tab signs in.
  const current=await getVerifiedContext(client);
  if(!current||current.user.id!==context.user.id||current.gate!==context.gate)throw Error("account_changed");
  if(["temporary","invited"].includes(context.gate)){
   await manageUsers(client,{action:"complete",password:password.value});
  }else{
   const {error}=await client.auth.updateUser({password:password.value});if(error)throw Error("password_rejected");
  }
  password.value="";confirm.value="";form.hidden=true;
  try{await client.auth.signOut({scope:"global"});}catch{}
  say("Password saved. Sign in with your new password.");
 }catch{password.value="";confirm.value="";fields.disabled=false;say("Password could not be confirmed. Try signing in again or contact the study administrator.");}
});
void start();
