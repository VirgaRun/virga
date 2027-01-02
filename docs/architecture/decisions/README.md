# Architecture decision records

Each file records one decision: what was decided, why, and what follows from it. They are numbered in the order they were made.

- Do not edit an accepted decision to change its meaning. Write a new record that supersedes it, and mark the old one "Superseded by NNNN".
- When documents disagree, the newest accepted record wins.
- A change that contradicts a record needs a new record in the same pull request.

| No.  | Decision                                                                                                   | Status   |
| ---- | ---------------------------------------------------------------------------------------------------------- | -------- |
| 0001 | [One platform Worker for a self-hosted install](0001-one-platform-worker.md)                               | Accepted |
| 0002 | [Static deployments are served from R2 by the router](0002-static-deployments-from-r2.md)                  | Accepted |
| 0003 | [Files are content-addressed per team](0003-blobs-per-team.md)                                             | Accepted |
| 0004 | [Hostname scheme and the `--` separator](0004-hostname-scheme.md)                                          | Accepted |
| 0005 | [Promotion is a hostname change](0005-promotion-is-a-hostname-change.md)                                   | Accepted |
| 0006 | [AGPL-3.0, with contributions under the DCO](0006-agpl-and-dco.md)                                         | Accepted |
| 0007 | [The OpenAPI document is the API contract](0007-openapi-contract.md)                                       | Accepted |
| 0008 | [Routing rules are compiled at deploy time and stored with the manifest](0008-routing-rules.md)            | Accepted |
| 0009 | [Custom domains, and the control host as the only dashboard](0009-custom-domains.md)                       | Accepted |
| 0010 | [GitHub Actions deploys with its own identity, not a stored token](0010-github-actions-identity.md)        | Accepted |
| 0011 | [Count the deployments that use a file; collect files nothing uses](0011-stored-file-clean-up.md)          | Accepted |
| 0012 | [Environment variables are encrypted with a key the database does not hold](0012-environment-variables.md) | Accepted |
| 0013 | [A rewrite to another site is proxied by the router](0013-rewrites-to-another-site.md)                     | Accepted |
| 0014 | [The MCP server is a thin layer over the HTTP API](0014-mcp-server.md)                                     | Accepted |
| 0015 | [Password protection is checked by the router from the host record](0015-password-protection.md)           | Accepted |
| 0016 | [Old previews are removed by the hourly clean-up, only where a project asks](0016-preview-retention.md)    | Accepted |
