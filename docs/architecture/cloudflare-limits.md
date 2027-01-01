# Cloudflare limits Virga depends on

Do not assume a platform limit. This page lists the ones the code relies on, where each came from, and what the code does about it. When you learn a new one, usually the hard way, add it here in the same change.

"Source" is honest about how sure we are: **observed** means we hit it or tested it, **documented** means it is from Cloudflare's documentation and has not been re-tested here, **untested** means the behaviour has not yet been exercised on a live account.

| Limit or behaviour                                                                          | What Virga does                                                                                                    | Source                                    |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| D1 allows 100 bound parameters per statement                                                | `findMissing` queries hashes in groups of 90                                                                       | Documented                                |
| D1 has no interactive transactions                                                          | Writes that must hold together use single statements; conflicts use `ON CONFLICT DO NOTHING` followed by a re-read | Documented                                |
| KV is eventually consistent; a write can take up to about a minute to be visible everywhere | Pending manifests are kept in R2, which is strongly consistent, until a deployment is finalized                    | Documented                                |
| KV values may be up to 25 MiB                                                               | A manifest for 20,000 files is a few megabytes, well inside                                                        | Documented                                |
| KV reads can be cached at the edge with `cacheTtl`                                          | Hostname records are cached 60 seconds, manifests one hour; promotion therefore takes up to about a minute to show | Documented; locally, changes show at once |
| A Worker has 128 MB of memory                                                               | Uploads are buffered to hash them, so a file is capped at 25 MB                                                    | Documented                                |
| `workers.dev` subdomains do not support wildcards                                           | Serving deployments needs a zone on Cloudflare with a wildcard route                                               | Documented; untested on a live account    |
| Universal SSL covers `*.example.com` but not `*.apps.example.com`                           | Deployment hostnames are a single label under the deploy domain                                                    | Documented; untested on a live account    |
| `wrangler deploy` creates D1, KV and R2 resources that have no id in the config             | `apps/platform/wrangler.jsonc` lists bindings without ids                                                          | Untested on a live account                |
| Browsers resolve `*.localhost` to the local machine                                         | Local deployments are served at `<name>.localhost:8787` with no DNS setup                                          | Observed                                  |
