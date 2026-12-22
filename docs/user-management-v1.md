# User Management v1
Developed December 21, 2026; deployed December 22, 2026. Source baseline: 3664ce8013dcc8b11bd5e6ed22cde38d12499e35.

## Username-only pilot update (v1.1)
- The new account form requires a display name, username and one or more restaurant assignments. The server generates the temporary password; the administrator shares the username and password securely. First-login password change, resets, deactivation/reactivation, role assignment and audit remain unchanged.
- Usernames are case-insensitive, 3–48 ASCII letters/numbers separated optionally by single periods, hyphens or underscores. They map deterministically to a reserved, non-deliverable `@bwt-pilot.invalid` Auth identifier. This allows the existing Supabase email/password engine to remain in place without real email accounts, an unauthenticated lookup endpoint, or a schema change. The UI shows the username rather than its internal identifier. Duplicate usernames are rejected.
- Existing email-based users retain their actual email login and original UUIDs; there is no account conversion or database migration. Older clients' email-based create requests remain compatible. Username-only users cannot receive invitation/recovery emails; the administrator issues a temporary password instead. Public signups remain disabled.
- Deploy the shared `account-identity.js` alongside `index.ts` and `validation.js` in `manage-users`, then publish the versioned frontend assets (including the shared identity module). Verify authentication/authorization and username mapping in isolated tests and check hosted files and unauthorized requests. Only the authorized administrator creates real pilot accounts. A real initial account creation and first-login test is still required.

## Original v1 scope
- Existing Administration > User access is replaced by User Management. The administrator lists named/email accounts, searches/filters by status, creates manager/recorder accounts, edits display name and per-restaurant roles, requests recovery emails, issues temporary credentials, deactivates/reactivates and reviews audited operations.
- Existing study administrators remain protected and provisioned privately in Supabase. No public registration, new administrator creation, hard deletion, or manager delegation. Email addresses are read-only after creation; identity email changes require the verified Auth process.
- Temporary password creation is the default for this release; email invitations and reset emails are disabled until Auth SMTP is configured and tested. Enable via the Edge Function secret `ACCOUNT_EMAIL_ENABLED=true` only after confirming delivery. A temporary password is generated on the server with cryptographic randomness, shown once, and may be shared using a secure channel. The administrator must verify control of the target email address when choosing this method; it confirms the address administratively.
- Reactivation always issues a new temporary password. This intentionally does not restore old credentials. Pending or deactivated accounts retain assignments and historical user attribution.
- Existing users have no profile row until first managed; their existing roles, memberships and UUIDs are preserved. New password setup requires a fresh sign-in after completion.
- Account audit is append-only through the application. Records actor/target IDs, operation, timestamps and before/after profile and assignment snapshots. No passwords, tokens or email content are recorded. Existing historical manual operations are not retroactively audited.

## Technical design
- New RLS-enabled `account_profiles` and `account_audit` tables grant no direct authenticated or anonymous browser access. The server role operates through a service-role-only transactional RPC; revision checks reject stale edits.
- The current account gate uses database status plus Auth session identity and a session timestamp cutoff. The two existing role/membership RLS gates and all three currently executable privileged waste RPCs check it; the legacy RPCs remain revoked. New credentials and successful password setup invalidate pre-change managed sessions. Deactivation is database-blocked before the separate Auth ban.
- New `manage-users` Edge Function verifies the incoming Auth user, session and database administrator membership for every administrative call. The only non-admin action is setting the verified caller's own pending password. The privileged key stays in the Edge runtime. CORS and email redirect are restricted to the original GitHub Pages origin. The function imports the same pinned Supabase SDK version as the existing frontend.
- Auth and application database operations are not a distributed transaction: if provisioning fails after identity creation the identity has no restaurant data until the administrator completes setup; if issuing a replacement credential fails after locking, the account stays blocked. Reload before retrying, and reissue rather than deleting. A concurrent change can cause a revision conflict. All writes require explicit user actions.
- The existing weekly-waste-summary function, scheduler, catalog, historical waste/corrections, PWA manifest and dashboard calculation logic are unchanged. Existing configuration and reports remain available to the study administrator.
- Pilot bounds: 500 accounts, 100 assignments per account, 1,000 active/inactive membership rows across the list, 50 audit records shown per account. Do not expand an unbounded list or alert on limits without reviewing usage.

## Pre-release checklist for future deployments — do not deploy blindly
1. Confirm the GitHub main branch is still the supplied source baseline; merge only the changed files if main has moved. Keep the prior commit and a verified, independently restorable database backup. Do not include private data, secrets, tokens or Auth exports in public GitHub.
2. Target ONLY `naeqwzjnanypxneacmzg`. Inspect remote migration history and current definitions/grants. The live project has additional report/scheduler/archive migrations not bundled in this source ZIP; **do not apply the entire local migration history to production**. In particular preserve the private demo archive.
3. Test on a separate authorized Supabase staging project with synthetic products, reasons, schedules, a manager, a recorder and an administrator. Set staging frontend config/CSP and function origin/redirect for the staging site; keep these changes separate from production source. No test mail to unapproved recipients.
4. In Supabase Auth verify email/password is enabled, public signups and anonymous sign-ins are disabled, correct Site URL and the exact allowlisted redirect `https://redpanda-17.github.io/buffet-waste-tracker/account.html`. Ensure invitation/recovery templates redirect to the account page; default implicit link handling and token-hash callbacks are supported. Before enabling email invitations and recovery, confirm an approved SMTP sender/provider and rate limits. The existing Resend weekly report setup does not automatically configure Auth SMTP. Default Supabase SMTP may be restricted; test a real approved recipient.
5. Apply ONLY `20261221221023_user_management_v1.sql` in staging. Verify RLS, grants, unchanged operational row counts/IDs, and all integration tests. The two new tables intentionally have no client policies. Current production advisor also reports leaked-password protection disabled; assess plan/support and enable if available. Inspect advisors after the migration.
6. Deploy the new `manage-users` function (files index.ts and validation.js; package.json and package-lock.json pin the local verification dependencies). The deployed function must have access to the runtime SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY. Never expose these server-only secrets in frontend or source. If the gateway legacy JWT verification is not compatible with the project's signing keys, use function-level JWT verification (already implemented with Auth getUser + DB gate); test missing/invalid credentials and non-admin access. Do not modify weekly-waste-summary.
7. Deploy the frontend files to the existing GitHub Pages main branch only after staging passes, coordinating the migration and function deployment. The older admin UI's direct membership writes intentionally stop working once the migration is applied; schedule the change when editing is not in progress. Verify versioned imports/caches and installed PWA navigation.
8. Test end-to-end: existing admin/recorder login, manager assignment and cross-location denial, active/inactive location selection, new email invitation (accept and choose password), duplicate email refusal, temp login and mandatory new password, direct RLS and RPC denial before setup and after disable, stale session denial after reactivation, audit history/no password leakage, own password change, legitimate reset email, English/Spanish/mobile views, weekly email preview and original dashboard/record/history operations. Test an unassigned legacy account and ensure no signup path.

