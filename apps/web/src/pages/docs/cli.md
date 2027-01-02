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

## Link a directory to a project

```sh
virga link            # uses the name in virga.json, or the directory's name
virga link my-site
```

This writes the project's name to `virga.json`, keeping whatever else the file holds, and creates the project if it does not exist. Commit the file so that everyone deploys to the same project. Linking is optional: without it, the name comes from `--project` or the directory.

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

### Frameworks

In a project built with a framework Virga knows, you need no configuration at all: `virga` uploads the directory the framework's build writes, such as `dist` for Astro and Vite or `out` for Next.js. See [Frameworks](/docs/frameworks/) for the list.

```sh
virga build     # runs your build: the "build" script, with your package manager
virga --prod
```

If the project has not been built, nothing is uploaded and the CLI tells you what is missing. It also refuses a directory that has a `package.json` and no `index.html`, which is source code, not a site. Naming the directory (`virga deploy <dir>`) always overrides both.

`virga.json` can also hold `"buildCommand"`, which `virga build` runs in place of the build script, and `"framework"`: a name from the list, or `null` to treat the project as plain files.

### Projects set up for Vercel

Without a `virga.json`, the CLI reads `outputDirectory` from your `vercel.json`, or uses `.vercel/output/static` if you have run `vercel build`. Settings it does not apply yet are named before the deploy. See [Migrate from Vercel](/docs/migrate-from-vercel/).

### Redirects, rewrites and headers

Add them to `virga.json` with the same names and syntax as in a `vercel.json`. If you have no `virga.json`, your `vercel.json` is used.

```json
{
  "name": "my-site",
  "outputDirectory": "dist",
  "cleanUrls": true,
  "trailingSlash": false,
  "redirects": [{ "source": "/blog/:slug", "destination": "/news/:slug" }],
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }],
  "headers": [
    {
      "source": "/assets/(.*)",
      "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }]
    }
  ]
}
```

- **Redirects** run first. They are permanent (308) unless `"permanent": false` (307) or a `statusCode` is given. The visitor's query string is kept.
- **Rewrites** apply only when no file matches the address, so the catch-all above serves a single-page app without hiding its assets.
- **A rewrite to another site** is passed on to it: `{ "source": "/api/:path*", "destination": "https://api.example.com/:path*" }` sends `/api/users` to your backend and returns its answer, for any method. Cookies and headers the visitor sends go along, so point it only at a site you trust. The site itself must be written out in full: a captured value can fill in the path and the query, never the domain.
- **Headers** are added to the files they match.
- `cleanUrls` redirects `/about.html` to `/about`. `trailingSlash` redirects to the form with (`true`) or without (`false`) a final slash.
- `has` and `missing` limit a rule by host, header, cookie or query parameter, as on Vercel.
- `source` matches one path segment with `:name`, any number with `:name*`, and a custom pattern with `(regex)`.

The rules belong to the deployment: rolling back also rolls back the rules.

### What is uploaded

Everything in the directory except dotfiles (such as `.env` and `.git`), `node_modules`, and symbolic links. `.well-known` is the one dot directory that is uploaded.

Limits: 20,000 files per deployment, 25 MB per file.

### How files are served

- `/about` serves `about.html`, and `/docs/` serves `docs/index.html`.
- A `404.html` at the root is used for missing pages.
- Preview deployments send `X-Robots-Tag: noindex`, so search engines skip them.

## Preview on your machine

```sh
virga build
virga dev              # http://localhost:3000
virga dev --port 8080
virga dev ./public     # a directory you name
```

`virga dev` serves your built site the way a deployment of it is served: the same redirects, rewrites (including those to another site), headers, clean URLs and 404 page. It runs the same code that answers requests in production, so what you see is what `virga deploy` will give you.

It serves what is built and does not rebuild: for editing with instant reload, use your framework's own dev server. Changes to the built files and to the rules in `virga.json` show on the next request. It listens on your machine only, and skips the same files a deploy skips, such as `.env`.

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

## Environment variables

Settings and secrets your build needs, kept on the server and encrypted there. The commands match `vercel env`.

```sh
echo "https://api.example.com" | virga env add API_URL production
virga env add API_KEY                 # asks for the value; applies to every environment
virga env ls
virga env rm API_KEY preview
virga env pull                        # writes the development values to .env.local
virga env pull .env.production.local --environment production
```

There are three environments, as on Vercel: `production`, `preview` and `development`. A name can have a different value in each.

`virga env pull` writes a file in the `.env` format that Next.js, Vite, Astro and Node's `--env-file` read. Keep it out of Git. It replaces a file it wrote before, and asks for `--yes` before replacing one it did not write. A value containing `$` is written as it is; tools that expand `$NAME` inside `.env` files (Next.js and Vite do) will expand it, so escape it as `\$` in the value if you need a literal dollar sign there.

The server needs a `VIRGA_ENV_KEY` secret for this; see [Self-hosting](/docs/self-hosting/).

## Connect a GitHub repository

```sh
virga git connect your-name/your-repo --project my-site --production-branch main
virga git disconnect your-name/your-repo --project my-site
```

Workflows in a connected repository can deploy to the project with no stored token. `--production-branch` is optional: with it, only that branch can deploy to production. See [Deploy from GitHub](/docs/deploy-from-github/).

## Remove deployments and projects

```sh
virga rm k3v9x0q2ab          # one deployment, by id or URL
virga project rm my-site     # a project with all its deployments and domains
```

Both ask for confirmation; pass `--yes` in scripts. The deployment that production serves cannot be removed: promote another one first, or remove the project.

Files are shared between deployments, so removing one frees only the files no other deployment uses. The server deletes those about a day later.

### Remove old previews automatically

```sh
virga retention 30     # remove preview deployments older than 30 days
virga retention off    # keep them until you remove them (the default)
virga retention        # show the setting
```

The server checks once an hour. It never removes the deployment production serves, or a deployment made with `--prod`, so you can always roll back to an earlier production deployment. A removed preview cannot be brought back, and its address stops working. The same setting is in the project's settings in the dashboard.

## Custom domains

Serve a project's production deployment on a domain of your own, including an apex such as `example.com`:

```sh
virga domains add example.com my-site
virga domains ls --project my-site
virga domains rm example.com --project my-site
```

The domain follows production: promoting or rolling back changes what it serves. On your own install the domain must also reach the Virga Worker; see [Self-hosting](/docs/self-hosting/#custom-domains).

## Password protection

```sh
virga protect previews    # preview addresses ask for a password
virga protect all         # so do production and custom domains
virga protect off
```

The password is asked for, or read from standard input. See [Password protection](/docs/password-protection/).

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
