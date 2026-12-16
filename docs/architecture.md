# Application architecture

Current as of December 15, 2026. Read [developer handoff](developer-handoff.md), [data dictionary](data-dictionary.md) and [KPI definitions](kpi-definitions.md) alongside this document.

## Scope and boundaries

Measure discarded buffet products and reported operational factors during scheduled lunch, midday and dinner checkpoints. Exclude guest plate waste, prep/spoilage and unrelated waste streams unless a future study explicitly expands its scope. The dashboard values recorded waste with effective-dated reference costs; manually entered aggregate sales, buffet purchases and actual food usage are temporary, not stored or integrated with a POS/FCA system. No AI recognition, guest-level data or external culture-board API is implemented.

## System topology

```mermaid
flowchart TD
  G[GitHub repository] --> P[GitHub Pages: static application]
  P --> B[Browser / installable online web app]
  B --> A[Supabase Auth]
  B --> R[Supabase REST and authenticated RPCs]
  R --> D[(Supabase Postgres)]
  C[Cloudflare Worker: weekly cron] --> F[Supabase weekly-waste-summary Edge Function]
  M[GitHub Actions: manual recovery] --> F
  F --> D
  F --> E[Resend]
  E --> U[Approved location email recipients]
```

GitHub Pages serves HTML/CSS/JS only. The browser never needs a privileged database key or scheduler token. The Supabase project is the application data authority. The worker does not store data or select recipients; the server function checks configured locations and recipients. See [weekly delivery](weekly-reporting.md) for the runtime configuration.

## Client modules

| Layer | Location / responsibilities |
| --- | --- |
| Page entry | HTML documents and `js/pages/`: controller, route access, filter state, render coordination |
| Shared core | `js/core/`: application initialization, configured project URL and publishable key, pinned SDK, verified session |
| Components | `js/components/`: navigation, recording checklist, admin editor, report rendering, dashboard cards and charts |
| Services | `js/services/`: scoped Supabase requests, pagination and RPCs; keep database calls in this layer |
| Pure logic | `js/utils/`: validation, schedule/date resolution, aggregations, cost math, factors, reporting and CSV export |
| Localization | `js/i18n/`: English/Spanish UI; saved custom labels, notes and history keep original values |
| Installation | `manifest.webmanifest`, `css/pwa.css`, icons: online-only standalone web app; no service worker or offline write queue |

Keep relative URLs/imports so the GitHub Pages project subdirectory works. The SDK is pinned; no build framework or npm dependencies are currently required. HTML is publicly readable; protected pages are gated after session verification, not secured by obscuring source. CSP restricts scripts and connections; revise intentionally when changing hosts.

## Identity and roles

Supabase Auth uses provisioned email/password accounts; no public registration flow or anonymous sign-ins. `getUser` verifies the session with Auth. `study_admins` grants study-wide administration; `location_memberships` maps active users to location and role. UI checks in `js/utils/access.js` are convenience, not security.

- Recorder: Record Waste only; status RPC reveals submitted/not submitted, not financial data, full historical entries, notes or log IDs.
- Manager: recording plus assigned-location analytics, history, exports and audited corrections.
- Study admin: study-wide reporting and configuration; separately provisioned in the database.
- Unassigned users: no operational access.

Row-level security (RLS), explicit grants and authorized RPCs enforce the boundary at the database. Keep direct browser writes to waste records denied. Configuration actions are limited to admin and allowed columns. An authorized admin creates user accounts in Supabase Authentication, then assigns their UID in Administration.

## Recording flow

1. Load active locations (role-scoped by DB), active categories/products and factor catalog.
2. Resolve business date in restaurant timezone; active date exception takes precedence over its regular ISO weekday schedule. Split buffet uses lunch/dinner, all-day uses lunch/midday/dinner, closed has no periods. Missing schedule is not a closure.
3. Read `recording_period_status` for eligible period selection. The recorder status interface is narrower than full history.
4. Complete the active product checklist; blank products require explicit confirmation as zero. Counts are whole quantities, weights may have up to three decimals. Traffic, shortage observation and notes are required; factors are optional. Current recording workflow requires at least one positive quantity; genuinely zero waste must be escalated rather than fabricated.
5. Submit through `submit_waste_log_v3` (`js/services/waste-service.js`). Server checks authenticated authorization, active location, schedule, date, product and unit, cost availability, unique log identity and checklist consistency. Header and positive entries insert atomically; immutable original checklist contains assessed zeros.
6. Managers/admins can correct a record using `correct_waste_log_v2` (`history-service.js`). It uses revision checking/row locking and audited before/after snapshots with reason and actor. Historical product/unit and original log identity/schedule are preserved. Legacy data can be read; obsolete submission/correction RPCs are owner-only.

Do not bypass RPC validation to integrate another front end. Preserve the distinction between missing submission, explicitly assessed zero quantity, and older unassessed products.

## Dashboard and reports

Dashboard controller `js/pages/dashboard.js` loads filtered history, prior equal-duration range, effective costs and current schedule status; requests are paginated, cancel superseded queries, and cap analysis range at 366 days. Current operations counts use each location's actual local time and active schedule. Global location/date filters drive overview and custom report scope; detailed period selector controls analytical tabs. Data is aggregated in pure utilities, not persisted as computed KPI rows.

The product costing engine matches product ID + historical unit + count label and effective business date, rounding each line to cents. Missing costs are flagged, never assumed zero. Weights can normalize to pounds; counts stay per product/portion. Shortage and factors use assessed denominators (see KPI definitions). Temporary financial inputs are cleared on scope changes and page lifecycle; they are never sent to Supabase or saved to browser storage.

The printed coaching report uses the applied scope and optional temporary inputs; automatically emailed weekly reports are generated separately by the Edge Function from stored waste data only. Shared aggregation logic reduces divergence. Report design and interpretation can change independently of data collection.

## Scheduler and email

Cloudflare Worker is the single automatic scheduler (Monday 9:05 AM America/Chicago; UTC DST slots documented separately). Its server-only token authorizes the Edge Function; the function validates configured active locations and up to three saved recipients per location, retrieves prior and current ranges, builds HTML/text and PDF, and sends via Resend. GitHub Actions has a preview/manual recovery path only. Unconfigured or inactive locations do not send. The function has pilot caps and rate/batch limits; revisit before scaling.

## Migration / integration boundary

A future culture board or Smart Trainer integration should consume a separately authorized read-only, location-scoped summary contract or replace collection/report components after the workflows and KPI definitions are validated. No dedicated external API exists yet. Do not export service-role credentials, browser session tokens or wholesale operational data to another app. Use single entry, explicit source of truth, stable location mapping, data retention and contract tests.

## Engineering conventions

- Treat database migrations, server RPCs and tests as the authoritative contract. Do not reapply migrations to the live project blindly.
- Pin dependencies; small coherent commits; no inline scripts; preserve accessibility and bilingual labels where applicable.
- Test with synthetic data and separate project configuration, not actual pilot records.
- Keep source, code, and docs separate from secrets and private business records.
- Open issues: schedule versioning for reliable historical expected submissions, all-zero operational workflow, external financial automation, full backup/restore drill, company security/ownership, scale/load tests and any future API agreement.