## Recovery/rollback
- Before releasing any accounts, revert the frontend to the original commit only together with a reviewed compatibility rollback; the old UI cannot write memberships once the new migration has revoked that privilege.
- After new accounts exist, do NOT blindly drop the state tables or remove the account gate: that could re-enable pending or inactive accounts. If needed, keep the gate and disable the manage-users endpoint while fixing the UI; the existing data and assignments remain. Keep a restricted record of all changes and recover with a new forward migration after security review. Do not restore an old database over newer waste submissions without an approved data reconciliation.
- To resolve partially completed creation/temporary-password operations, refresh the account list, verify assignment/status, and issue a new temporary credential. No account deletion is necessary.

## Verification from development and production release
- 79 existing frontend/unit tests and 7 new unit tests passed.
- All 13 repository SQL migrations (including the new migration) applied to a local synthetic PostgreSQL-compatible PGlite instance with a minimal simulated auth schema. Nine SQL suites passed using a synthetic catalog; admin and cost test expectations were updated to reflect admin-only server mutations and existing recorder cost restrictions. The new user_management.sql covers legacy access, unauthorized writes, protected admin, pending/disabled data gates, stale session, restoration, assignments and audit.
- Edge TypeScript checked with Deno 2.9.9 against the locally installed pinned Supabase SDK.
- Mobile Chromium smoke test with a mocked SDK: create a recorder, display one-time temporary credential, Spanish pending-password screen, complete setup, no page errors or horizontal overflow. These are isolated UI checks, NOT proof of live Auth/SMTP behavior.
- December 22 production release: the GitHub Pages source commit `07de64790dd577c0a1ac0fa27ab1e89ca85b850e` was published successfully. Remote Supabase migration `20261222142516_user_management_v1` is the applied version of the repository file `20261221221023_user_management_v1.sql`; do not reapply it. Edge Function `manage-users` is ACTIVE at version 2. The previous GitHub source commit remains available.
- A private logical pre-release row export of all 24 existing application and archive tables was verified against count and digest; no Auth secrets or credentials were exported. It is not a full independently tested project recovery backup. All 24 table digests were unchanged after migration, and a production SQL scope check confirmed both existing users retained their original access. No new production accounts or emails were created.
- The two new service-only tables have RLS enabled and intentionally no browser policies. Direct anonymous/profile/audit/membership mutation access was verified denied; service role access and all three gated waste RPCs verified. Live `manage-users` returned 401 to missing/invalid tokens. Published files matched the GitHub release; the live sign-in page and restricted password setup page loaded. Weekly-report function remained version 18.
- Remaining pilot checks: owner performs the first authenticated end-to-end temporary-account test, including password setup, restaurant isolation, reset, deactivate/reactivate, and normal login/dashboard/record/history. Hosted Auth invitation/recovery email flows remain intentionally disabled pending approved SMTP and delivery testing. No separate hosted staging project was created; local synthetic DB/UI tests and post-deployment integrity checks were used instead. Supabase advisor still reports leaked-password protection disabled and intentional no-client-policy tables. Enable leaked-password protection if available on the selected plan and establish a full recovery/restore drill before broader rollout.

## Files changed or added relative to supplied ZIP

- `README.md`
- `account.html`
- `admin.html`
- `css/admin.css`
- `dashboard.html`
- `docs/setup.md`
- `docs/user-management-v1.md`
- `history.html`
- `index.html`
- `js/components/admin-config.js`
- `js/components/navigation.js`
- `js/components/user-management.js`
- `js/core/app.js`
- `js/core/auth.js`
- `js/i18n/es.js`
- `js/i18n/locale.js`
- `js/pages/account.js`
- `js/pages/admin.js`
- `js/pages/dashboard.js`
- `js/pages/history.js`
- `js/pages/login.js`
- `js/pages/record.js`
- `js/services/admin-service.js`
- `js/services/user-service.js`
- `js/utils/account-link.js`
- `record.html`
- `supabase/functions/manage-users/index.ts`
- `supabase/functions/manage-users/package-lock.json`
- `supabase/functions/manage-users/package.json`
- `supabase/functions/manage-users/validation.js`
- `supabase/migrations/20261221221023_user_management_v1.sql`
- `supabase/tests/admin_configuration.sql`
- `supabase/tests/product_costs.sql`
- `supabase/tests/user_management.sql`
- `tests/user-management.test.js`
