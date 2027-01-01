---

layout: ../../layouts/Docs.astro
title: Architecture
description: How requests and deployments flow through Virga, and the rules that keep teams apart.
---

Virga is one Cloudflare Worker and three storage services. This page explains what each part does and why it is built that way.

## The parts

| Part            | Where            | Job                                                                                                     |
| --------------- | ---------------- | ------------------------------------------------------------------------------------------------------- |
| Platform Worker | `apps/platform`  | Entry point. Looks at the hostname and hands the request to the router, the API, or the dashboard files |
| Router          | `apps/router`    | Serves hosted sites                                                                                     |
| API             | `apps/api`       | Projects, deployments, tokens, sign-in. Everything under `/v1`                                          |
| Dashboard       | `apps/dashboard` | A single-page app that calls the API                                                                    |
| CLI             | `packages/cli`   | Hashes and uploads files, calls the API                                                                 |
| D1              | database         | Users, teams, tokens, projects, deployments, and which files each team has uploaded                     |
| R2              | object storage   | File contents                                                                                           |
| KV              | key-value store  | Which deployment each hostname serves, and each deployment's list of files                              |

## How a request is routed

```text
request
  │
  ├─ hostname is under DEPLOY_DOMAIN (and is not CONTROL_HOST)
  │     └─ router: KV host lookup → KV manifest → R2 file
  │
  ├─ path starts with /v1
  │     └─ API
  │
  └─ anything else
        └─ dashboard files
```

Every request goes through the Worker before any static file is considered, so a hosted site's hostname can never be answered with the dashboard.

## How a site is served

For a request to `my-site.example.com/about`:

1. Read `host:my-site.example.com` from KV. It names a deployment and the team that owns it.
2. Read `manifest:<deployment>` from KV: a map from URL path to content hash and size.
3. Find the file: `/about`, then `/about.html`, then `/about/index.html` (with a redirect to add the trailing slash). If nothing matches, use `/404.html` when the site has one.
4. Stream `blobs/<team>/<hash>` from R2.

The router never touches the database. Both KV reads are cached at Cloudflare's edge, and the content hash is sent as the `ETag`, so a browser that already has a file gets a `304` without R2 being read at all.

## How a deployment is made

A deployment takes three steps, so that a half-uploaded site is never visible.

1. **Declare.** The CLI sends the full list of files with their SHA-256 hashes. The API records a deployment in the `uploading` state and answers with the hashes this team has not uploaded before.
2. **Upload.** The CLI sends each missing file to `PUT /v1/blobs/<hash>`. The API hashes the bytes itself and rejects a mismatch.
3. **Finalize.** The API checks that every file is present, writes the manifest to KV, and only then writes the hostnames. The deployment is now `ready`.

Because files are addressed by hash, a second deploy of a site uploads only what changed.

## Hostnames

- Every deployment has its own permanent hostname: `<project>--<id>.<DEPLOY_DOMAIN>`.
- A production deploy also points `<project>.<DEPLOY_DOMAIN>` at the new deployment.

Project names may not contain `--`. That is deliberate: it means nobody can register a project whose production hostname is the same as someone else's deployment hostname.

## Keeping teams apart

Several teams can share one install, so isolation is built into the storage layout rather than left to individual checks.

- **Files are stored per team.** The R2 key includes the team. A team has to upload a file's bytes itself; knowing the hash of another team's file gets you nothing.
- **Every database query is scoped to the caller's team**, taken from the token or session, never from the request.
- **Project names are unique across the install**, because each one is a hostname.

## Signing in

- **Access tokens** (`vrg_...`) belong to a team. Only their SHA-256 hash is stored.
- **The bootstrap token** is set as a Worker secret and has owner rights on the default team. It exists so a new install can be used before anyone has signed in.
- **GitHub sign-in** creates a session cookie for the dashboard. The first person to sign in owns the default team. Requests that change something and rely on the cookie must come from the dashboard's own origin.

## What is not here yet

There is no build step and no server-side code in deployments: Virga serves the files you upload. Builds, Git integration and per-deployment Workers are the next phases of the [roadmap](/docs/roadmap/).
