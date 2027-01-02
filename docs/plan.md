# Virga: open-source Vercel on Cloudflare

## Shape

- Two repos: `virga` (public, the whole platform) and `virga-cloud` (private, only what the hosted service needs).
- The private repo pulls in the public one as a dependency and adds to it; it never forks it, so self-hosters get the same core the cloud runs.
- Public repo is a pnpm + Turborepo TypeScript monorepo: `apps/api`, `apps/dashboard`, `apps/builder`, `apps/router`, `apps/web`, `packages/cli`, `packages/adapters`, `packages/config`, `packages/db`.
- Private repo holds billing (Stripe), usage metering and quotas, abuse controls, SSO/SAML and ops tooling.

## Website

- `apps/web` in the public repo: landing page, docs, self-host guide with the "Deploy to Cloudflare" button, cloud pricing, changelog and blog.
- Built with Astro and deployed on Virga itself, so the site is the first real customer of the platform.
- Landing page and a docs skeleton ship in phase 1 (hosted on plain Workers until the deploy loop exists); pricing and sign-up links arrive with the cloud launch in phase 6.

## Cloudflare mapping

- User deployments with server code: one ordinary Worker per deployment, created through the owner's API token, for every install including the hosted service to begin with (decided 2027-01-02). Ordinary Workers are capped per account (100 scripts on the free plan, 500 on the paid one), so old previews must be removed to stay under it. To do: move to Workers for Platforms dispatch namespaces ($25 a month, 1,000 scripts included, then $0.02 each) behind the same interface, once the script limit or isolation of untrusted code requires it. Static deployments need neither: the platform Worker serves them.
- Router Worker in front: maps hostnames to deployments (KV), handles preview URLs, rewrites, redirects, headers and instant rollback.
- Control plane: Hono API on Workers, D1 (Drizzle) for projects/teams/deployments, Durable Objects for build state and live log streaming.
- Builds: Queues feed build jobs to Cloudflare Containers; artifacts and logs land in R2.
- Custom domains and SSL: Cloudflare for SaaS custom hostnames.
- Analytics and logs: Analytics Engine plus Workers Logs / Tail Workers.

## Phases

1. Foundations: both repos, monorepo scaffold, auth, D1 schema, dashboard shell, website landing page and docs skeleton, one-click "Deploy to Cloudflare" for the control plane itself.
2. Core deploy loop: `virga deploy` CLI, GitHub App, build pipeline, preview deploy per PR, production on main, env vars, build and runtime logs, rollback.
3. Frameworks: Next.js through OpenNext, then Astro, SvelteKit, Remix/React Router, Nuxt, and plain static; `vercel.json` compatibility for easy migration.
4. Edge features: custom domains, ISR and cache purge, image optimization (Cloudflare Images), cron jobs, middleware, password-protected previews (done early, decision record 0015).
5. Platform: teams and roles, web analytics, speed insights, log drains, storage products (KV, R2 as Blob, D1, Postgres via Hyperdrive), edge config and flags, firewall rules, AI gateway.
6. Cloud launch: plans and billing, metering, free-tier limits, abuse detection, status page, docs and a Vercel import tool.

## Honest scope notes

- "Everything in Vercel" is years of surface; phases 1 to 3 are the usable product, 4 to 6 is parity work ordered by how often people use each feature.
- Some Vercel features have no clean Cloudflare equivalent (long-running Node functions with full Node APIs, Fluid compute, some Next.js internals); these get documented gaps rather than fake parity.
- Cheaper pricing works because Workers bill on CPU time and egress is free; the cloud plan passes that through with a thin margin.

## Vercel compatibility

A project on Vercel should move to Virga without being rewritten. This is a requirement on every phase, not a phase of its own. The public state of it is the "Migrate from Vercel" docs page, which changes in the same pull request as the feature.

- CLI: the same command names and flags as `vercel` wherever Virga has the feature (`virga`, `--prod`, `ls`, `promote`, `rollback`, `env`, `domains`, `logs`, `dev`, `build`, `pull`, `link`). Done for deploy, list, promote, rollback, remove, `project`, `domains`, `env`, `pull`, `link`, `build`, `dev` and `git connect`; `logs` is open.
- Configuration: `vercel.json` is read as it is. `outputDirectory`, `redirects`, `rewrites`, `headers`, `cleanUrls` and `trailingSlash` are applied. `has` and `missing` conditions are applied too. Rewrites to another site are proxied (decision record 0013). Still to do: checking each rule type against Vercel's documented examples. A setting that is not applied is always reported, never ignored.
- Build Output API: `.vercel/output` is the build contract. Static files are read today; functions and `config.json` routes arrive with server-side code. Framework builds produce this format, so anything that builds for Vercel deploys to Virga.
- Environment: the `VERCEL_*` system variables are set under the same names next to `VIRGA_*` ones, and `.env` handling matches.
- Runtime: the Node.js function signature and Edge/Middleware APIs are supported on Workers; the differences that cannot be hidden are documented.
- Storage: adapters so code written for Vercel Blob, KV and Edge Config runs against R2 and KV.
- Import: a command that reads a Vercel project through Vercel's API and recreates its settings, environment variables and domains on Virga (phase 4).

## Cross-cutting work

