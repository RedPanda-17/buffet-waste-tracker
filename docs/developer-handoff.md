# Developer handoff guide

**Purpose:** Enable a developer to maintain, rebuild, transfer or integrate the Buffet Waste Tracker without relying on the original builder's memory. This is documentation of a working research prototype, not approval to grant access, migrate data, send emails or roll out broadly.

**Baseline:** December 15, 2026 (the application code before this documentation refresh is commit `a6e5c79081ec922a3aa7ef8fa574eb06787cf614`). The initial demo is complete. The demo dataset has been privately archived; there are no active pilot locations or live waste records at this baseline. The product catalog, actual historical 2025 reference costs, accounts/roles, and delivery infrastructure remain. Costs need current validation. Initial restaurant testing, benchmarks, larger case study and any enterprise implementation remain to be validated.

## 1. What the application is solving

Collect consistent discarded-buffet quantities and observations once at each scheduled checkpoint, value them in dollars, provide actionable manager visibility, and learn which operational practices help reduce waste while preserving buffet availability. The prototype is also a working specification for a possible future solution within an existing operations platform.

The tool is intentionally limited to buffet discard, not guest plate waste, prep/spoilage or unrelated waste streams. It separates observed quantities from estimated cost, financial denominators supplied externally, and qualitative reported factors. No systemwide target, causal claim or guaranteed saving is established. The user workflow, calculations and security contracts matter more than the particular technology stack.

## 2. Where everything lives

| Platform / component | Role | What another developer needs |
| --- | --- | --- |
| GitHub | Version-controlled public source, unit tests, DB migrations, documentation, manual recovery workflow | Repository access and authorized write/review process. No secrets or private operational records stored here. |
| GitHub Pages | Static HTTPS frontend | Current publishing branch/root; public URL, relative asset paths, publishable backend config and CSP. Can be replaced by another static host. |
| Supabase Postgres | Source of truth for location/cost/catalog/schedule/waste data, history, access grants and RLS | Authorized project access, migration history, policy/RPC definitions, approved data export/restore. |
| Supabase Auth | Email/password identity and session validation | Approved account provisioning, site URLs, role assignments, private ownership transfer. |
| Supabase Edge Functions | Protected weekly report generation and email provider request | Source in `supabase/functions/weekly-waste-summary/`, shared JS utilities, deployment and server-only settings. |
| Cloudflare Worker | Single automatic scheduler (not a data store) | Worker source and configured scheduled triggers, protected scheduler token, delivery enable switch. |
| Resend | Transactional report email and PDF delivery | Approved sender/domain, provider-owned API key, capacity and delivery logs; never expose API key to browser. |
| GitHub Actions | Manual preview and Monday recovery only | Existing `.github/workflows/weekly-waste-email.yml`, protected scheduler token, authorized operators. Not a second automatic schedule. |

System topology: browser talks to Supabase Auth and RLS-protected REST/RPC interfaces; it never calls Resend or owns delivery secrets. Cloudflare (or manual GitHub recovery) calls the secured Edge Function, which reads the database and sends approved location recipients a generated report via Resend. See the [architecture diagram](architecture.md) and [weekly reporting](weekly-reporting.md).

## 3. Code map: where to make changes

| Task | Start in |
| --- | --- |
| Frontend pages/routing | `index.html`, `record.html`, `dashboard.html`, `history.html`, `admin.html`; `js/pages/` |
| Authentication/configuration | `js/core/config.js`, `js/core/supabase-client.js`, `js/core/app.js`, `js/utils/access.js` and access services |
| Catalog/schedules/users | `js/components/admin-config.js`, admin editor/page/service, `js/utils/schedules.js` |
| Recording | `js/pages/record.js`, `js/services/waste-service.js`, waste-entry component, recording/date helpers |
| History/corrections/export | `js/services/history-service.js`, history page/components, CSV export helpers |
| Dashboard metrics | `js/pages/dashboard.js`, `js/utils/dashboard.js`, `js/utils/cost-analysis.js`, `js/utils/factors.js`, trend helpers and views |
| Financial inputs | `js/components/external-metrics.js`, `js/utils/external-metrics.js` |
| Printable/coaching reporting | `js/components/performance-report.js`, coaching report component, `js/utils/coaching-report.js`, `js/utils/performance-report.js` |
| Automated report | `supabase/functions/weekly-waste-summary/index.ts` plus local presentation, PDF and weekly helpers; shared aggregation utilities |
| Timing/automation | `cloudflare/weekly-waste-scheduler/worker.js`, `.github/workflows/weekly-waste-email.yml` |
| Languages/mobile | `js/i18n/`, shared navigation, `manifest.webmanifest`, `css/pwa.css`, assets/icons |
| Data, security, tests | `supabase/migrations/`, `supabase/tests/`, `tests/`, `package.json` |

