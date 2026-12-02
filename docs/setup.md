# Application setup and authentication activation

## Local preview
Clone the repository, run `python -m http.server 8000` in its root and open http://localhost:8000. Node 20+ runs `npm test`. Do not use file:// URLs. GitHub Pages is configured from main /(root); all routes are relative.

## Supabase activation
1. Open the matching Supabase project. In Project Settings > API Keys, copy the **publishable** key (sb_publishable_...). Never use a secret key, service_role key, access token or database password.
2. Replace REPLACE_WITH_SB_PUBLISHABLE_KEY in js/core/config.js with that publishable key. It is designed to be public; RLS protects data.
3. In Authentication > Sign In / Providers, disable Allow new users to sign up and anonymous sign-ins. Keep email/password sign-in enabled. Confirm the site URL is the actual GitHub Pages site URL.
4. In Authentication > Users, create a study account through the Dashboard with a strong unique password and an email address you control. Confirm that email only if verified. Do not put the password or email in repository files.
5. Assign the exact verified account UUID to public.study_admins using the SQL editor or privileged backend. Do not add the first arbitrary account automatically.
6. Test sign-in, sign-out, unassigned-user denial, recorder/manager page restrictions and cross-location data access before real use.

No browser registration or direct write access is implemented. Password recovery/account provisioning is manual in this milestone. The official browser SDK is loaded from a fixed CDN version (2.120.0); no npm dependency installation is required. Do not commit real data or export files.

## Administration
After sign-in, open Administration. Add a location, then product categories and products, waste reasons and all seven weekday schedules. A date exception replaces the normal weekday when active; deactivate it to revert. Create other user accounts in Supabase Auth, then assign their UID to a location as manager or recorder. Do not grant study admin in the frontend. No preset catalog or schedule is assumed. Check all settings with synthetic data before starting the study.

## Waste recording
Configure at least one active location, product category, product and the chosen date's weekly schedule (or active exception). Sign in and open Record waste. Pick the business date and a scheduled period, enter discarded items or select zero waste, then describe the period. Reasons are optional; traffic, shortage and notes are required. Submit once. The period becomes unavailable after a successful submission. Late entries use the currently configured schedule; future dates are blocked. Checkpoint times are guidance, not a hard time-of-day gate. Test with a designated test location and notes marked TEST. Corrections and export are later milestones.

## History and export
Open History and apply filters (default last 30 days). View any submission, including item snapshots and original observations. Download period CSV and item CSV separately; join on Log ID. Zero-waste logs appear only in the period file. Exports contain current corrected values and correction count; audit history is viewable per log. Managers of the location and study administrators can correct observations, quantities, reasons and item rows, including switching to/from zero waste. A correction reason is required and the database retains full before/after snapshots. Identity and schedule snapshot cannot be edited. Test using marked test records. Record waste now shows saved periods and links directly to History, including after refresh with the location/date in the URL.

## Dashboard
The dashboard defaults to 30 days. Filters affect recorded-waste analysis; today's recording status uses each active location's local date, schedule and active date exception, and only the location filter. Today's three summary counts are Scheduled, Submitted (including early and zero-waste submissions for scheduled periods), and Overdue (scheduled checkpoints reached without a submission). Upcoming periods are not overdue. Missing schedules are flagged only at the affected location, not counted as an overdue period. The weight totals normalize lb and oz; count quantities are separated by product ID and count label. Missing dates are omitted rather than filled with zeros. Shortage rates exclude unknown responses. Reason breakdown counts item lines, not portions or dollars. The History link carries analysis filters. Historical schedule versioning, food cost and per-guest analysis are not implemented.

## Quick date ranges (dashboard)
The analysis panel displays quick date range buttons directly. Selecting a preset applies it immediately. Custom dates retain the Apply filters button. Weeks are Monday through Sunday; current week/month end today, prior week/month are complete calendar periods. Last 30 Days includes today. Presets use the selected location's timezone or browser timezone for all locations. Location changes recalculate an active preset; apply filters to refresh. History inherits the applied absolute dates.

