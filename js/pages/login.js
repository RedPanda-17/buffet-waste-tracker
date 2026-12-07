import {t,localizeStatic} from "../i18n/locale.js?v=29";
import { getClient } from "../core/supabase-client.js";
import { signIn,getVerifiedContext } from "../core/auth.js";
import { renderNavigation } from "../components/navigation.js?v=33";

import {landingPage} from "../utils/access.js?v=18";
localizeStatic();
async function goHome(client){const ctx=await getVerifiedContext(client);if(!ctx)throw new Error("Unable to verify sign-in.");location.replace("./"+landingPage(ctx.access)+".html");}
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
  }
}
void start();
