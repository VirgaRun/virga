# 0013. A rewrite to another site is proxied by the router

Status: Accepted (2027-01-02)

## Context

A common `vercel.json` sends part of a site to a backend elsewhere:

```json
{ "rewrites": [{ "source": "/api/:path*", "destination": "https://api.example.com/:path*" }] }
```

The visitor's browser talks only to the site; the platform fetches the other address and passes the answer back. Virga skipped these rules, which broke such sites when they moved.

Proxying has two risks. A proxy whose destination a visitor can influence is an open relay. And the router is the hot path of every hosted site, which was deliberately kept free of subrequests.

## Decision

- The router proxies a rewrite whose destination is an `http(s)` address. Like any rewrite, it applies only when no file matches.
- The destination's site (scheme, host, port) comes whole from the configuration. At deploy time it must be a plain domain name with an optional numeric port: no placeholder, no user name, no IP address, no `localhost` or private-network name. A deployment with anything else is rejected.
- Captured values are filled into the part after the site only, and the router checks once more that the final address is on the configured site.
- The router refuses to proxy to the deployment's own hostname and to the dashboard's hostname, and refuses a request it has already proxied once (a marker header), which stops loops.
- The request's method, headers, cookies and body go along, plus `X-Forwarded-Host` and `X-Forwarded-Proto`. The visitor's query string is added to the destination's; where both set a name, the destination wins.
- The answer comes back as it is, redirects included (they are not followed). The deployment's own `headers` rules are then applied, and previews keep their `noindex` marker.
- Methods other than GET and HEAD are accepted only for a request that a rewrite to another site handles. Everything else still answers 405.

## Consequences

- Sites that proxy an API through `vercel.json` work unchanged.
- The router now makes one subrequest, but only for these requests. Serving files is unchanged.
- Cookies and authorization headers a visitor sends to the site are forwarded to the site its owner chose. That is what a proxy is for, and it is the owner's decision; it is stated in the docs.
- The other site sees Cloudflare's addresses, not the visitor's. `X-Forwarded-For` is not added, because the router cannot vouch for a value the visitor may have sent.
- Responses are not cached by Virga.
- WebSocket upgrades are not proxied.
- The name is checked, not what it resolves to. A public name that resolves to a private address is not a way into a network, because a Worker's requests leave from Cloudflare's network and cannot reach private addresses; an operator who connects the Worker to a private network must take this into account.
- On a shared install, a site can use the platform as a relay to a fixed address of its owner's choosing. Rate limits for that belong to the hosted service.
