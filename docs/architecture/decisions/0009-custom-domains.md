# 0009. Custom domains, and the control host as the only dashboard

Status: Accepted (2027-01-02)

## Context

A project needs to be served on its owner's own domain, including an apex such as `example.com`, which can never be a name under the deploy domain.

## Decision

- A project has a list of custom domains. Each is a KV hostname record pointing at the project's production deployment, rewritten on every promotion, exactly like the project's own production hostname (record 0005).
- When `CONTROL_HOST` is set, it is the only hostname that serves the dashboard and API. Every other hostname that reaches the Worker goes to the router, which answers 404 for one it does not know. Without `CONTROL_HOST`, only names under the deploy domain go to the router, as before.
- A custom domain may not be the control host or a name under the deploy domain, and is unique across the install.
- Virga records the domain. Routing the hostname to the Worker at Cloudflare is done by whoever runs the install.

## Consequences

- With a control host set, the Worker's `workers.dev` address no longer shows the dashboard.
- A hostname reaches the Worker only if the operator routed it there, so on a single-operator install adding a domain needs no ownership check. A hosted service where customers bring their own domains does need one (a DNS record the customer sets, then Cloudflare for SaaS custom hostnames); that is a new record before the cloud accepts customer domains. Until then a team could claim a hostname another team intends to use, on an install where the operator routes customer hostnames.
- The router is unchanged: a custom domain costs the same two KV reads.
