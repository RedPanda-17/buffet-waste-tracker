# Application architecture

Status: all nine initial feature milestones implemented. Dashboard live verification and end-to-end testing/refinement remain.

## Scope
Independent buffet waste collection and historical records for a case study. Collect discarded buffet food only; exclude guest plate waste and other waste streams. No sales, guest counts, financial information, POS integration or embedded AI. Analysis and joining with internal reports occur separately.

## Layers
- HTML: independent accessible pages, relative paths compatible with a project-site subdirectory.
- CSS: design tokens, global styles, components and page layouts.
- js/pages: page controllers; each page has its own entry module.
- js/core: shared initialization, configuration, authenticated client and session verification.
- js/components: shared UI behavior, beginning with navigation.
- js/services: future database queries and submission operations. Keep database calls out of page controllers.
- js/utils: pure validation, measurement, date and export helpers.
- supabase: applied migrations and rollback-only security tests; no persistent seed data.
- tests: Node built-in unit tests. No framework or dependencies yet.

## Data model and remaining write workflow
One log per location, business date and period (lunch, midday, dinner). A log contains operational observations and zero or more item entries. Record quantities in a product's configured unit (lb, oz, count with product-specific portion labels); retain measurement unit and product identity historically. Record explicit zero-waste submissions separately from missing submissions. Avoid mixed-unit totals. Midday is required only on scheduled all-day buffet dates. Store weekly schedules by location and weekday, exceptions by date and schedule snapshots with submitted logs. Keep corrections and submission attribution. Use location memberships and role-based RLS, explicit grants and no anonymous writes. Future atomic submission must validate all entries server-side, enforce unique period logs and prevent partial saves. Do not enable live entry until security tests pass.

## Conventions
Use relative imports, no inline JavaScript or inline CSS, no hardcoded product/location/schedule records in code, no secrets in GitHub. HTML source remains publicly readable on GitHub Pages. Protected page content is hidden until session verification and database-managed membership checks succeed; RLS is the actual data boundary. No client write functionality yet. Use only synthetic data until authorized for real records. Add dependencies only when needed and pin versions with lockfiles. Commit small coherent changes and update docs.

Database foundation: 11 public tables, explicit RLS and SELECT-only grants for authenticated users. A global study admin is assigned via study_admins; location memberships authorize recorders and managers. Neither admin nor member can write directly through the browser yet. Schedule resolution, trusted snapshot generation, date validation, correction workflow, and secure atomic write endpoints remain next-stage tasks. A deferred database trigger enforces zero-waste/header consistency. See supabase/README.md for verification.

Authentication: email/password via a fixed Supabase SDK version, getUser verifies the session with the Auth server, then access-service.js reads the caller's study_admins and active location_memberships rows. UI guards are not a substitute for RLS. Study admins alone see administration. Unassigned users cannot access pages. No account self-registration flow, no secret keys and no automatic admin assignment. The publishable key is intentionally pending until retrieved from the project.

Administration: js/pages/admin.js controls the page; admin-config.js defines field layouts, admin-editor.js builds and validates forms, admin-service.js owns persistence, schedules.js validates checkpoint order. Administrator-only INSERT and column-scoped UPDATE policies cover seven configuration tables. No deletes, study-admin promotion or waste writes. Inactive exceptions are ignored by future schedule resolution. Historical expected-submission calculations need a defined schedule change strategy; current schedules are mutable, existing logs retain their snapshots. Account creation stays in Supabase Dashboard.

Waste recording: page controller js/pages/record.js, catalog and RPC calls js/services/waste-service.js, dynamic rows js/components/waste-entry.js and pure date/schedule/quantity helpers js/utils/recording.js. Public invoker RPC calls an explicitly authorized private security-definer implementation. Server checks confirmed nonanonymous account, current role membership, active location, schedule, date, catalog, matching measurement unit, quantities and required observations; inserts header and items atomically. Direct browser table writes remain denied. No edits/deletes yet. Late dates use current schedules and snapshot them; schedule-history versioning remains unresolved for historical completeness analysis.

History: RLS-scoped queries in history-service.js, rendering and correction editor in separate components, CSV serialization in csv-export.js. Export files use log IDs for joins, include original historical units and separate period/item grain. Untrusted text is quoted and spreadsheet formula prefixes are neutralized. The correction RPC uses an authenticated invoker wrapper and a checked private implementation, row lock and expected revision count; only study admins and assigned managers may correct. Original location/date/period, submitter and schedule snapshots remain immutable, and before/after snapshots plus reason and editor are retained. No direct client writes on waste tables. Current schedule versions still need work for reliable historical completeness reporting.

Dashboard: pure aggregations in js/utils/dashboard.js, scoped current-day schedule retrieval in dashboard-service.js, rendering in dashboard-view.js, page controller in dashboard.js. Reads reuse existing RLS-scoped history and schedule services; no new database grants, no new external chart dependency. Historical measurements normalized only when compatible. Today's due-completion denominator is based on current schedules and location-local time, not historical compliance. Unknown shortage observations excluded from known-response rate. Historical missing-day completeness needs immutable schedule versions and study participation dates.

## Pilot reliability (December 2026)
The application targets a ten-location research pilot, not an enterprise platform. Submit v3 and correct v2 are the only browser write RPCs; older definitions remain owner-only. Current checklist corrections validate the immutable original product set, use historical units, preserve the original checklist, and audit changes to positive lines. Legacy corrections remain supported without fabricating missing quantities. Dashboard current-day reads are batched by local date, analysis selects narrow fields, superseded requests are cancelled, and date ranges are bounded. Historical costing remains effective-dated. Full backup/restore testing and enterprise approval workflows are deferred by the study owner.

## Recorder access
A recorder-only account opens Record Waste directly and has no dashboard, history, exports or administration access. RLS restricts full waste logs, entries, audit records and costs to administrators and assigned managers (cost catalog is shared for managers). Recording uses a narrowly scoped status RPC for an assigned location and date; recorder responses omit log IDs, quantities, notes and prices. Mixed memberships grant analytics only at manager-assigned locations.
