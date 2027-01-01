---

layout: ../../layouts/Docs.astro
title: Self-hosting
description: Install Virga into your own Cloudflare account, or run it on your laptop.
---

> These steps describe an early preview. Running locally is covered by the project's tests; installing into a live Cloudflare account follows the steps below but has had less use, so expect rough edges and please report them.

## Try it on your laptop

You need Node.js 22.23 or newer and pnpm.

```sh
git clone https://github.com/VirgaRun/virga.git
cd virga
pnpm install
cp apps/platform/.dev.vars.example apps/platform/.dev.vars
pnpm dev
```

The dashboard is now at `http://localhost:8787`. Sign in with the `VIRGA_BOOTSTRAP_TOKEN` from `.dev.vars`. Deployments are served at `http://<project>--<id>.localhost:8787`.

## Install into Cloudflare

You need a Cloudflare account and a domain whose DNS is on Cloudflare. A domain used only for deployments is simplest, because every subdomain of it will be routed to Virga.

### 1. Deploy the Worker

```sh
git clone https://github.com/VirgaRun/virga.git
cd virga
pnpm install
cd apps/platform
pnpm run deploy
```

This builds the dashboard, deploys a Worker named `virga`, creates its D1 database, KV namespace and R2 bucket, and applies the database migrations.

### 2. Configure it

Each of these is stored with `pnpm exec wrangler secret put <NAME>`:

| Name                                       | Value                                                                                                                               |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `DEPLOY_DOMAIN`                            | The domain your sites live under, for example `example.com`                                                                         |
| `CONTROL_HOST`                             | The hostname of the dashboard, for example `virga.example.com`                                                                      |
| `VIRGA_BOOTSTRAP_TOKEN`                    | A long random string. It is an owner-level access token, so treat it like a password                                                |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Optional. A GitHub OAuth app, for signing in to the dashboard. Its callback URL is `https://<CONTROL_HOST>/v1/auth/github/callback` |
| `ALLOW_SIGNUPS`                            | Optional. `true` lets any GitHub user sign up and get their own team. Otherwise only the first person to sign in gets access        |

### 3. Route your domain to it

In the Cloudflare dashboard, for the zone of your deploy domain:

1. Add a proxied wildcard DNS record: type `AAAA`, name `*`, content `100::`.
2. Add a Worker route `*.example.com/*` pointing at the `virga` Worker.

Cloudflare's free Universal SSL certificate covers `*.example.com`. A deeper wildcard such as `*.apps.example.com` needs an Advanced Certificate.

### 4. Deploy something

```sh
virga login --api https://virga.example.com
virga deploy ./dist --project my-site --prod
```

## Updating

Pull the latest code and run `pnpm run deploy` in `apps/platform` again. Your settings and data are kept.