Work that is not a feature of one phase but has to be in place by the end, with the phase each lands in.

Sign-in and access

- Email sign-in codes and Google sign-in, next to GitHub (phase 2).
- OpenID Connect single sign-on, so a team can use its own identity provider (phase 5; in the open-source core, not cloud-only).
- Optional Cloudflare Access lock on the dashboard and API: only the team's enrolled devices get in, with a setup guide; the CLI and CI keep working through tokens (phase 4).
- First-run setup in the browser with a one-time setup code, replacing the bootstrap token for one-click installs (phase 2).

AI agents

- MCP server on the control host (done, decision record 0014): list projects, deploy a small site, promote, domains, environment variables, repositories. Reading logs follows when there are logs to read (phase 3).
- Agent plugin and skills in the repository: `virga-deploy`, `virga-self-host`, `virga-api` (phase 3).
- "Set up with an AI agent" guide: a page an agent can follow to install Virga end to end (done).
- Webhooks and scoped API keys for deployment events (phase 4).

Engineering practice

- Architecture decision records in `docs/architecture/decisions` (done, ongoing).
- OpenAPI document as the API contract, tested against the routes (done); a generated client (phase 2).
- A Cloudflare limits document (done, ongoing).
- Preview workflow in CI: deploy to a real Cloudflare account, verify, tear down (phase 2).
- End-to-end tests, accessibility tests, and a design system document (phases 2 to 3).
- A written security review at the end of each phase, and a known-issues page.
- Licensing: DCO sign-off, third-party notices, a licence check in CI (done).
- Release notes for every version, from the first tagged release.

Operations docs

- Backup and restore, monitoring and health checks, abuse limits, upgrading (phase 4).

Website and cloud

- Pages: features, pricing, compare, security, integrations, about, support (phase 6; compare and security earlier).
- The website in several languages, with a sitemap (phase 6).
- Usage analytics on the website only, asked first in the UK, EEA and Switzerland; never in the dashboard and never on customers' deployments (phase 6).
- Legal set: privacy policy, terms, data processing agreement, subprocessors, records of processing (phase 6, before taking any cloud customer).

## Decided

- Licence: AGPL-3.0 for the public repo.
- Self-host builds: both GitHub Actions and Cloudflare Containers, Actions first.
- First framework target: Next.js.

## First step once approved

- Create both repos locally, scaffold the monorepo, and get a static site deploying end to end through the CLI before anything else.

## Status (updated 2027-01-02)

- Phase 1 is built and tested locally: the monorepo, D1 schema, API with auth and tokens, router, dashboard, CLI, website and docs.
- A static site deploys end to end through `virga deploy`; the website in `apps/web` is deployed that way.
- Added `apps/platform`: one Worker combining dashboard, API and router, so a self-hosted install is a single deploy. The cloud can still split them later.
- Static deployments are served from R2 through the router rather than as one Worker per deployment. Per-deployment Workers arrive with builds and server code in phases 2 and 3.
- Not created yet: `apps/builder`, `packages/adapters` (phases 2 and 3).
- A first install on a live Cloudflare account works: Worker, storage, migrations, secrets and a dashboard hostname. The wildcard route for deployment hostnames works. Not yet exercised: the "Deploy to Cloudflare" button.
- "Deploy to Cloudflare" was tried on a live account (2027-01-02) and failed when pointed at `apps/platform`: Cloudflare copies that one directory into a new repository, where the workspace packages are missing. The button is to point at the `install` branch, a built and self-contained copy published on every merge (`tooling/install-bundle.mjs`); that copy deploys with `npm run deploy` on a live account. The button was then run against that branch and produced a working install (resources created, nine migrations applied, login with the secret typed into the form); it is shown on the website and in the self-hosting guide.
- Deploy from GitHub: an Action in `action/` deploys on push and comments the preview address on pull requests; deployments record repository, branch and commit. Builds run in the user's GitHub Actions. A repository can be connected to a project (dashboard or `virga git connect`), after which its workflows deploy with no stored token, optionally with production limited to one branch; the Action records GitHub deployments. Still to do: adding the workflow file for the user, builds on Cloudflare.
- GitHub App: a setup command creates it from a manifest; the webhook endpoint verifies signatures. Acting on push and pull request events is the next piece of phase 2.
- Done early from phase 2: promote and rollback.
- Environment variables: stored encrypted per project and environment, managed with `virga env` and the dashboard, fetched into a build with `virga env pull`. Injecting them into builds and functions waits for those.
- Done early from phase 4: custom domains (without ownership verification), and `vercel.json` redirects, rewrites and headers.
- Stored files that no deployment uses are collected by an hourly run (decision record 0011).
- Also done early: password protection for previews or whole sites (0015), preview retention (0016), rewrites proxied to another site (0013), and an MCP server for AI agents (0014).
- The live install at `virga.run` serves the website, which deploys itself from this repository on every merge.
- Domain: the website is `virga.run`. For Virga Cloud, customer deployments should live on a separate registrable domain from the dashboard (and that domain should be submitted to the Public Suffix List), so that customer sites cannot set or read cookies for the dashboard or for each other.
- Contributions are accepted under the DCO; see decision record 0006 for what that means for the private cloud code.
