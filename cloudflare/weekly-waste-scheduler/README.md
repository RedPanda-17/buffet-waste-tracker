# Cloudflare weekly waste scheduler

Deploy this single-file module as a Cloudflare Worker named `marginrivet-weekly-waste`. No custom domain, DNS change, service-role key, Resend key or public HTTP route is required. The Worker calls the existing protected Supabase function, which controls recipients and report generation.

## Safe staged migration

1. In Cloudflare Workers & Pages, create a Worker using the Hello World template. Open Edit code, replace the template with worker.js and deploy.
2. In Settings > Variables and Secrets, add **Secret** `WASTE_REPORT_CRON_TOKEN` using the exact same value already in Supabase and GitHub. Never commit it or paste it into chat. If lost, rotate it in all three locations before testing.
3. In Settings > Triggers, add `*/15 * * * *` temporarily. It always invokes a read-only preview, never an email. Allow up to 15 minutes for trigger propagation, then inspect the Cron Trigger event or Worker logs for mode preview, configuredReports 1, status preview_ready. Remove this temporary trigger after testing.
4. Before enabling live delivery, remove GitHub's scheduled triggers (retain its manual preview/send recovery workflow). Remove the date-guarded GitHub scheduler test as well. Do not enable both schedulers.
5. Add both UTC Cron Triggers: `5 14 * * MON` and `5 15 * * MON`. Set the plain-text variable `WEEKLY_DELIVERY_ENABLED` to `true`. The Worker selects the matching 9:05 AM America/Chicago slot using the scheduled timestamp, including daylight saving time. Without this explicit variable, weekly triggers are preview-only.
6. Optional labeled demo test: add a third one-time calendar cron expression (for example `45 19 14 12 *` for 19:45 UTC Dec 14) and set plain-text variables `TEST_CRON` to that exact expression and `TEST_DATE_UTC` to the intended YYYY-MM-DD UTC date. Schedule far enough ahead for propagation. Existing Supabase test rules require one enabled active Demo location with saved recipients and enforce rate limits. Remove the third trigger and both test variables after verification. No send on a different date.
7. Check Worker Cron Events, Supabase function logs and Resend delivery. Provider acceptance is not proof of inbox delivery. Existing production idempotency keys deduplicate per location/week within Resend's 24-hour window.

To pause scheduled delivery, remove the two weekly triggers or set WEEKLY_DELIVERY_ENABLED to false. Manual GitHub recovery remains separate. Do not add secrets to repository files.
