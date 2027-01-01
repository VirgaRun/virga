---

layout: ../../layouts/Docs.astro
title: Introduction
description: What Virga is, what it does today, and how it is put together.
---

Virga is an open-source deployment platform that runs on Cloudflare. You install it into your own Cloudflare account, point a domain at it, and deploy sites to it from the command line.

> Virga is an early preview. It deploys static sites today. Builds, Git integration and framework support are on the [roadmap](/docs/roadmap/).

## What you get today

- **`virga deploy`** uploads a folder of static files and gives you a URL.
- **Preview URLs.** Every deployment keeps its own address, such as `my-site--k3v9x0q2ab.example.com`.
- **Production URLs.** `virga deploy --prod` points `my-site.example.com` at the new deployment.
- **Instant rollback.** `virga promote` points production back at any earlier deployment.
- **Fast repeat deploys.** Files are stored by content hash, so only changed files are uploaded.
- **A dashboard** listing projects and deployments, with access tokens for the CLI and CI.

## How it works

A Virga install is one Cloudflare Worker with three storage bindings:

| Part          | Cloudflare product | Holds                                               |
| ------------- | ------------------ | --------------------------------------------------- |
| Control plane | Workers + D1       | Projects, deployments, teams, tokens                |
| File storage  | R2                 | Every deployed file, once per team and content hash |
| Routing table | KV                 | Which deployment each hostname serves               |

The Worker looks at the hostname of each request. Requests for the control hostname get the dashboard and the API. Requests for any other hostname under your deploy domain are looked up in KV and answered from R2.

## Next steps

- [Host Virga yourself](/docs/self-hosting/)
- [Use the CLI](/docs/cli/)
