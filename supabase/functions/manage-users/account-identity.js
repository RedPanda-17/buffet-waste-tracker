// Shared by the browser and the authenticated management function.
// Reserved non-deliverable domain: these are internal Auth identifiers, never inboxes.
export const PILOT_DOMAIN = "bwt-pilot.invalid";
export const USERNAME_PATTERN = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/;
export const USERNAME_HELP = "Use 3–48 letters, numbers, periods, hyphens or underscores. No spaces.";
export function normalizeUsername(value) {
  if (typeof value !== "string") throw Error("invalid_username");
  const username = value.trim().toLowerCase();
  if (username.length < 3 || username.length > 48 || !USERNAME_PATTERN.test(username)) throw Error("invalid_username");
  return username;
}
export function usernameEmail(value) {
  return normalizeUsername(value) + "@" + PILOT_DOMAIN;
}
export function isPilotEmail(value) {
  return typeof value === "string" && value.toLowerCase().endsWith("@" + PILOT_DOMAIN);
}
export function usernameFromEmail(value) {
  if (!isPilotEmail(value)) return null;
  try { return normalizeUsername(value.slice(0, -(PILOT_DOMAIN.length + 1))); } catch { return null; }
}
export function displayLogin(value) {
  return usernameFromEmail(value) || value || "";
}
export function loginEmail(value) {
  if (typeof value !== "string") throw Error("invalid_username");
  const trimmed = value.trim();
  // Legacy accounts retain their original email. No lookup endpoint or metadata trust.
  if (trimmed.includes("@")) return trimmed;
  return usernameEmail(trimmed);
}
