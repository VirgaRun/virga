# 0005. Promotion is a hostname change

Status: Accepted (2027-01-01)

## Context

People need to put a preview into production and to undo a bad release quickly.

## Decision

Promoting a deployment rewrites one KV record, `host:<project>.<DEPLOY_DOMAIN>`, to name that deployment, and records it as the project's production deployment. Nothing is rebuilt, copied or re-uploaded. Rolling back is promoting an earlier deployment; there is no separate operation.

Deployments are immutable once ready, and are kept, so any of them can be promoted at any time.

## Consequences

- A rollback is one API call and cannot fail half way.
- The router caches hostname records at the edge for 60 seconds, so visitors can see the previous deployment for up to about a minute after a promotion. Lowering that cache time raises KV read cost on every request.
- Old deployments keep using storage until a retention policy exists.
