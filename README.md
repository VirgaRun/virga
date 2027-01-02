<p align="center">
  <img src="apps/web/public/favicon.svg" width="96" height="96" alt="Virga logo" />
</p>

# Virga

**An open-source deployment platform that runs on your own Cloudflare account.**

Deploy a site from the command line, get a preview URL for every deploy and a production URL per project, and manage it all from a dashboard. Virga is a single Cloudflare Worker that you own, billed at Cloudflare's prices.

[Website](https://virga.run) · [Docs](https://virga.run/docs/) · [Roadmap](docs/plan.md)

[![CI](https://github.com/VirgaRun/virga/actions/workflows/ci.yml/badge.svg)](https://github.com/VirgaRun/virga/actions/workflows/ci.yml)
[![Licence: AGPL-3.0](https://img.shields.io/badge/licence-AGPL--3.0-blue.svg)](LICENSE)

> [!NOTE]
> Virga is an early preview. It deploys **static sites** today, including the output of any framework's static build. Builds on Virga's side and server-side code are planned, in the order set out in the [roadmap](docs/plan.md). [virga.run](https://virga.run) is itself served by Virga.

![The Virga dashboard showing a project's deployments](docs/images/dashboard.png)

## What it does today

- **Deploy from the CLI.** `virga deploy` uploads a folder of static files and prints its URL.
- **Deploy on every push.** A [GitHub Action](apps/web/src/pages/docs/deploy-from-github.md) deploys production from your main branch and comments a preview address on each pull request.
- **Preview and production URLs.** Every deployment keeps a permanent address. `--prod` points the project's production address at the new one.
- **Instant rollback.** Promote any earlier deployment back to production; no files are re-uploaded.
- **Custom domains.** Serve a project on a domain of your own, including the apex.
- **Redirects, rewrites and headers,** with the syntax of a `vercel.json`.
- **Made for moving from Vercel.** The CLI uses the same commands and reads your existing `vercel.json`; the [migration guide](apps/web/src/pages/docs/migrate-from-vercel.md) lists what works.
- **Dashboard.** Projects, deployments, domains and access tokens, with GitHub sign-in.
- **Yours.** One Worker with D1, KV and R2, all inside your own Cloudflare account.

## Quick start

Try it on your machine. You need Node.js 22.23 or newer and pnpm.

```sh
git clone https://github.com/VirgaRun/virga.git
cd virga
pnpm install
cp apps/platform/.dev.vars.example apps/platform/.dev.vars
pnpm dev
```

Open `http://localhost:8787` and sign in with the `VIRGA_BOOTSTRAP_TOKEN` from `apps/platform/.dev.vars`.

Then deploy something. In a second terminal, this deploys Virga's own website to your local Virga:

```sh
pnpm build
export VIRGA_API_URL=http://localhost:8787
export VIRGA_TOKEN=change-me-to-a-long-random-string
cd apps/web && node ../../packages/cli/dist/virga.js deploy --prod
```

It is now live at `http://virga-site.localhost:8787`.

To run Virga for real, install it into your Cloudflare account with one click, then follow the [self-hosting guide](apps/web/src/pages/docs/self-hosting.md) to connect your domain:

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/VirgaRun/virga/tree/install)

## How it works

```mermaid
flowchart LR
  cli[virga CLI] -->|files + manifest| api
  browser[Dashboard] --> api
  visitor[Site visitor] --> router

  subgraph worker[Virga Worker]
    api[API]
    router[Router]
  end

  api --> d1[(D1: projects, teams, tokens)]
  api --> r2[(R2: file contents)]
  api --> kv[(KV: hostnames, manifests)]
  router --> kv
  router --> r2
```

The Worker looks at each request's hostname. Your control hostname gets the dashboard and the API; every other hostname under your deploy domain is looked up in KV and served from R2. The [architecture guide](apps/web/src/pages/docs/architecture.md) goes through it step by step.

## Documentation

| Guide                                                   | For                                     |
| ------------------------------------------------------- | --------------------------------------- |
| [Introduction](apps/web/src/pages/docs/index.md)        | What Virga is and what it does today    |
| [Self-hosting](apps/web/src/pages/docs/self-hosting.md) | Installing into your Cloudflare account |
| [CLI](apps/web/src/pages/docs/cli.md)                   | Logging in, deploying, using it from CI |
| [HTTP API](apps/web/src/pages/docs/api.md)              | Scripting and integrations              |
| [Architecture](apps/web/src/pages/docs/architecture.md) | How it is built, and why                |
| [Plan and status](docs/plan.md)                         | Where the project is going              |

## Repository layout

| Path              | What it is                                              |
| ----------------- | ------------------------------------------------------- |
| `apps/platform`   | The deployable Worker: dashboard, API and router in one |
| `apps/api`        | Control-plane API                                       |
| `apps/router`     | Serves hosted sites from KV and R2                      |
| `apps/dashboard`  | Web dashboard                                           |
| `apps/web`        | Website and docs                                        |
| `packages/cli`    | The `virga` command line                                |
| `packages/config` | Shared validation rules                                 |
| `packages/db`     | Database schema and migrations                          |

## Roadmap

1. **Foundations** (done): static deploys, dashboard, CLI, rollback
2. **The deploy loop** (in progress): deploys from GitHub and custom domains work; builds on Cloudflare, environment variables and logs are next
3. **Frameworks:** Next.js first, then Astro, SvelteKit, React Router and Nuxt
4. **Edge features:** server-side code, image optimisation, cron jobs
5. **Platform:** team roles, analytics, storage add-ons
6. **Virga Cloud:** a hosted option for people who would rather not self-host

Details are in [docs/plan.md](docs/plan.md).

## Contributing

Contributions are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md); it covers setup, the checks CI runs, and how to propose larger changes. Everyone taking part is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

Found a security problem? Please report it privately, as described in [SECURITY.md](SECURITY.md).

## Licence

Virga is free software under the [GNU Affero General Public License v3.0](LICENSE).
