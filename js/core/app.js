import {t} from "../i18n/locale.js?v=40";
import { renderNavigation } from "../components/navigation.js?v=40";
import { getClient } from "./supabase-client.js";
import { getVerifiedContext, signOut } from "./auth.js?v=40";
import { canOpenPage,landingPage } from "../utils/access.js?v=18";

export async function initializePage(page) {
  const main = document.querySelector("#main");
  const gate = document.querySelector("#auth-gate");
  const message = document.querySelector("#gate-message");
  const login = document.querySelector("#gate-login");
  const signout = document.querySelector("#gate-signout");
  const header = document.querySelector("#app-navigation");
  let client;
  let pending = false;
  let context = null;
  function lock(reason) {
    main.hidden = true;
    gate.hidden = false;
    message.textContent = reason;
    login.hidden = false;
    signout.hidden = !client;
    renderNavigation(header, page, null);
  }
  async function logout() {
    lock(t("Signing out…"));
    try { await signOut(client); }
    catch (error) { lock(error.message); }
  }
  signout.addEventListener("click", logout);
  async function verify() {
    if (pending) return null;
    pending = true;
    try {
      context = await getVerifiedContext(client);
      if (!context) {
        lock(t("You need to sign in."));
        location.replace("./index.html");
        return null;
      }
      if (["invited","temporary"].includes(context.gate)) {
        lock(t("Password setup required."));location.replace("./account.html");return null;
      }
      if(context.gate!=="active"){lock(t("Account access restricted. Sign in again or contact the study administrator."));return null;}
      if (!canOpenPage(context.access, page)) {
        lock(context.access.allowed ? t("This page is not available to your role.") : t("Your account has not been assigned to this study. Contact the study administrator."));
        if(context.access.allowed&&landingPage(context.access)==="record"){location.replace("./record.html");return null;}
        if (context.access.allowed) renderNavigation(header, page, context, logout);
        return null;
      }
      renderNavigation(header, page, context, logout);
      gate.hidden = true;
      main.hidden = false;
      return context;
    } catch (error) {
      lock(error.message || t("Unable to verify access."));
      return null;
    } finally { pending = false; }
  }
  try {
    client = await getClient();
    client.auth.onAuthStateChange(event => {
      if (event === "SIGNED_OUT") {
        context = null;
        lock(t("You have been signed out."));
        location.replace("./index.html");
      }
    });
    // Recheck privileges when returning to a tab or restoring a cached page.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") void verify();
    });
    window.addEventListener("pageshow", event => { if (event.persisted) void verify(); });
    return await verify();
  } catch (error) {
    lock(error.message || t("Application connection unavailable."));
    return null;
  }
}
