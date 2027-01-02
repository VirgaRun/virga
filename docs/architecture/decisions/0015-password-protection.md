# 0015. Password protection is checked by the router from the host record

Status: Accepted (2027-01-02)

## Context

Previews of unreleased work should not be open to anyone who learns their address. Vercel calls this Deployment Protection. The check has to happen in the router, which serves every request and may not query the database or add reads.

## Decision

- A project has a protection mode, `previews` or `all`, and one password. `previews` covers every deployment address; `all` also covers the production address and custom domains.
- The API stores the password as PBKDF2-SHA-256 output with a random salt, with the iteration count next to it. The password itself is never stored or returned.
- What the router needs (salt, derived key, iteration count) is copied into the KV record of each hostname the protection covers. The router reads that record anyway, so a protected request costs no extra read, and an unprotected one costs nothing at all.
- Changing the setting rewrites the records of all the project's hostnames. Records written later (finalize, promote, add a domain) are built by the same function, `hostRecord`.
- The router answers a protected hostname with a password form (status 401) before it reads the deployment. The form posts to `/_virga/password` on the same hostname.
- After the right password the visitor gets a cookie: HMAC-SHA-256 of the hostname, keyed with the stored derived key. It is `HttpOnly`, `Secure`, `SameSite=Lax`, and lasts seven days. There is no session store. A new password changes the key, which ends every visit; a cookie from one hostname is useless on another.
- After signing in, the visitor is sent back only to a path on the same site.
- The cookie is removed from requests the router proxies to another site.
- Only a full team token can change the setting; workflow tokens cannot.

## Consequences

- The iteration count is 10,000, far below what is right for account passwords. The derivation runs in the router on every attempt and must fit the 10 ms CPU limit of Cloudflare's free plan. This is a shared site password, and the count is stored per password so it can be raised where the plan allows.
- There is no limit on attempts yet. The docs tell people to choose a long password. Rate limiting belongs with the abuse controls planned for phase 4.
- A setting change costs one KV write per hostname of the project. A project with hundreds of deployments uses a noticeable part of the free plan's 1,000 writes a day. Deployment retention will bound this.
- Host records are cached at the edge for 60 seconds, so a change takes up to a minute to apply. That includes turning protection on.
- Anyone who can read the KV namespace can forge the cookie. They can also read every manifest, so this adds nothing to what that access already gives.
- One shared password gives no record of who looked. Per-person access is what single sign-on (phase 5) is for.
- No bypass for automation yet.
- KV and the database cannot be changed together. Finalize and promote therefore read the setting again after they are done and rewrite their records if it changed meanwhile, and a setting change reads the project again before it rewrites. What remains is a promotion and a setting change within the same instant, where the production address can point at the earlier deployment until the next promotion; the database is right throughout.
