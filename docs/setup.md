# Local preview

1. Clone the repository.
2. From its root, run `python -m http.server 8000` (Python 3) and visit http://localhost:8000. Do not open pages as file:// URLs because browser module loading requires HTTP.
3. Run `npm test` with Node 20+ to test measurement utilities.
4. For GitHub Pages, select Settings > Pages > Deploy from a branch > main > /(root), then save. This is optional; the architecture milestone does not enable hosting automatically. All routes use relative URLs.

No Supabase configuration or credentials are required for this static preview. Database access, login, redirects and authorization are intentionally not implemented yet. Do not enter actual research records in a public preview or commit exports to the repo.
