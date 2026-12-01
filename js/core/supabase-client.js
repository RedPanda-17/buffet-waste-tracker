import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SDK_URL, isConfigured } from "./config.js";

let clientPromise;
export function getClient() {
  if (!isConfigured()) return Promise.reject(new Error("Application connection is not configured. Contact the study administrator."));
  if (!clientPromise) {
    clientPromise = import(SDK_URL).then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "buffet-waste-tracker-auth-v1" }
    })).catch(error => { clientPromise = undefined; throw error; });
  }
  return clientPromise;
}
