# AGENTS.md

Guidance for AI agents and new contributors working in this repository.

## What this is

Virga is an open-source deployment platform (in the spirit of Vercel) that runs on Cloudflare. This is the **public** repository, licensed AGPL-3.0. A separate private repository, `virga-cloud`, holds only what the hosted service needs (billing, metering, abuse controls). The plan and roadmap are in `docs/plan.md`; read it before starting anything large.

Current state: phase 2 of the plan. Static sites deploy end to end from the CLI and from GitHub Actions, with custom domains and `vercel.json` routing. There is no build pipeline on Virga's side, no server-side code and no framework adapter yet.

## Layout

- `apps/platform` — the deployable all-in-one Worker (`wrangler.jsonc` lives here). Dispatches by hostname to the router, the API, or the dashboard's static files.
- `apps/api` — the control-plane API (Hono), mounted at `/v1`. A library; it has no Worker config of its own.
- `apps/router` — serves hosted sites: hostname → KV → R2. A library, and the hot path for every visitor.
- `apps/dashboard` — React + Vite single-page app, served by the platform Worker.
- `apps/web` — the public website and docs (Astro, static). Merging a change to it deploys virga.run through `.github/workflows/deploy-website.yml`, using Virga itself.
- `packages/cli` — the `virga` command line (Node, bundled with esbuild).
- `action` — the "Deploy to Virga" GitHub Action: a shell script around a committed copy of the CLI bundle (`action/dist`). After changing `packages/cli` or `packages/config`, run `pnpm action:build` and commit the result; CI checks it.
- `packages/config` — validation rules shared by the CLI and the API (project names, manifests, `virga.json`).
- `packages/db` — Drizzle schema for D1, generated SQL migrations, and the KV/R2 key helpers.

Planned but not created yet: `apps/builder`, `packages/adapters`.

## Commands

Run from the repository root. Node 22.23+ and pnpm are required.

- `pnpm install`
- `pnpm dev` — builds the dashboard, applies local migrations, runs the platform Worker on `http://localhost:8787`. Needs `apps/platform/.dev.vars` (copy `.dev.vars.example`).
- `pnpm test` — all tests. `apps/platform/test` runs the whole Worker against local D1, KV and R2.
- `pnpm typecheck`
- `pnpm build`
- `pnpm lint` / `pnpm format` — Biome lint and formatting; `format` applies fixes.
- `pnpm check` — lint, typecheck, test and build: exactly what CI runs. Run it before finishing any change.
- `pnpm github-app:setup --control <url> [--org <org>]` — create the GitHub App for an install and store its credentials as Worker secrets.
- `pnpm db:generate` — regenerate SQL migrations after changing `packages/db/src/schema.ts`.

To try a deploy locally: `VIRGA_API_URL=http://localhost:8787 VIRGA_TOKEN=<bootstrap token> node packages/cli/dist/virga.js deploy apps/web/dist --project demo`.

## How a deployment works

1. `POST /v1/deployments` with a manifest (`path`, `sha256`, `size` per file). The API answers with the hashes it does not have yet.
2. `PUT /v1/blobs/:sha256` for each missing file. The server re-hashes the bytes.
3. `POST /v1/deployments/:id/finalize` writes the manifest and hostnames to KV. Only then is the deployment reachable.

4. `POST /v1/deployments/:id/promote` repoints the production hostname at any ready deployment (promote and rollback are the same operation).

Hostnames: a deployment is `<project>--<id>.<DEPLOY_DOMAIN>`; production is `<project>.<DEPLOY_DOMAIN>`.

## Rules that must keep holding

These are security and correctness invariants. Changing one needs a deliberate decision, not a refactor.

