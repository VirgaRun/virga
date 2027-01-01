---

layout: ../../layouts/Docs.astro
title: CLI
description: Log in and deploy from the command line or from CI.
---

The CLI is not on npm yet. Build it from the repository:

```sh
pnpm install
pnpm --filter virga build
alias virga="node $PWD/packages/cli/dist/virga.js"
```

## Log in

```sh
virga login --api https://virga.example.com
```

You are asked for an access token. Create one on the **Tokens** page of the dashboard, or use the server's bootstrap token. The login is saved to `~/.config/virga/config.json`, readable only by you.

## Deploy

```sh
virga deploy ./dist --project my-site          # preview
virga deploy ./dist --project my-site --prod   # production
```

The deployment URL is printed on standard output, so scripts can capture it:

```sh
URL=$(virga deploy ./dist --project my-site)
```

### virga.json

Put a `virga.json` in your project root to skip the flags:

```json
{
  "name": "my-site",
  "outputDirectory": "dist"
}
```

Then `virga deploy`, or just `virga`, is enough.

### Projects set up for Vercel

Without a `virga.json`, the CLI reads `outputDirectory` from your `vercel.json`, or uses `.vercel/output/static` if you have run `vercel build`. Settings it does not apply yet are named before the deploy. See [Migrate from Vercel](/docs/migrate-from-vercel/).

### What is uploaded

Everything in the directory except dotfiles (such as `.env` and `.git`), `node_modules`, and symbolic links. `.well-known` is the one dot directory that is uploaded.

Limits: 20,000 files per deployment, 25 MB per file.

### How files are served

- `/about` serves `about.html`, and `/docs/` serves `docs/index.html`.
- A `404.html` at the root is used for missing pages.
- Preview deployments send `X-Robots-Tag: noindex`, so search engines skip them.

## Promote and roll back

Every deployment stays available at its own URL. To make an existing one the production deployment, promote it:

```sh
virga ls --project my-site   # list ids, newest first
virga promote k3v9x0q2ab      # or pass the deployment URL
```

To go back to the production deployment that was live before the current one:

```sh
virga rollback --project my-site
```

A rollback is a promotion of an earlier deployment. Nothing is rebuilt or re-uploaded; only the production hostname changes. Visitors see the change within about a minute.

## Other commands

```sh
virga whoami     # who the saved login is
virga projects   # list projects and their production URLs
virga logout     # forget the saved login
```

## CI

Set two environment variables instead of logging in:

```sh
VIRGA_API_URL=https://virga.example.com
VIRGA_TOKEN=vrg_...
```
