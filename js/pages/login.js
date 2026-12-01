import { getClient } from "../core/supabase-client.js";
import { signIn } from "../core/auth.js";
import { renderNavigation } from "../components/navigation.js";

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
  status.textContent = "Signing in…";
  try {
    await signIn(email.value, password.value);
    password.value = "";
    location.replace("./dashboard.html");
  } catch (error) {
    password.value = "";
    status.textContent = error.message || "Unable to sign in.";
    fields.disabled = false;
    password.focus();
  }
});

async function start() {
  try {
    const client = await getClient();
    const { data, error } = await client.auth.getSession();
    if (!error && data.session) {
      location.replace("./dashboard.html");
      return;
    }
    status.textContent = "Enter your study account credentials.";
    fields.disabled = false;
  } catch (error) {
    status.textContent = error.message || "Application connection unavailable.";
  }
}
void start();