The documents intentionally link source paths and describe the contract; use actual code and versioned migrations when exact file behavior conflicts with prose. [Data dictionary](data-dictionary.md) covers entities and invariants. [KPI definitions](kpi-definitions.md) covers math, denominators, limitations and numerical fixture.

## 4. First developer session

1. Confirm permissions/ownership and which environment is safe. Read this guide, architecture, KPI dictionary, setup and weekly delivery. Clone the repo and inspect recent commits.
2. Run Node 20+ `npm test` and preview via an HTTP server. The checked-in browser config points at the hosted backend, so isolate or substitute a separate authorized test project before any data-writing test.
3. Review existing deployed migration history, RPCs, RLS, auth provisioning and Edge Function source/bundle. Do not run migrations blindly in the active project. Review current service plan quotas.
4. Check role-based routes/permissions on an approved test setup: no assignment, recorder, manager, study admin. Test same-restaurant and cross-restaurant requests. A browser page gate is not a database authorization mechanism.
5. Run rollback-only database tests, synthetic submit/correct and report parity tests. Review UI accessibility, mobile installation, English/Spanish, empty/error states and date handling. Keep tests and fixtures synthetic and keep reporting disabled in the test project.
6. Use a small coherent change, code review, updated docs and test results. Do not make silent schema or credential changes while restaurants are collecting data.

## 5. Runtime configuration inventory (names only, never values)

