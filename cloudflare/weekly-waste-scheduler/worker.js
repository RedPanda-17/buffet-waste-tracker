// Server-side Cloudflare Worker. No public route sends email.
const endpoint = "https://naeqwzjnanypxneacmzg.supabase.co/functions/v1/weekly-waste-summary";
const previewCron = "*/15 * * * *";
const weeklyCrons = ["5 14 * * MON", "5 15 * * MON"];

export function modeForEvent(cron, scheduledTime, env = {}) {
  const normalized = cron.trim().toUpperCase().replace(/\s+/g, " ").replace(/ 1$/, " MON");
  if (normalized === previewCron) return "preview";
  // Optional one-time labeled demo test. Both the expression and UTC date must match.
  if (env.TEST_CRON && env.TEST_DATE_UTC &&
      cron.trim().toUpperCase() === env.TEST_CRON.trim().toUpperCase() &&
      new Date(scheduledTime).toISOString().slice(0, 10) === env.TEST_DATE_UTC &&
      new Date().toISOString().slice(0, 10) === env.TEST_DATE_UTC) return "test";
  if (!weeklyCrons.includes(normalized)) return null;
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago", weekday: "short", hour: "2-digit",
    minute: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date(scheduledTime)).map(p => [p.type, p.value]));
  if (parts.weekday !== "Mon" || parts.hour !== "09" || parts.minute !== "05") return null;
  // Explicit switch to prevent overlapping delivery during migration.
  if (env.WEEKLY_DELIVERY_ENABLED !== "true") return "preview";
  return "send";
}

export default {
  async fetch() {
    return new Response("Scheduled service only", { status: 404 });
  },
  async scheduled(controller, env) {
    const mode = modeForEvent(controller.cron, controller.scheduledTime, env);
    if (!mode) {
      console.log("Skipped nonmatching schedule");
      return;
    }
    const token = env.WASTE_REPORT_CRON_TOKEN;
    if (typeof token !== "string" || token.length < 32) {
      throw new Error("Missing scheduler secret");
    }
    const headers = {
      "Content-Type": "application/json",
      "x-waste-report-token": token
    };
    if (mode !== "send") headers["x-waste-report-mode"] = mode;
    const response = await fetch(endpoint, {
      method: "POST", headers, body: "{}", signal: AbortSignal.timeout(120000)
    });
    if (!response.ok) throw new Error("Report endpoint HTTP " + response.status);
    const result = await response.json();
    const expected = mode === "preview" ? "preview_ready" : "accepted";
    if (result.preview !== (mode === "preview") ||
        result.test !== (mode === "test") ||
        !Array.isArray(result.results) ||
        (mode === "test" && result.results.length !== 1) ||
        !result.results.every(r => r.status === expected)) {
      throw new Error("Unexpected report status; inspect Supabase function logs");
    }
    console.log(JSON.stringify({ mode, configuredReports: result.results.length, status: expected }));
  }
};
