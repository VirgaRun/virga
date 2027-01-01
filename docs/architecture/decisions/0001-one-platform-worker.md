# 0001. One platform Worker for a self-hosted install

Status: Accepted (2027-01-01)

## Context

Virga has three server-side parts: the API, the router that serves hosted sites, and the dashboard's static files. They could each be a Worker. A self-hoster would then deploy and route three things, and a one-click install would need three clicks.

## Decision

`apps/platform` is a single Worker that contains all three. It looks at the hostname of each request: hostnames under `DEPLOY_DOMAIN` (other than `CONTROL_HOST`) go to the router, paths under `/v1` go to the API, and everything else gets the dashboard's files. `apps/api` and `apps/router` are libraries with no Worker configuration of their own.

The Worker runs before any static asset is considered (`run_worker_first`), so a hosted site's hostname can never be answered with dashboard files.

## Consequences

- A self-hosted install is one `wrangler deploy` with one D1 database, one KV namespace and one R2 bucket.
- The router shares a Worker, and so a deploy and a CPU budget, with the API. The hosted service can split them later without changing either library.
- A bug in host dispatch is a security bug. `isDeploymentHost` has its own tests.
