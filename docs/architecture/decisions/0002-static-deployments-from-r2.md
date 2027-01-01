# 0002. Static deployments are served from R2 by the router

Status: Accepted (2027-01-01)

## Context

The original plan gave every deployment its own Worker with Static Assets, created through Cloudflare's API. That needs an API token with permission to create Workers, cannot run in local development, and is unnecessary while deployments contain only static files.

## Decision

A static deployment is a manifest (URL path to content hash) in KV and its files in R2. The router answers each request with two cached KV reads and at most one R2 read. No Worker is created per deployment.

## Consequences

- Deploying is only uploads and two KV writes, so it takes seconds and works the same locally and on Cloudflare.
- Each visitor request costs a Worker invocation and, when the browser has no cached copy, an R2 read. Static Assets would serve those for free, so this is revisited for the hosted service.
- Deployments with server-side code will need per-deployment Workers. That arrives with builds and frameworks, and will be a new record.
