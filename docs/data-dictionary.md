# Database data dictionary

This describes the deployed database foundation. See the versioned SQL migrations for exact columns and constraints. No frontend writes are enabled.

| Entity | Fields / intent |
| --- | --- |
| Location | Stable identifier, display name, timezone, active status |
| Study admin | Authorized auth user with study-wide read access |
| Membership | Authenticated user, location, authorized role |
| Product category | Identifier, name, active status |
| Product | Identifier, category, display name, default measurement unit and count label, active status |
| Weekly schedule | Location, ISO weekday, buffet mode (split, all_day, closed), local checkpoint times |
| Schedule exception | Location, business date, replacement mode and checkpoint times, explanation |
| Waste reason | Identifier, neutral reason label, active status |
| Waste log | Location, business date, period, schedule snapshot, submitted timestamp, submitter, traffic observation, shortage observation, period notes, zero-waste indicator |
| Waste entry | Log identifier, product identity and unit snapshot, positive quantity, optional standardized reason |
| Correction history | Log/entry reference, original and corrected values, reason, editor and timestamp |

Measurements: lb and oz are weight units and can normalize to ounces. Counts require a defined portion (e.g. pieces or slices) and cannot be summed across dissimilar products or converted to weight without a validated conversion. Distinguish no waste, missing measurement and missing submission. Do not classify good/bad waste in the entry form. Product list, access model and reason options require confirmation before real data collection.

Current access: only assigned active members or designated study administrators may read study records. The administrator list and location memberships are database-managed. All browser writes remain disabled. Product catalog, locations, schedules and users are intentionally unseeded. Product and reason names, category, count label and units are stored as entry snapshots; location name, timezone, buffet mode and checkpoint are stored on each log. Historical correction records have a schema but no write workflow yet.

Administration update: schedule_exceptions.active defaults true; inactive exceptions are retained and do not override the weekly schedule. Configuration writes are restricted to study administrators. Location time zones must be valid Postgres time zone names. Location membership role and active status are editable; IDs and study-admin assignments cannot be edited from the browser.

### Period contributing factors (v2)
`waste_logs.period_factors` is nullable JSONB: null = not collected (legacy), [] = explicitly no factors reported, nonempty array of {id,name} snapshots = reported factors. An Unknown factor must stand alone. The v2 submission/correction RPCs validate IDs; corrections preserve prior factor snapshots for unchanged selections. Legacy item reason fields are retained for historical reference but not used for cost attribution. Factors are configured in `waste_reasons`.

`waste_logs.original_product_checklist`: nullable JSONB array of original submitted product ID, category and product name, measurement unit and count label snapshots, and quantity (including explicit zeros). Null denotes older recording workflow, not unassessed zero quantities. Original checklist is immutable and remains distinct from corrected positive waste entries. New v3 submission validates all active products in active categories exactly once. Existing positive-only item table and analytics remain unchanged.