- **Blobs are per team.** R2 keys are `blobs/<teamId>/<sha256>` and a team must upload bytes itself. Never deduplicate across teams: knowing a hash must not grant access to a file.
- **Project names cannot contain `--`.** That is what stops a project's production hostname from colliding with another project's deployment hostname.
- **Every query is scoped by `teamId`** taken from the authenticated principal, never from the request body.
- **Tokens and session ids are stored only as SHA-256 hashes.** The raw value is returned once.
- **Cookie-authenticated writes check `Origin`.** Bearer-token requests do not need it.
- **Manifest before hostname.** Write `manifest:<id>` to KV before any `host:` key points at it.
- **The CLI never uploads dotfiles, `node_modules` or symlink targets.** Do not relax this without an explicit opt-in.
- **A stored file is deleted only by `collectGarbage`.** Counts of the deployments using a file change only in the same database transaction as the deployment's counted flag or the deletion of its row (`apps/api/src/blobs.ts`). Do not delete from the `blobs` table or the file store anywhere else; read decision record 0011 first.
- **Environment variable values are secrets.** They are encrypted before they reach the database (`apps/api/src/envvars.ts`), returned only with `values=true`, and never logged, put in an error message or shown in the dashboard.
- **No example value may work as a secret.** "Deploy to Cloudflare" offers the values in `.dev.vars.example` as defaults. `apps/api/src/placeholders.ts` refuses them on any hostname but localhost; read a secret through `usableSecret`, and add any new example value there.
- **Project-scoped tokens are closed by default.** `SCOPED_ALLOWED` in `apps/api/src/auth.ts` lists what they may call; a handler they can reach must also check the project (`findProject`, `checkScope`). Adding a route does not open it to them.
- **The MCP server has no rules of its own.** Each tool in `apps/api/src/mcp.ts` calls the HTTP API in-process with the caller's token. Never give it database access or a permission check of its own, and never return an environment variable's value from a tool.
- **Host records are built in one place.** `hostRecord` in `apps/api/src/protection.ts` decides whether a hostname asks for the project's password. Never write a host record to KV without it, or a protected site is served openly. The router must decide on the password before it reads or proxies anything.
- **Only `CONTROL_HOST` serves the dashboard and API** once it is set; every other hostname goes to the router. Never let a site's hostname fall through to the dashboard.
- **The router names no Cloudflare types.** It reads storage through `RouteStore` and `FileStore` and imports `@virga/db/store` and `@virga/db/protection`, never `@virga/db` (which brings the database). `virga dev` runs the router in Node; keep it that way.
- **The router stays small.** It runs on every request to every hosted site: no database queries, and no subrequest other than the one a rewrite to another site needs. Routing rules are compiled by the API and travel inside the manifest for this reason.
- **A visitor never chooses where a request is proxied.** The site of a rewrite to another site comes whole from the deployment's configuration, is checked at deploy time, and captured values are filled into the path and query only (`splitExternalDestination`).
- **A redirect destination built from a captured value is normalised** (`fillDestination`), so a visitor can never be sent to `//another-site`.

## Conventions

- Vercel compatibility is a requirement: use Vercel's command names, flags, `vercel.json` keys and variable names wherever Virga has the feature, and update `apps/web/src/pages/docs/migrate-from-vercel.md` in the same change. Never silently ignore a Vercel setting; warn.
- Decisions are recorded in `docs/architecture/decisions`. Read the relevant ones before changing routing, storage, hostnames or licensing; a change that contradicts one needs a new record.
- The API contract is `apps/api/src/openapi.ts`. Add, change or remove a route and its description together; a test fails otherwise.
- Platform limits the code relies on are listed in `docs/architecture/cloudflare-limits.md`. Add to it when you learn one.
- Commits are signed off (`git commit -s`); CI checks this on pull requests.
- After adding or removing a dependency run `pnpm licenses:write`.

- TypeScript everywhere, strict mode, ES modules. Workspace packages export their TypeScript source directly; bundlers (wrangler, Vite, esbuild) compile it.
- Validation that both the CLI and API need belongs in `packages/config`.
- API errors are thrown as `HttpError` and rendered as `{ "error": { "message": "..." } }`. Messages are written for the person using the CLI.
- Schema changes: edit `schema.ts`, run `pnpm db:generate`, commit the generated SQL. Never edit an applied migration.
- New dependencies: prefer none. pnpm's minimum-release-age check is on; do not add exclusions to get a brand-new version in.
- Secrets live in `.dev.vars` locally and Worker secrets in production. Never commit them, and never log tokens.
- Tests accompany behaviour changes. Anything touching auth, team scoping or routing needs a test in `apps/platform/test`.

## Public and private boundary

- Nothing in this repository may import from, or depend on, `virga-cloud`.
- Cloud-only concerns (billing, plans, quotas, abuse detection) do not belong here. If the core needs a seam for them, add a neutral extension point here and implement it in the private repository.
- The website (`apps/web`) must describe only what exists, and label the rest as planned.

## Verified on live Cloudflare, and not

Run on a real account: `wrangler deploy` creating the D1 database, KV namespace and R2 bucket; remote migrations; secrets; custom domains for the dashboard and for a project (including an apex); a wildcard DNS record and Worker route, with preview and production addresses opened through it; `pnpm github-app:setup`; signing in with GitHub, with the first user becoming owner; the GitHub Action deploying on push and commenting on a pull request; redirects, rewrites, headers and `cleanUrls` from a `vercel.json`; moving an install to a different deploy domain and control host.

Not yet exercised: a real webhook delivery from GitHub, and the "Deploy to Cloudflare" button. Treat the first use of each as a test and update `apps/web/src/pages/docs/self-hosting.md` with what you learn.
