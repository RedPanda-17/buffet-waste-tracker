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

export async function signIn(email, password) {
  const client = await getClient();
  const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error("Sign-in failed. Check your email and password or contact the study administrator.");
  return client;
}

export async function signOut(client) {
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) throw new Error("Sign-out could not be completed. Try again.");
  location.replace("./index.html");
}
