# Database data dictionary

Current logical schema as of December 15, 2026. Versioned SQL and deployed schema are authoritative for exact types, defaults, constraints, policies and function signatures. UUIDs are stable IDs; business dates are local calendar dates; timestamps are timezone-aware unless local checkpoint times.

## Public tables

| Table | Grain / key | Meaning |
| --- | --- | --- |
| `locations` | One restaurant, ID | Display name, IANA timezone, active flag. Deactivation retains identity/configuration. |
| `study_admins` | One Auth user ID | Study-wide administrator assignment. Provision separately through privileged administration. |
| `location_memberships` | Location + Auth user | Active manager/recorder assignment; users can have multiple location memberships. |
| `product_categories` | One category | Name, display order and active flag. |
| `products` | One product | Category FK, name, configured unit (lb, oz, count), count label, order, active flag. |
| `product_costs` | Product + effective date / ID | Historical USD rate per unit, matching count label, source note, created timestamp/actor. Application treats versions as append-only. |
| `waste_reasons` | One configured factor | Neutral observable period contributing factor; legacy item reason references maintained. |
| `weekly_schedules` | Location + ISO weekday | Split/all-day/closed buffet mode and local checkpoint times. |
| `schedule_exceptions` | Location + business date | Active exception overrides normal weekday; note describes closure/change. |
| `waste_logs` | One location + business date + period | Submitted header, observations, immutable location/schedule snapshot, original checklist, attribution, zero-waste flag. |
| `waste_entries` | One positive product entry per log | Parent log, product identity/category/unit/count-label snapshots, quantity; optional legacy reason reference/snapshot. |
| `correction_history` | One correction event per ID | Parent log, actor, timestamp, reason, complete before/after JSON snapshots. |
| `weekly_report_settings` | One location | Opt-in enabled flag and saved approved recipient emails (private operational configuration). |
| `weekly_report_test_attempts` | One test attempt | Location and timestamp, used for server rate limiting. |

Auth accounts are managed in Supabase Authentication, not the repository. Private schema functions support validation/authorized writes. The restricted historical demo archive is separate from the above operational tables and is not an API data source.

## Relationships

```mermaid
erDiagram
  LOCATIONS ||--o{ LOCATION_MEMBERSHIPS : assigns
  LOCATIONS ||--o{ WEEKLY_SCHEDULES : schedules
  LOCATIONS ||--o{ SCHEDULE_EXCEPTIONS : overrides
  LOCATIONS ||--o{ WASTE_LOGS : records
  LOCATIONS ||--o| WEEKLY_REPORT_SETTINGS : configures
  LOCATIONS ||--o{ WEEKLY_REPORT_TEST_ATTEMPTS : tests
  PRODUCT_CATEGORIES ||--o{ PRODUCTS : contains
  PRODUCTS ||--o{ PRODUCT_COSTS : priced
  WASTE_LOGS ||--o{ WASTE_ENTRIES : contains
  PRODUCTS ||--o{ WASTE_ENTRIES : identifies
  WASTE_LOGS ||--o{ CORRECTION_HISTORY : audits
  WASTE_REASONS o|--o{ WASTE_ENTRIES : legacy_reason
```

## Interpretation and invariants

- Logs: location/date/period identity is unique. Periods lunch/midday/dinner are determined by the active schedule; date exceptions override the weekly schedule. Original location name, timezone, buffet mode and checkpoint time snapshots preserve context. Corrections alter allowed observations/quantities, not identity or submission attribution.
- Quantity: positive entries store only discarded quantities. lb and oz normalize by 16 oz/lb. Counts are portion-specific and cannot be summed across unlike products or converted to weight without validated conversion. Current positive entry workflow prevents an all-zero log; legacy explicit zero-waste logs are distinct from missing submissions.
- Original checklist: nullable JSONB array on `waste_logs.original_product_checklist` containing every assessed product (ID, category/name, historical unit/count label, quantity including zero). Null = legacy workflow, not an assessed zero. Immutable after initial save; corrections update current positive items and audit changes.
- Period factors: nullable JSONB array of ID/name snapshots at the period level; null = legacy not collected, empty array = explicitly none, Unknown = unassessed/unknown; multiple selections may overlap. No quantities or causal dollar allocations are assigned to factors.
- Traffic observation: slower/as_expected/busier/unknown; shortage observation: yes/no/unknown. Unknown is not no. New UI requires observations; legacy values remain interpretable.
- Costs: historical lookup matches product ID, historical unit and count label; choose latest effective date on/before business date. All initial reference amounts were evaluated in 2025; their application effective dates are separate. They are not mock amounts, but current pricing remains to be validated. No unit prices stored in public documentation. New cost versions preserve history unless deliberately backdated.
- Financial inputs: full buffet purchases, buffet net sales, total restaurant net sales, actual food usage are **not database fields**. User enters aligned aggregates temporarily in the browser; no persistence, POS or FCA linkage.
- Scheduled reports: enabled location and saved recipient list control production delivery; active location is also required. Do not expose recipient data to an external integration.

For formulas and aggregation rules see [KPI definitions](kpi-definitions.md). For data export, migration, archiving and restoration see [developer handoff](developer-handoff.md) and [database guide](../supabase/README.md).
