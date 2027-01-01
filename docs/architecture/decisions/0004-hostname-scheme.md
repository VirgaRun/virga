# 0004. Hostname scheme and the `--` separator

Status: Accepted (2027-01-01)

## Context

A project has a production hostname, and every deployment has a permanent hostname of its own. Both are single labels under the deploy domain, because a free wildcard certificate covers only one level. If the two kinds of name can collide, someone can register a project whose production hostname equals another team's deployment hostname and take it over.

## Decision

- Production: `<project>.<DEPLOY_DOMAIN>`
- Deployment: `<project>--<id>.<DEPLOY_DOMAIN>`, where `<id>` is ten random lowercase letters and digits
- Project names are lowercase letters, digits and single hyphens, at most 40 characters. A name containing `--` is rejected.

Project names are unique across the whole install, not per team, because each is a hostname.

## Consequences

- The two kinds of hostname cannot collide, by construction.
- `validateProjectName` in `packages/config` is security-relevant. Loosening it needs a new record.
- Names are first come, first served across teams. The hosted service will need a policy for squatting.
