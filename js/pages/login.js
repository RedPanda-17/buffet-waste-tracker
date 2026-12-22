import {t,localizeStatic} from "../i18n/locale.js?v=41";
import { getClient } from "../core/supabase-client.js";
import { signIn,getVerifiedContext } from "../core/auth.js?v=41";
import { renderNavigation } from "../components/navigation.js?v=40";

import {landingPage} from "../utils/access.js?v=18";
localizeStatic();
async function goHome(client){
 const ctx=await getVerifiedContext(client);if(!ctx)throw new Error(t("Unable to verify sign-in."));
 if(["invited","temporary"].includes(ctx.gate)){location.replace("./account.html");return;}
 if(ctx.gate!=="active"||!ctx.access.allowed){await client.auth.signOut({scope:"local"});throw new Error(t("Account access restricted. Sign in again or contact the study administrator."));}
 location.replace("./"+landingPage(ctx.access)+".html");
}
const form = document.querySelector("#login-form");
const fields = document.querySelector("#login-fields");
const email = document.querySelector("#email");
const password = document.querySelector("#password");
const status = document.querySelector("#login-status");
renderNavigation(document.querySelector("#app-navigation"), "index");

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (fields.disabled) return;
  fields.disabled = true;
  status.textContent = t("Signing in…");
  try {
    const client=await signIn(email.value, password.value);
    password.value = "";
    await goHome(client);
  } catch (error) {
    password.value = "";
    status.textContent = error.message || t("Unable to sign in.");
    fields.disabled = false;
    password.focus();
  }
});

async function start() {
  // Supabase may fall back to the configured site URL. Forward only Auth callback URLs.
  const hash=new URLSearchParams(location.hash.slice(1)),query=new URLSearchParams(location.search);
  if(hash.has("access_token")||hash.has("error")||query.has("token_hash")||query.has("code")||query.has("error")){
    location.replace("./account.html"+location.search+location.hash);return;
  }
  try {
    const client = await getClient();
    const { data, error } = await client.auth.getSession();
    if (!error && data.session) {
      await goHome(client);
      return;
    }
    status.textContent = t("Enter your study account credentials.");
    fields.disabled = false;
  } catch (error) {
    status.textContent = error.message || t("Application connection unavailable.");
    fields.disabled=false;
  }
}
void start();
