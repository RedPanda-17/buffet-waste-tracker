# Application architecture

Status: architecture preview (0.1.0). No live database, authentication, data entry or export is enabled.

## Scope
Independent buffet waste collection and historical records for a case study. Collect discarded buffet food only; exclude guest plate waste and other waste streams. No sales, guest counts, financial information, POS integration or embedded AI. Analysis and joining with internal reports occur separately.

## Layers
- HTML: independent accessible pages, relative paths compatible with a project-site subdirectory.
- CSS: design tokens, global styles, components and page layouts.
- js/pages: page controllers; each page has its own entry module.
- js/core: shared initialization; future configuration, authentication and client setup.
- js/components: shared UI behavior, beginning with navigation.
- js/services: future database queries and submission operations. Keep database calls out of page controllers.
- js/utils: pure validation, measurement, date and export helpers.
- supabase: migrations, synthetic seeds and security tests (next milestone).
- tests: Node built-in unit tests. No framework or dependencies yet.

## Planned data model
One log per location, business date and period (lunch, midday, dinner). A log contains operational observations and zero or more item entries. Record quantities in a product's configured unit (lb, oz, count with product-specific portion labels); retain measurement unit and product identity historically. Record explicit zero-waste submissions separately from missing submissions. Avoid mixed-unit totals. Midday is required only on scheduled all-day buffet dates. Store weekly schedules by location and weekday, exceptions by date and schedule snapshots with submitted logs. Keep corrections and submission attribution. Use location memberships and role-based RLS, explicit grants and no anonymous writes. Future atomic submission must validate all entries server-side, enforce unique period logs and prevent partial saves. Do not enable live entry until security tests pass.

## Conventions
Use relative imports, no inline JavaScript or inline CSS, no hardcoded product/location/schedule records in code, no secrets in GitHub. UI preview is publicly readable and has no login or write functionality. Use only synthetic data until authorized for real records. Add dependencies only when needed and pin versions with lockfiles. Commit small coherent changes and update docs.
