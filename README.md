# Buffet Waste Tracker

Standalone buffet waste tracking application designed to collect historical waste data and operational observations for research and continuous improvement.

**Current milestone: administration implemented.** Login and administrator access were verified by the study owner. Locations, categories, products, reasons, schedules, exceptions and location assignments are configurable; live administration testing is pending. Waste entry, reporting and exports remain disabled.

## Project layout

- `index.html`, `dashboard.html`, `record.html`, `history.html`, `admin.html`: separate application pages.
- `css/`: shared styles and design tokens.
- `js/core/`, `js/pages/`, `js/components/`, `js/services/`, `js/utils/`: modular application code.
- `supabase/`: applied schema migrations and rollback-only database integration tests.
- `tests/`: unit tests.
- `docs/`: architecture, draft data dictionary and setup instructions.

See [architecture](docs/architecture.md), [data dictionary](docs/data-dictionary.md) and [setup](docs/setup.md). Run `npm test` with Node 20+ (no dependencies to install). The browser loads an exactly versioned Supabase JavaScript SDK from jsDelivr. Serve files over HTTP for local preview.

This is an independent research prototype. Internal company reporting stays outside the application. Keep credentials, actual restaurant records and exports out of the public repository.
