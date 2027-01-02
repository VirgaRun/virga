---

layout: ../../layouts/Docs.astro
title: Self-hosting
description: Install Virga into your own Cloudflare account, or run it on your laptop.
---

> Virga is an early preview. Every step on this page has been run on a live Cloudflare account, including the "Deploy to Cloudflare" button. Please report anything that differs.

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

**With one click.**

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/VirgaRun/virga/tree/install)

Cloudflare copies a ready-built Virga into a new repository in your GitHub or GitLab account, creates the Worker with its D1 database, KV namespace and R2 bucket, and applies the database migrations. The form asks for three values:

| Name                    | What to enter                                                                                                     |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `DEPLOY_DOMAIN`         | The domain your sites will live under, for example `example.com`                                                  |
| `VIRGA_BOOTSTRAP_TOKEN` | Your owner password for the first login: a long random string you make up (16 characters or more)                 |
| `VIRGA_ENV_KEY`         | Another long random string (32 characters or more). It encrypts your projects' environment variables; keep a copy |

If you already have a D1 database or R2 bucket called `virga`, the form selects it: choose **Create new** instead, unless you mean to reuse it. When the build finishes, continue with step 3; in step 2 only `CONTROL_HOST` is left to set, in the Worker's **Settings → Variables and Secrets**.

To update later, replace the files in your new repository with a newer copy of the [`install` branch](https://github.com/VirgaRun/virga/tree/install); every push deploys.

**Or from a terminal.**

```sh
git clone https://github.com/VirgaRun/virga.git
cd virga
pnpm install
cd apps/platform
pnpm run deploy
```

This builds the dashboard, deploys a Worker named `virga`, creates its D1 database, KV namespace and R2 bucket, and applies the database migrations.

### 2. Configure it

Each of these is stored with `pnpm exec wrangler secret put <NAME>`. Use values of your own: the example values in the repository are public, and the server refuses them on any hostname but `localhost`.

| Name                    | Value                                                                                                                                                                                                                                                |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DEPLOY_DOMAIN`         | The domain your sites live under, for example `example.com`                                                                                                                                                                                          |
| `CONTROL_HOST`          | The hostname of the dashboard, for example `virga.example.com`                                                                                                                                                                                       |
| `VIRGA_BOOTSTRAP_TOKEN` | A long random string. It is an owner-level access token, so treat it like a password                                                                                                                                                                 |
| `VIRGA_ENV_KEY`         | A different long random string, at least 32 characters (for example from `openssl rand -base64 48`). It encrypts your projects' environment variables. Keep a copy: if it is lost or changed, the stored values cannot be read and must be set again |
| `ALLOW_SIGNUPS`         | Optional. `true` lets any GitHub user sign up and get their own team. Otherwise only the first person to sign in gets access                                                                                                                         |

### 3. Give it hostnames

**The dashboard.** Attach the hostname you chose as `CONTROL_HOST`:

```sh
pnpm exec wrangler deploy --domain virga.example.com
```

Cloudflare creates the DNS record and the certificate. A later plain `wrangler deploy` keeps the hostname. A later deploy with `--domain` replaces the list: hostnames you leave out are detached and their DNS records removed, so name every hostname you want each time you use the flag.

**Your sites.** Every deployment gets its own hostname under the deploy domain, so the whole domain has to reach Virga. In the Cloudflare dashboard, for the zone of your deploy domain:

1. Add a proxied wildcard DNS record: type `AAAA`, name `*`, content `100::`.
2. Add a Worker route `*.example.com/*` pointing at the `virga` Worker. From the command line, that is one more flag on the deploy:

   ```sh
   pnpm exec wrangler deploy --domain virga.example.com --route "*.example.com/*"
   ```

That route takes over every proxied subdomain of the zone that has no more specific route of its own. Use a domain that exists only for deployments, or check what else is on the zone first.

Cloudflare's free Universal SSL certificate covers `*.example.com`. A deeper wildcard such as `*.apps.example.com` needs an Advanced Certificate.

If you cannot use a wildcard yet, you can attach individual hostnames instead, for example `--domain my-site.example.com`. Production addresses then work one by one; per-deployment preview addresses do not.

Deploying with a custom domain turns the Worker's `workers.dev` address off. Set `"workers_dev": true` in `apps/platform/wrangler.jsonc` if you want to keep it.

### 4. Deploy something

```sh
virga login --api https://virga.example.com
virga deploy ./dist --project my-site --prod
```

## Custom domains

To serve a project on another domain, do two things.

1. Tell Virga which project the domain belongs to:

   ```sh
   virga domains add example.com my-site
   ```

2. Route the domain to the Worker. The domain's DNS must be on the same Cloudflare account. Name every hostname the Worker should keep, because the list is replaced each time:

   ```sh
   cd apps/platform
   pnpm exec wrangler deploy --domain virga.example.com --domain example.com --domain www.example.com
   ```

Cloudflare creates the DNS records and certificates. Once `CONTROL_HOST` is set, it is the only address that shows the dashboard; every other hostname is treated as a site.

## Connect GitHub

Signing in to the dashboard with GitHub, and the coming Git integration, use a GitHub App that belongs to you. One command creates it with the right settings and stores its credentials on your Worker:

```sh
pnpm github-app:setup --control https://virga.example.com --org your-org
```

Leave out `--org` to create it under your personal account. A page opens in your browser and sends you to GitHub, where you review the app and press **Create GitHub App**. The credentials go straight from GitHub to your Worker's secrets; they are not shown or saved anywhere else.

Then sign in to your dashboard straight away. **The first person to sign in with GitHub becomes the owner**, and after that sign-ups are closed unless you set `ALLOW_SIGNUPS`.

The app asks for read access to code, and write access to pull requests, deployments and commit statuses. Today Virga uses it for sign-in and accepts its webhooks; deploying on push is on the [roadmap](/docs/roadmap/).

## Storage clean-up

Nothing to set up. Once an hour the Worker deletes stored files that no deployment has used for a day, and removes deployments that were started more than a day ago and never finished. The first runs after an update also count the files of deployments made before the update, twenty deployments per run; nothing is deleted for a team until all of its deployments are counted.

## Moving to another domain

Change the `DEPLOY_DOMAIN` and `CONTROL_HOST` secrets, route the new names as in step 3, and add the new callback and webhook addresses to your GitHub App. Then promote each project's production deployment once (`virga promote <id>`), which writes its address under the new domain. Deployments made before the move keep their old addresses.

## Updating

Pull the latest code and run `pnpm run deploy` in `apps/platform` again. Your settings and data are kept.
