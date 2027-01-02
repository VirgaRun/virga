---

layout: ../../layouts/Docs.astro
title: Migrate from Vercel
description: What already works unchanged when you move a project from Vercel to Virga, and what does not yet.
---

The goal is that a project on Vercel moves to Virga without being rewritten: the same configuration file, the same commands, the same environment variable names. This page is the honest state of that goal. It is updated with every release.

## Moving a static site today

In the project directory, build as you do now, then deploy with Virga:

```sh
npm run build
virga --prod
```

Virga finds what to upload by itself. The first match wins:

1. `virga.json`, if you have added one
2. `outputDirectory` in your `vercel.json`
3. `.vercel/output/static`, the result of `vercel build`
4. the directory your framework's build writes, for the [frameworks Virga knows](/docs/frameworks/)
5. the current directory

Build before you deploy: `virga build` runs your `buildCommand` from `vercel.json`, or your `build` script. A project that has not been built is not uploaded.

Redirects, rewrites, headers, `cleanUrls` and `trailingSlash` from your `vercel.json` are applied as they are. If the file has settings Virga does not apply yet, the CLI names them before it deploys. It never ignores them silently.

## Commands

| Vercel                                                          | Virga                                                         | Status                                                                                                                                                                |
| --------------------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vercel`                                                        | `virga`                                                       | Works                                                                                                                                                                 |
| `vercel --prod`                                                 | `virga --prod`                                                | Works                                                                                                                                                                 |
| `vercel deploy [dir]`                                           | `virga deploy [dir]`                                          | Works                                                                                                                                                                 |
| `vercel ls`                                                     | `virga ls`                                                    | Works                                                                                                                                                                 |
| `vercel promote <url>`                                          | `virga promote <url>`                                         | Works                                                                                                                                                                 |
| `vercel rollback [url]`                                         | `virga rollback [url]`                                        | Works                                                                                                                                                                 |
| `vercel project ls`, `project rm`                               | `virga project ls`, `project rm`                              | Works                                                                                                                                                                 |
| `vercel remove <deployment>`                                    | `virga rm <deployment>`                                       | Works                                                                                                                                                                 |
| `vercel whoami`, `login`, `logout`                              | the same                                                      | Works; login uses a token                                                                                                                                             |
| `--token`, `-t`, `--yes`, `-y`                                  | the same                                                      | Works                                                                                                                                                                 |
| `vercel deploy --prebuilt`                                      | `virga`                                                       | Static files only                                                                                                                                                     |
| `vercel build`                                                  | `virga build`                                                 | Runs your build command. It does not write `.vercel/output`; your framework writes its usual directory                                                                |
| `vercel dev`                                                    | `virga dev`                                                   | Serves the built site locally with its redirects, rewrites and headers. It does not run your framework's dev server or functions; use the framework's own for editing |
| `vercel env ls`, `env add`, `env rm`, `env pull`, `vercel pull` | `virga env ls`, `env add`, `env rm`, `env pull`, `virga pull` | Works, with the same three environments. `virga pull` writes the variables to `.env.local`; there are no project settings to fetch                                    |
| `vercel domains add`, `ls`, `rm`                                | `virga domains add`, `ls`, `rm`                               | Works; on your own install you also route the domain to the Worker                                                                                                    |
| `vercel alias`, `certs`                                         |                                                               | Not needed: certificates come from Cloudflare                                                                                                                         |
| `vercel logs`, `inspect`                                        |                                                               | Planned                                                                                                                                                               |
| `vercel link`                                                   | `virga link [project]`                                        | Works: writes the project name to `virga.json` and creates the project if needed. Optional, because the name also comes from `--project` or the directory name        |
| `vercel git connect`, `git disconnect`                          | `virga git connect`, `git disconnect`                         | Works; it lets the repository's workflows deploy without a token                                                                                                      |
| `vercel project add`                                            | `virga project add`                                           | Works                                                                                                                                                                 |

## `vercel.json`

| Setting                                   | Status                                                                                                   |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `outputDirectory`                         | Applied                                                                                                  |
| `redirects`, `rewrites`, `headers`        | Applied, including `has` and `missing` conditions. A rewrite to another site is proxied, with any method |
| `cleanUrls`, `trailingSlash`              | Applied                                                                                                  |
| `buildCommand`, `framework`               | Applied: `virga build` runs the command, and `framework` picks the preset. Framework names are Vercel's  |
| `installCommand`, `ignoreCommand`         | Planned, with builds on Virga. Install dependencies yourself before `virga build`                        |
| `functions`, `crons`, `regions`, `images` | Planned, with server-side code                                                                           |

## The platform

| On Vercel                                                 | On Virga                                               | Status                                                                                                                                                                                           |
| --------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Preview and production deployments                        | The same                                               | Works                                                                                                                                                                                            |
| Instant rollback                                          | `virga rollback`                                       | Works                                                                                                                                                                                            |
| Immutable URL per deployment                              | The same                                               | Works                                                                                                                                                                                            |
| Deploy on `git push`, previews on pull requests           | A [GitHub Actions workflow](/docs/deploy-from-github/) | Works; you add the workflow file. Connecting a repository from the dashboard is planned                                                                                                          |
| Environment variables per environment                     |                                                        | Works for builds: set them with `virga env add` or in the dashboard, fetch them with `virga env pull`. Values that Vercel marks "sensitive" are not exported by Vercel and must be entered again |
| Custom domains and certificates                           | `virga domains add`                                    | Works. The hosted service will add domain verification                                                                                                                                           |
| Framework builds: Next.js, Astro, SvelteKit and others    |                                                        | Planned, Next.js first                                                                                                                                                                           |
| Serverless and Edge Functions, Middleware                 | Workers                                                | Planned                                                                                                                                                                                          |
| Cron Jobs                                                 |                                                        | Planned                                                                                                                                                                                          |
| Blob, KV, Postgres, Edge Config                           | R2, KV, D1                                             | Planned                                                                                                                                                                                          |
| Image Optimization                                        |                                                        | Planned                                                                                                                                                                                          |
| Logs, analytics, speed insights                           |                                                        | Planned                                                                                                                                                                                          |
| `VERCEL_URL`, `VERCEL_ENV` and the other system variables | Set under the same names, next to `VIRGA_` ones        | Planned, with builds                                                                                                                                                                             |
| Build Output API (`.vercel/output`)                       | Static part read today                                 | Functions planned                                                                                                                                                                                |

## What will differ

Virga runs on Cloudflare Workers, not on AWS Lambda. Code that depends on a full Node.js runtime, on a specific region, or on Vercel-only packages may need changes when server-side support arrives. Each such difference will be listed here rather than discovered in production.
