// Browser-safe project configuration. Only a publishable API key belongs here.
export const SUPABASE_URL = "https://naeqwzjnanypxneacmzg.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_6BUtuQagfgXBvvJsU5qHqA_xFLc7RZx";
export const SDK_URL = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm";
export function isConfigured() {
  return SUPABASE_PUBLISHABLE_KEY.startsWith("sb_publishable_");
}
