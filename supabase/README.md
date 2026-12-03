# Database foundation

The initial schema and security-hardening migrations were applied to the hosted project and are versioned under migrations/. Do not reapply them manually to that project.

## Implemented
- 11 public tables: locations, study_admins, location_memberships, product_categories, products, waste_reasons, weekly_schedules, schedule_exceptions, waste_logs, waste_entries, correction_history.
- Explicit RLS on every table; no anonymous access. Authenticated users have read-only grants and membership-scoped policies. Study admins can read across locations. A signed-in user without an assignment sees no study records.
- Unique location/date/period logs; weekly and exception schedule validation; positive quantities, whole counts, decimal weights; deferred zero-waste consistency rule.
- Historical measurement, product and schedule snapshots; correction history structure.
- Auto-RLS event trigger helper hardened without disabling the trigger.

## Verification
Run tests/foundation.sql with the database owner through the SQL editor or a privileged test connection. The script creates synthetic fixtures within a subtransaction and rolls them back, including temporary auth users. Do not run against the browser API. The hosted test passed on 2026-12-01. Security advisor returned no findings after hardening. Performance advisor noted unused indexes on the new empty tables; retain them for anticipated foreign-key and history queries and reassess after usage.

No persistent seed data, auth users, locations, products, memberships or logs were created. The schema is ready for the next milestone: authentication, administrator bootstrap, approved catalog and schedule settings, atomic server-validated submissions and auditable corrections. Direct client writes must remain disabled until the corresponding authorization tests pass. No credentials, real restaurant records, or research exports belong in this public repository.

## Administration migration
Administrator-only configuration INSERT and column-scoped UPDATE grants and RLS policies cover locations, categories, products, reasons, weekly schedules, exceptions and memberships. No DELETE, admin promotion or waste-record writes are permitted. Time zone validation and an active flag on date exceptions are implemented. tests/admin_configuration.sql passed with rolled-back fixtures. Security advisor currently reports Auth leaked-password protection disabled; see Supabase password security documentation. No real configuration records were seeded.

## Waste submission
Atomic submission RPC applied. Its public invoker wrapper is granted only to authenticated users; the private implementation explicitly checks caller identity and active membership or study-admin status. Direct waste table writes are still blocked. tests/waste_submission.sql passed with rolled-back fixtures. Security advisor still flags leaked-password protection only. Existing records were not modified. Future dates blocked; early checkpoint times are advisory and late dates use current configuration. Corrections remain disabled.

## Historical correction migration
Applied audited_waste_corrections. The public invoker RPC is authenticated-only and private implementation enforces current admin or assigned-manager access, confirmed account, revision check, historical measurement preservation, positive quantities, zero-waste consistency and required correction reason. Correction history contains full before/after log and entry snapshots. Direct waste table writes remain denied. tests/waste_corrections.sql passed and temporary fixtures rolled back. Existing live test submissions were not altered. Security advisor reports only existing leaked-password protection warning.

## Pilot integrity migration
Obsolete submit v1/v2 and correct v1 wrappers and private functions are revoked from browser roles. Current correct v2 supports exact original checklists, while legacy correction behavior is retained. Add date/order index for cross-location history. To roll back, restore the previous `waste_private.correct_waste_log_v2` definition from the period-factors migration and original authenticated execution grants (only if approved; this reopens obsolete routes). Existing rows are not modified.
