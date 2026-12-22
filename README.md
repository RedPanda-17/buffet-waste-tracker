# Buffet Waste Tracker

A mobile-friendly, independent research prototype for recording discarded buffet food, understanding waste patterns and estimated product cost, and coaching restaurant teams. It is intended for controlled restaurant testing, not an approved enterprise rollout.

**Current status (December 15, 2026):** Initial development and demo presentation completed. The demonstration dataset is archived and the live recording tables are empty, ready for onboarding selected pilot locations. Product cost reference rates are actual historical costs evaluated in 2025, not mock prices; validate current rates before relying on estimates for financial decisions.

## Start here

- [Developer handoff guide](docs/developer-handoff.md) — whole-system map, code navigation, operations, dependencies, portability and migration checklist.
- [Architecture](docs/architecture.md) — frontend, database, authentication, RPCs, integrations and security boundaries.
- [Data dictionary](docs/data-dictionary.md) — current records, relationships and data semantics.
- [KPI definitions and reporting](docs/kpi-definitions.md) — formulas, denominators, guardrails and comparison logic.
- [Setup and onboarding](docs/setup.md) — local development, deployment, pilot configuration and smoke tests.
- [Weekly reporting](docs/weekly-reporting.md) — scheduled email/PDF delivery, secrets, diagnostics and safe recovery.
- [Supabase database guide](supabase/README.md) — migrations, database testing and archive/recovery notes.

## System at a glance

GitHub stores code and serves the static website via GitHub Pages. The browser uses a pinned Supabase JavaScript SDK to authenticate and read/write through authorized database interfaces. Supabase Postgres holds the operational data and effective-dated cost catalog. Cloudflare Workers schedule the protected weekly Supabase Edge Function; Resend delivers the generated email and PDF. GitHub Actions is manual preview/recovery only.

## Run locally

Use Node.js 20+ and a local HTTP server (no npm dependencies to install):
```sh
npm test
python -m http.server 8000
```
Open http://localhost:8000. **The checked-in client configuration targets the existing hosted project.** Use a dedicated authorized development project and synthetic data before testing writes. See setup for details.

## Project layout

- `index.html`, `record.html`, `dashboard.html`, `history.html`, `admin.html`: application pages.
- `css/`, `assets/`, `manifest.webmanifest`: presentation and mobile installation.
- `js/core/`, `js/pages/`, `js/components/`, `js/services/`, `js/utils/`, `js/i18n/`: client application, data access, pure calculation utilities and translations.
- `supabase/migrations/`, `supabase/tests/`, `supabase/functions/`: versioned database and reporting backend.
- `cloudflare/weekly-waste-scheduler/`, `.github/workflows/`: scheduled delivery and manual recovery.
- `tests/`, `docs/`: unit tests and developer documentation.

## Security and ownership

The source repository is public. Never commit secret keys, tokens, credentials, real restaurant records, recipient lists, private cost values or exports. Account access and data authorization are enforced by Supabase, not by hiding HTML. Company IT/security review, support ownership, and tested independent backup/recovery are required before broader production use. Retain the prototype and its requirements if another platform eventually replaces it.

## User Management v1.1

User Management v1.1 simplifies pilot account creation: enter a name and unique username, assign restaurant permissions, and share the generated temporary password. No email address is needed; users must change the temporary password at first sign-in. Existing email logins continue working. Email invitations/recovery are disabled until SMTP delivery is configured and verified, and are never offered for username-only accounts. See the [User Management v1 release and verification guide](docs/user-management-v1.md) for the deployed migration, testing and recovery details.
