# Setup, development and restaurant onboarding

Current as of December 15, 2026. Start with the [handoff guide](developer-handoff.md); use [architecture](architecture.md) and [data dictionary](data-dictionary.md) to understand the contracts.

## Development environment

1. Clone the repository. Node 20+ is required for `npm test`; no npm dependencies to install.
2. Run `npm test` in the repository root. Use `python -m http.server 8000` (or another static HTTP server) and open http://localhost:8000; do not open file:// URLs.
3. **Important:** the committed `js/core/config.js` points to the existing hosted Supabase project and public publishable key. Before local write tests, configure a dedicated authorized test project and synthetic data; do not point experimental code at the live database. Keep local config changes out of the public repository unless intentionally changing the published deployment.
4. Apply the versioned migrations in chronological order to an empty test project, using the Supabase CLI or authorized tooling. Inspect deployed migration history first; never blindly reapply migrations to an existing database. Some configuration (Auth settings, user accounts, secrets, scheduled triggers, verified domains, private catalog and data) is environment-specific and not in migration files.
5. Configure project URL and **publishable** key in `js/core/config.js`. Never place the secret/service-role key, admin token or database password in browser code. Confirm CSP connect-src in HTML for the destination endpoint. Use the pinned SDK and review allowed origins/site URLs.
6. In Supabase Auth, keep email/password enabled, public signup and anonymous sign-ins disabled; configure approved site/redirect URLs. Create verified accounts via the authorized administrator, not self-signup. Bootstrap a study admin using the verified user UID in `study_admins` privately. Confirm no user can become an admin through the UI.

## Deployment

GitHub Pages currently serves the main branch root at the project URL. Changes must keep relative asset/import links intact. A replacement static host must serve the same files over HTTPS, keep route and manifest scope consistent, allow the pinned SDK and backend connection in CSP, and configure Supabase Auth site URLs and report CORS allowlist where appropriate. Update the public client configuration, hardcoded server/worker endpoint and approved origins for a different Supabase project; inspect code for environment-specific URLs before deployment. If the backend moves, replace the storage/auth/RPC contract, not merely the domain.

For Edge Function, scheduler, provider secrets and manual email recovery, see [weekly reporting](weekly-reporting.md) and [Cloudflare scheduler README](../cloudflare/weekly-waste-scheduler/README.md). Secret names may be documented; values must be supplied privately by the owner. Keep automatic scheduler disabled while configuring a replacement, then test preview before enabling one scheduler.

## Onboard a pilot restaurant

1. Confirm participating site, local timezone, responsible managers/recorders, verified individual accounts and agreed start date; discuss study expectations and approved recipients.
2. In **Administration > Locations**, create the actual location; do not reactivate a demo identity for a real restaurant.
3. In **Weekly schedules**, configure every weekday (including closed days). Split: lunch/dinner; all-day: lunch/midday/dinner. Times are local checkpoints. Add date-specific overrides for holidays/closures in Schedule exceptions. An unconfigured day is not closed.
4. Confirm catalog categories, active products, configured units and effective-dated prices. The initial reference rates are actual costs evaluated in 2025, may not reflect current pricing, and are not fictional. Validate updated actual costs before using dollar estimates for financial decisions. Keep prices/recipes private. Add a new cost version for a new effective date; create new products inactive, configure matching rate, activate. Do not backdate unless deliberate restatement is approved.
5. After User Management v1 is deployed and verified, create named accounts with a unique username under Administration > User Management; assign recorder or manager per restaurant. No real email is required for new pilot accounts; existing email logins still work. Never send email to internal username identifiers. Use generated temporary credentials and share them securely; a password change is required at first sign-in. Email setup options are disabled until Auth SMTP is configured and tested. Deactivate accounts when participation ends. Study administrators are still separately provisioned. See [User Management v1](user-management-v1.md).
6. In **Weekly reporting**, select the active location, add up to three distinct approved comma-separated recipient emails and enable automatic weekly delivery when appropriate. Scheduled emails send Monday 9:05 AM Central for last completed week. Admin test emails are limited to active demo locations; do not send a demo to actual restaurant recipients. Use preview for a non-sending check.
7. Train recorders and managers: discarded buffet products only, appropriate scales/units, all scheduled periods, explicit zero quantities for assessed unused items, traffic/shortage, factors and a short factual explanation. No incentive to fabricate or under-record waste. Protect food safety and buffet availability.
8. Confirm first submission and access to the correct dashboard, review the first Monday's report and collect feedback. First-stage restaurant testing is process validation, not a performance ranking. Revisit the larger case study only after feedback and leadership alignment.

