# Supabase backend

Current as of December 15, 2026. The hosted project is operational; demo records have been archived and active recording tables cleared for onboarding. See [data dictionary](../docs/data-dictionary.md) for all 14 public tables and semantics, [architecture](../docs/architecture.md) for access boundaries, and [handoff guide](../docs/developer-handoff.md) for transfer/restore.

## Database source and migration discipline

- `migrations/` contains original foundation and subsequent versioned schema/security changes. Inspect actual migration history before applying any migration. On a clean test project, apply in order using the authorized Supabase workflow; do not apply existing migrations again to the hosted project.
- `tests/` contains rollback-only SQL integration tests (foundation, administration, submission, correction and later changes). Run with authorized database owner in a dedicated test project whenever feasible. The early foundation tests were historically verified; this documentation refresh is not a fresh execution of the full suite.
- Operational data, account provisioning, product pricing and runtime configuration live outside the public repository. New project setup needs these separately (use approved private sources).

## Current contracts

- RLS on operational tables, explicit grants, no anonymous access to study records. Protected page UI is not the security boundary.
- `study_admins` and `location_memberships` control admin/manager/recorder roles. Direct browser writes to waste tables denied.
- `recording_period_status` provides narrow status to authorized recorders without detailed historical data.
- `submit_waste_log_v3` is the current authenticated atomic submit RPC; `correct_waste_log_v2` is the current audited manager/admin correction RPC. Private server implementations check authorization and validate data. Older submit/correct versions are owner-only; do not re-enable casually.
- Unique location/date/period, validated scheduling/units, positive item quantity and deferred zero-waste consistency constraint. Immutable historical snapshots and original checklist; correction history holds complete before/after values.
- Product cost history stores rate by historical product/unit/count label and effective date. Add new versions for changes; private source descriptions identify actual historical costs evaluated in 2025. Current pricing requires validation.
- `weekly_report_settings` stores opt-in delivery and approved saved recipients. `weekly_report_test_attempts` limits demo tests. Edge Function `functions/weekly-waste-summary/` handles authenticated admin demo test or server-token scheduled requests and generates the report. Provider credentials remain server-side.

## Pre-pilot archive and data lifecycle

On December 15, 2026, demo submissions, item records and correction records were moved out of live operation after copies were verified. Demo location/configuration snapshots (including schedules, memberships and reporting settings) were kept in a restricted non-API database schema; those locations are inactive and scheduled emails disabled. Active catalog, cost values, user access configuration and application infrastructure were retained. Historical cost source notes were corrected without altering rates or effective dates. These are operational, project-specific changes, not portable seed migrations; do not automatically recreate the archived dataset in a new project.

Archive access is restricted to privileged operators; keep it outside any exposed API schema. A same-database archive is **not** an independent off-site backup. Before any deletion or major migration, make a separately stored, encrypted, access-controlled backup consistent with company policy. Record migration history and functions; securely export approved configuration and logical data with original identifiers; handle Auth account transfer via an approved supported process or reprovision accounts and remap memberships. Never export secrets into GitHub. Restore first in an isolated environment with email disabled, verify record counts, key relationships, snapshots, cost versions, role isolation and sample KPI parity before using the restored data. Keep the demo archive isolated from actual pilot records. Full independent recovery has not been validated yet.

## Security / operational checks

Review RLS, grants, function execution privileges and Supabase advisors before onboarding and after schema changes. Use server-only secrets; the browser has only a publishable key and authenticated user token. Do not loosen permissions simply to connect another app. Add narrowly scoped API contracts and test cross-location authorization if integration is approved. Monitor database/egress/Edge Function usage and failures as the pilot grows. Verify the current plan and security requirements with the service owner before production.
