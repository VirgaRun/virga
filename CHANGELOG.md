# Changelog

Notable changes to Virga are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Virga has not made a versioned release yet.

## Unreleased

### Added

- Platform Worker combining the dashboard, API and deployment router
- Static deployments from the CLI, with a preview URL per deployment and a production URL per project
- Content-addressed uploads, stored per team, so repeat deploys only send changed files
- GitHub sign-in, access tokens, and a bootstrap token for first-run setup
- Dashboard for projects, deployments and access tokens
- `virga` CLI: `login`, `logout`, `whoami`, `deploy`, `projects`
- Website and documentation
- Promote any ready deployment to production, from the dashboard, the API or `virga promote`; this is also how to roll back
- `virga deployments` lists a project's deployments
- `GET /v1/openapi.json`: an OpenAPI 3.1 description of the API, tested against the real routes
- Decision records, a Cloudflare limits reference, and a guide for installing with an AI agent
- DCO sign-off and dependency licence checks in CI, and `THIRD_PARTY_NOTICES.md`
- `pnpm github-app:setup` creates the GitHub App for an install and stores its credentials as Worker secrets
- `POST /v1/github/webhook`, which verifies GitHub's signature; events are acknowledged but not acted on yet
- CLI commands that match Vercel's: `virga` (deploy), `virga ls`, `virga rollback`, `virga project ls`, `--token`, `--yes`
- The CLI reads `vercel.json` (`outputDirectory`) and the output of `vercel build`, and names the settings it does not apply yet
- A "Migrate from Vercel" guide with the state of compatibility
- A GitHub Action (`VirgaRun/virga/action`) that deploys on push and comments the preview address on pull requests
- Deployments record the repository, branch and commit they came from; the dashboard links to the commit
- Redirects, rewrites, response headers, `cleanUrls` and `trailingSlash`, read from `virga.json` or `vercel.json` with Vercel's syntax
- Custom domains for a project (`virga domains add`, `ls`, `rm`), including apex domains. With a control host set, it alone serves the dashboard
- Remove a deployment (`virga rm`) or a whole project (`virga project rm`), from the CLI and the dashboard
- A Settings tab per project in the dashboard, with domains and project deletion
- `has` and `missing` conditions on redirects, rewrites and headers
- The GitHub Action records a GitHub deployment, so pull requests show a "View deployment" button
- GitHub Actions can deploy with no stored token: connect a repository to a project (`virga git connect`) and the workflow proves its identity to get fifteen minutes of access to that project only
- A connected repository is pinned to GitHub's permanent id, and can be limited to one production branch (`--production-branch`)
- Environment variables per project and environment, stored encrypted: `virga env ls`, `env add`, `env rm`, `env pull`, a card in project Settings, and `command: env-pull` in the GitHub Action
- Framework detection: `virga` deploys the build output of Astro, Vite, Next.js (static export), SvelteKit, Nuxt, Gatsby, Docusaurus, VitePress, Eleventy, Hugo and others with no configuration, and refuses to upload a project that has not been built
- `virga build`, and `buildCommand` and `framework` in `virga.json` and `vercel.json`
- The server refuses the example secrets from the repository on any real hostname, and the login page says so. Before, an install that kept them had a public owner token
- `virga --version`, and a plain message in place of a stack trace for an unknown option
- One-click install: "Deploy to Cloudflare" works, from a self-contained bundle on the `install` branch that is rebuilt on every merge
- `virga dev` serves a built site locally with the production router, so redirects, rewrites and headers behave as they will once deployed
- `virga link` and `virga pull`, as in the Vercel CLI
- Preview retention: `virga retention 30` removes a project's preview deployments once they are older than that
- Password protection for a project's previews or for every address: `virga protect`, a dashboard card and an API
- An MCP server at `/v1/mcp`, so an AI agent can list projects, deploy a small site, promote, and manage domains and environment variables with an access token
- Rewrites to another site are proxied, with any method, so a `vercel.json` that sends `/api/*` to a backend works unchanged
- `virga project add`
- Stored files that no deployment uses are deleted about a day after the last deployment using them is removed; deployments that never finish are removed after a day
- Logo, and a redesigned dashboard: breadcrumb header, tabs, project grid, production overview with a live preview
