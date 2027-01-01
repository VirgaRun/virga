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

- User deployments: one Worker per deployment with Static Assets; the cloud uses Workers for Platforms dispatch namespaces, self-host uses plain Workers through the owner's API token.
- Router Worker in front: maps hostnames to deployments (KV), handles preview URLs, rewrites, redirects, headers and instant rollback.
- Control plane: Hono API on Workers, D1 (Drizzle) for projects/teams/deployments, Durable Objects for build state and live log streaming.
- Builds: Queues feed build jobs to Cloudflare Containers; artifacts and logs land in R2.
- Custom domains and SSL: Cloudflare for SaaS custom hostnames.
- Analytics and logs: Analytics Engine plus Workers Logs / Tail Workers.

## Phases

1. Foundations: both repos, monorepo scaffold, auth, D1 schema, dashboard shell, website landing page and docs skeleton, one-click "Deploy to Cloudflare" for the control plane itself.
2. Core deploy loop: `virga deploy` CLI, GitHub App, build pipeline, preview deploy per PR, production on main, env vars, build and runtime logs, rollback.
3. Frameworks: Next.js through OpenNext, then Astro, SvelteKit, Remix/React Router, Nuxt, and plain static; `vercel.json` compatibility for easy migration.
4. Edge features: custom domains, ISR and cache purge, image optimization (Cloudflare Images), cron jobs, middleware, password-protected previews.
5. Platform: teams and roles, web analytics, speed insights, log drains, storage products (KV, R2 as Blob, D1, Postgres via Hyperdrive), edge config and flags, firewall rules, AI gateway.
6. Cloud launch: plans and billing, metering, free-tier limits, abuse detection, status page, docs and a Vercel import tool.

## Honest scope notes

- "Everything in Vercel" is years of surface; phases 1 to 3 are the usable product, 4 to 6 is parity work ordered by how often people use each feature.
- Some Vercel features have no clean Cloudflare equivalent (long-running Node functions with full Node APIs, Fluid compute, some Next.js internals); these get documented gaps rather than fake parity.
- Cheaper pricing works because Workers bill on CPU time and egress is free; the cloud plan passes that through with a thin margin.

## Decided

- Licence: AGPL-3.0 for the public repo.
- Self-host builds: both GitHub Actions and Cloudflare Containers, Actions first.
- First framework target: Next.js.

## First step once approved

- Create both repos locally, scaffold the monorepo, and get a static site deploying end to end through the CLI before anything else.

## Status (updated 2027-01-01)

- Phase 1 is built and tested locally: the monorepo, D1 schema, API with auth and tokens, router, dashboard, CLI, website and docs.
- A static site deploys end to end through `virga deploy`; the website in `apps/web` is deployed that way.
- Added `apps/platform`: one Worker combining dashboard, API and router, so a self-hosted install is a single deploy. The cloud can still split them later.
- Static deployments are served from R2 through the router rather than as one Worker per deployment. Per-deployment Workers arrive with builds and server code in phases 2 and 3.
- Not created yet: `apps/builder`, `packages/adapters` (phases 2 and 3).
- Not yet exercised: installing into a live Cloudflare account, the "Deploy to Cloudflare" button (needs the public repository URL), and GitHub sign-in against the real GitHub.
- Done early from phase 2: promote and rollback.
- Domain: the website is `virga.run`. For Virga Cloud, customer deployments should live on a separate registrable domain from the dashboard (and that domain should be submitted to the Public Suffix List), so that customer sites cannot set or read cookies for the dashboard or for each other.
- Open question before accepting outside contributions: a contributor licence agreement, so the AGPL core and the private cloud code can keep being combined.