| Where | Configuration |
| --- | --- |
| Frontend `js/core/config.js` and HTML CSP | Supabase URL, public publishable key, pinned SDK URL, allowed connections/scripts. Never privileged keys. |
| Supabase Auth | Approved site/redirect URLs, email/password provider, disabled self-registration/anonymous access, verified accounts and UID-based study memberships. |
| Supabase Edge Function | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY` supplied by the hosted runtime; `RESEND_API_KEY`, `WASTE_REPORT_FROM`, `WASTE_REPORT_CRON_TOKEN` provided privately. Function deployment uses separate server-token auth for scheduler and verified JWT + admin membership for demo tests; review CORS allowed frontend origin. |
| Cloudflare Worker | Matching `WASTE_REPORT_CRON_TOKEN` secret; `WEEKLY_DELIVERY_ENABLED` explicit plain setting; two UTC weekly cron slots and Chicago time guard; optional temporary test-only variables/triggers must be removed after approved test. |
| GitHub Actions | Same `WASTE_REPORT_CRON_TOKEN` in Actions secrets; manual preview/send recovery only. |
| Resend | Approved sender identity/domain verification, approved delivery capacity, logs. |
| Database | Active locations, seven-day schedules/exception dates, product categories/products/costs/factors, memberships, approved report settings. |

A replacement environment should provision fresh environment-specific secrets and connections. Never transfer production tokens into a new client or into this public repository. Rotation of the shared scheduler token requires coordinated update of all three server-side locations (Supabase, Cloudflare, GitHub Actions). Review deployment/auth docs before changing verification policy. The code includes environment-specific host URLs; update those in a private test branch/project when transferring.

## 6. Day-to-day operational runbook

- **Onboard:** [Setup guide](setup.md) covers exact administration sequence, individual verified accounts, correct local schedules, catalog/price check, recipient opt-in and first submissions. Actual pilot start is an explicit owner decision.
- **Investigate missing waste:** confirm location, date/timezone, schedule exception and role; distinguish unsubmitted period from true zero or missing measure. Check the user's scope and cost coverage. Never fabricate waste totals to satisfy a form.
- **Troubleshoot report:** check one scheduler (Cloudflare), intended Chicago time slot, delivery flag, active/enabled location and valid saved recipients, then Edge Function logs, Resend acceptance and inbox delivery. Preview is non-sending; manual send is recovery for Monday only. The sender currently caps enabled locations at ten and paginated results, and provider idempotency is time-limited. Do not repeatedly send to test a fault.
- **Pause:** disable location reporting for individual sites; global pause via Cloudflare delivery flag false or cron removal. Disable old reporting before replacing/migrating it. Do not assume a manual send is blocked by the Cloudflare switch.
- **Incident/recovery:** preserve logs and data; use authorized operator access, identify scope, validate restoration in isolation. Monitor actual user/database/transfer/function usage and report capacity before expanding.
- **Data retention:** demo records already archived in the same database, restricted from normal API access; historical demo configurations retained inactive. See [Supabase guide](../supabase/README.md). The archive is not an independent backup.

## 7. Continuing development on the existing ecosystem

Typical changes:
- UI or report design: keep pure aggregation functions and data scope stable; test display, accessibility and print layouts. Update translations and docs.
- New product/measurement: use admin catalog with effective cost before activation, verify checklist and historic-unit invariants.
- New KPI: agree on operational meaning, grain, numerator/denominator and missing-data rules before implementation; include tests and explicit source/scope, then update dashboard and any applicable reporting channel.
- New integration: request a minimal, approved location-scoped summary contract. Do not share unrestricted Supabase credentials. Proposed consumer API could return location ID, period start/end, calculated metrics, source coverage and last update timestamp only. Use authenticated server access with least privilege, explicit missing values and rate/bounds, caching consumer-side as appropriate. No external consumer API currently exists; do not promise features that are not implemented.
- Scaling: check actual usage and load, pagination/report caps, timezone/scheduling behavior, security requirements, operational ownership and support rather than assuming a free-tier POC is production-ready.

## 8. Moving to a different platform or integrating with Smart Trainer

These are options, not an agreed implementation. The first is the smallest scope; the last replaces the standalone tool.

| Destination | What stays / changes |
| --- | --- |
| Different static frontend host, same backend | Preserve Postgres/Auth/RPC. Repoint static host, CSP/allowed origins, Auth URLs, manifest and report CORS. No data migration required. |
| Different UI over Supabase | Reimplement screens; preserve role-specific interfaces, write validation, data model, historical cost and KPI semantics. Test with real permissions on test data. |
| Partial Smart Trainer integration | If vendor capability and IT approval allow, Smart Trainer collects records through approved interface and supplies standardized data; specialized dashboard/report and culture-board consumption can remain separate. Avoid duplicate team-member entry. |
| Replacement backend or full Smart Trainer implementation | Recreate the operational behavior and access boundaries, not necessarily the same UI or tables. Convert stable IDs and membership mapping, role authorization, date/period grain, measurement/checklist and audit history, effective cost calculations and report delivery. Determine approved system of record and new API/service ownership. |

### Transfer / acceptance gates

1. Agree on owner, supported API/import capability, data scope, identity mapping and retention; do not infer Smart Trainer capabilities before developer review.
2. Freeze a requirements baseline from validated operations, KPI definitions and pilot lessons. Decide which historic records and reference rates are authorized to transfer. Do not share demo data as real performance.
3. Securely snapshot the approved source: source code/commit, versioned SQL/functions, configuration inventory, approved logical data including identifiers/history, and Auth identity plan (supported transfer or reprovision and remap). Keep actual data and secret values in a restricted encrypted location, not public GitHub. Same-project archive does not replace independent backup. Never commit cost tables, recipients or restaurant exports.
4. Implement the target in isolation with synthetic fixtures. Compare expected outputs for same scope and rounding, unit/price versions, missing vs zero, period factors/shortages, timezones, role restrictions, audit and report content. Test email with approved destinations and disable scheduled delivery until ready.
5. Run a controlled parallel validation without requiring the restaurant to record twice in production; use shadow/controlled data replay or agreed mapping. Compare record counts, relationships and KPI outputs. Verify cost and financial scope separately. Resolve discrepancies with operations/Profitability.
6. Plan cutover: choose one system of record, disable predecessor writes and duplicate scheduler, migrate approved deltas, verify access and reporting, confirm owners/support. Define rollback triggers and recoverability before cutover.
7. Retain prototype source, documentation, tests, validated KPI rules, operational requirements, feedback and authorized archive. Deprecate production access/automations only after replacement is accepted. Optionally retain a separate synthetic-data sandbox to demonstrate future features. An independent restorable backup and migration drill remain future work.

## 9. Open items before broad production use

- Confirm pilot sites, study dates, onboarding and feedback; validate product cost updates and measurement standards.
- Define and test truly zero-waste submission workflow; never fabricate. Define historical schedule versioning and participation days if completion is required retrospectively.
- Validate benchmarks accounting for volume, buffet format, shortages and food safety; no agreed universal target today.
- Obtain aligned financial reporting inputs and determine scope before any automatic POS/FCA/data integration.
- Obtain approved ownership, security review, company data retention, access support, independent backup/restore drill and scale/operational reliability testing. No promise of systemwide readiness.
- Determine whether culture-board summary integration or migration into Smart Trainer is desired and technically supported; avoid duplicating systems.
- Expand weekly report capacity and idempotency/observability strategy as needed; current pilot cap is ten enabled restaurants, not an unrestricted service.

## 10. Keep this guide alive

Update docs whenever a deployment host, database contract, permission, report, metric, runtime dependency or integration changes. Record what is implemented, tested, merely proposed, and environment-specific. Keep detailed private operating records and credential values separately. Use code and tests as the final behavioral authority. This handoff refresh reviews the existing source and previously established runtime state, not a new end-to-end live validation.