## Product cost history
Administration → Product costs → Add cost version. Choose a product, enter USD per displayed recording unit, effective business date, and reason/source. Rates are shared across locations; append-only, no editing or deleting. Adding a backdated version explicitly restates estimates from that date until the next version; do not backdate unless intentional. Rates match historical product ID, unit and count label exactly; missing rates are excluded and flagged, never silently treated as zero. The dashboard uses integer cents rounded per item, includes zero-waste submissions in average cost per period, and compares the immediately preceding equal-length date range with identical filters. Totals are estimates, not financial ledger entries. History and CSV currently retain quantities without derived cost columns. Reference rates were loaded privately for the demo; do not commit pricing or operational data into public source.

## Compact dashboard layout
Keep filters, current operations, four performance cards and focus area at the top. Current operations details can be collapsed without hiding its three counts or missing-schedule warning. Detailed analysis uses five accessible tabs; Products is initially selected. Secondary quantity, trend and count breakdowns are expandable. Filtering retains the selected tab and collapse state. Cost rankings identify financial exposure, not a finding of poor performance. No waste-share targets or guest-based benchmarks have been added.

## Interactive trend chart
Trends uses one SVG line chart with cost, average cost per submitted period, compatible product quantity and overall shortage-rate metrics. Products can be selected for cost or quantity; all weighed products normalize to pounds, counts are separate by product and historical count label. Shortage rate is period-level and disables the product selector. Daily/weekly/monthly buckets are clipped to the applied date range; weeks start Monday. Missing submissions, missing effective costs and unknown-only shortage buckets are gaps rather than zeros. The chart skips trend comparisons for partial calendar buckets, shows selected point details and includes a scrollable comparison table. No new chart dependency or database changes. The heatmap is deferred.

## Buffet period trend comparison
The Trends tab adds a buffet period selector: combined, compare lunch/midday/dinner, or any single period. Comparison uses a shared time axis and scale, separate line colors/patterns, range summary cards and a date-aligned table with submission counts. The main analysis buffet-period filter takes precedence; select All periods there to enable comparisons. Each period's average uses its own submitted log count. No records is a gap, not zero; shortage rates use known responses. Midday decisions additionally require revenue, guest demand, incremental labor and food usage, which are outside this study. No schema changes.

## Period contributing factors
New submissions select any observed factors once per buffet period. No reason is assigned to individual new items. Unknown is exclusive; an empty selection means no factors reported. Legacy records have null factors and are excluded from prevalence rates; existing legacy item reasons remain in History/CSV for reference, not cost attribution. Managers can explicitly assess a legacy record during a correction if evidence supports it; otherwise it remains unassessed. Factor names are saved as historical snapshots, and corrections preserve before/after snapshots. Administration → Contributing factors manages the existing reason catalog. The dashboard reports counts and shares of assessed periods, with unknown/legacy coverage shown separately. Multiple selections mean percentages need not sum to 100%. Both CSVs include period factors; item reason is labeled legacy. No legacy values were converted into new observations.

## Pricing safeguards
New products are created inactive, then priced in Product costs (inactive products are selectable), then activated. A matching effective cost is required to activate a product or insert a new waste item for its business date. Existing entries are preserved. The dashboard omits the unpriced-line count column; missing costs still produce a warning and unavailable/partial estimates.

## Trend controls
Trend controls offer Auto/Daily/Weekly/Monthly grouping, reset, single periods, all periods combined, and all two- or three-period comparisons. The main period filter remains authoritative. Guest-normalized comparisons are not available yet.

## Global vs. detailed filters
The dashboard's global filters now set location and date range only. Performance overview and its focus area always aggregate all buffet periods; the history link uses the same global scope. A single shared Buffet periods selector in Detailed analysis controls Products, Trends, Buffet periods, Waste factors and Observations. All two-period combinations are supported; non-trend tabs aggregate selected periods (the period table lists each selected period), while Trends plots the selected periods separately. Reset chart clears metric, product and grouping without changing the shared period selection. Changing the shared filter reuses the already-loaded records and never changes the overview or today's status. No schema changes.

## Recording form: required waste item
New recordings made through the Record waste page require at least one product and a positive quantity. The no-waste checkbox is no longer offered on that page. Existing zero-waste submissions and audited historical corrections remain supported; the database representation is unchanged. Do not invent quantities for a genuinely exceptional zero-waste period; ask the administrator how to document it accurately.
