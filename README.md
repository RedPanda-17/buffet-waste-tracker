# Buffet Waste Tracker

Standalone buffet waste tracking application designed to collect historical waste data and operational observations for research and continuous improvement.

**Current milestone: architecture preview (0.1.0).** Navigation and responsive page shells are available; data controls are disabled until authentication and database security are implemented. No live data, simulated records or actual submissions are present.

## Project layout

- `index.html`, `dashboard.html`, `record.html`, `history.html`, `admin.html`: separate application pages.
- `css/`: shared styles and design tokens.
- `js/core/`, `js/pages/`, `js/components/`, `js/services/`, `js/utils/`: modular application code.
- `supabase/`: planned schema migrations and security tests.
- `tests/`: unit tests.
- `docs/`: architecture, draft data dictionary and setup instructions.

See [architecture](docs/architecture.md), [data dictionary](docs/data-dictionary.md) and [setup](docs/setup.md). Run `npm test` with Node 20+ (no dependencies to install). Serve files over HTTP for local preview.

This is an independent research prototype. Internal company reporting stays outside the application. Keep credentials, actual restaurant records and exports out of the public repository.