## Recording and review

- Record Waste loads active catalog and resolves exception vs normal schedule. Choose local business date and eligible period. Future dates blocked; early checkpoint times are guidance, previous dates use current schedule. Enter quantities (whole count or weight up to three decimal places); confirmed blanks become explicit zero in the original checklist. Current workflow requires at least one positive quantity. If genuinely no waste, escalate rather than fabricate; legacy explicit zero logs are supported by schema/analysis.
- Required traffic, shortage and short period notes; optional contributing factors. Save atomically with submit v3 RPC; no duplicate location/date/period logs.
- History filters by location/date/period. Manager/admin only: detail, original checklist, corrected values, correction audit, exports. Corrections use correct v2; require reason and preserve identity, schedule and original checklist. Period and item CSVs join by Log ID; checklist rows include assessed zeros, legacy item rows positive-only. CSV escaping protects against spreadsheet formula prefixes.
- Dashboard global filters are location/date. Current operations use local day/time and schedule, not applied date range. Detailed period filters affect analysis tabs. Trends offer daily/weekly/monthly and period comparisons. Cost estimates use effective rates and flag missing cost; see [KPI definitions](kpi-definitions.md).
- Manager may enter full buffet purchases, buffet/total net sales and actual food usage in temporary scope-specific inputs. Cleared when filter/scope changes, on page exit/restore or Clear; no backend storage. Print/Save PDF can use local valid inputs, automatic weekly report excludes them.
- English/Spanish toggled through account menu; translations cover core workflow, some detailed messages/custom recorded values remain untranslated. Unsaved recordings prompt before language change/navigation.
- Mobile app: iOS Safari Share > Add to Home Screen (Open as Web App where available); Android/desktop supported browsers offer install. Manifest supports standalone display, no offline mode, service worker or background sync. Installation can maintain separate browser/session context; test on target device.

## Verification checklist

Use synthetic records in a nonproduction environment for writes. No real records, costs or credentials in the repository.

- Run `npm test` and relevant rollback-only SQL tests in `supabase/tests/` as an authorized database owner, preferably on test project. Confirm migration order and database advisors.
- Verify sign-in/logout, unassigned denial, account privacy and cross-location isolation at the database API level, including narrowly scoped recorder response. Confirm recorder does not access dashboards/historical quantities/costs; manager sees assigned locations only; admin config is restricted.
- Test split/all-day/closed schedules, date exceptions, timezones and DST, early/late submissions, duplicate prevention, invalid quantities, and correct cost effective-date lookup.
- Submit/check history and correction audit, export, language switch, mobile installation, no offline recording, dashboard filters/trends, KPI edge cases/rounding, print layout and disabled/unavailable states.
- Weekly report: validate function/auth/provider configuration, use non-sending preview; ensure disabled/deactivated locations skipped, valid PDF, no external financial inputs, correct period and up to three approved recipients. Check worker/scheduler logs and provider delivery only after an authorized test. No unapproved emails.
- Before restoring archived data, test it in separate environment with no reporting enabled. Never merge fictional demo records into real pilot datasets.

## Pilot limitations

Not a company-wide production approval. No live POS/FCA synchronization, dedicated integration API, automated independent backup/restore guarantee, offline operation or established systemwide benchmark. Schedule version history, true all-zero submission workflow and ownership/security review are future decisions. See [handoff guide](developer-handoff.md) for transfer planning.
