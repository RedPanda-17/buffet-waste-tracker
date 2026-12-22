import {loginEmail} from "../../supabase/functions/manage-users/account-identity.js?v=1";
import {t} from "../i18n/locale.js?v=41";
import { getClient } from "./supabase-client.js";
import { loadAccess } from "../services/access-service.js";

export async function getVerifiedContext(client) {
  const sessionResult = await client.auth.getSession();
  if (sessionResult.error) throw new Error("Unable to check the current session.");
  if (!sessionResult.data.session) return null;
  // Never authorize using a locally cached session or editable user metadata.
  const result = await client.auth.getUser();
  if (result.error || !result.data.user) throw new Error("Unable to verify your sign-in. Sign out and try again.");
  const user = result.data.user;
  const {data:gate,error:gateError}=await client.rpc("account_gate");
  if(gateError||!["active","invited","temporary","inactive","signin_required"].includes(gate))throw new Error("Unable to verify account status.");
  const access=gate==="active"?await loadAccess(client,user.id):{allowed:false,isAdmin:false,memberships:[]};
  return {user,access,gate};
}

export async function signIn(identifier, password) {
  const client = await getClient();
  let email;
  try { email=loginEmail(identifier); } catch { throw new Error(t("Sign-in failed. Check your username or email and password.")); }
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(t("Sign-in failed. Check your username or email and password."));
  return client;
}

export async function signOut(client) {
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) throw new Error("Sign-out could not be completed. Try again.");
  location.replace("./index.html");
}
