# 0008. Routing rules are compiled at deploy time and stored with the manifest

Status: Accepted (2027-01-02)

## Context

Sites need redirects, rewrites and response headers, and projects coming from Vercel already describe them in `vercel.json`. The router runs on every request to every site and may not make extra reads (record 0002).

## Decision

- The rules use Vercel's names and meaning: `redirects`, `rewrites`, `headers`, `cleanUrls`, `trailingSlash`, with path-to-regexp `source` patterns. They are read from `virga.json` or, without one, `vercel.json`.
- The API validates them and compiles each `source` to a regular expression when the deployment is created. The compiled rules are stored in the same KV value as the file manifest. A deployment without rules keeps the old, bare shape, so existing deployments need no migration.
- Order on a request: redirects, then the canonical address under `cleanUrls` and `trailingSlash`, then files, then rewrites (only when no file matches), then the 404 page. Headers are added to file responses.
- A rule Virga cannot honour is skipped and reported as a warning by the CLI and the API; today there is none. Malformed rules reject the deployment. (Rewrites to another site were skipped until decision record 0013.)

## Consequences

- Rules cost no extra read, and are immutable with the deployment: a rollback also rolls back the rules.
- A site's patterns run as regular expressions in the router. A slow pattern slows only requests to that site, and is bounded by the Worker's CPU limit. Patterns are limited in length and count.
- Captured values are substituted into destinations, so a destination is normalised to stop `//other-site` redirects. There is a test for this.
- Matching is case-insensitive, as path-to-regexp is by default. Where this or the order above turns out to differ from Vercel's behaviour, the difference is a bug to fix or to list in the migration guide.
