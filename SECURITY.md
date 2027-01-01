# Security policy

Virga hosts other people's sites and holds their access tokens, so security reports are taken seriously and are very welcome.

## Reporting a vulnerability

Please report privately, not in a public issue or discussion.

Use GitHub's private reporting: open the **Security** tab of this repository and choose **Report a vulnerability**.

Include what you can of:

- What the problem is and what an attacker could do with it
- Steps or a proof of concept to reproduce it
- The commit or version you tested

You can expect an acknowledgement within a few days. Once a fix is ready, it is released and the advisory is published, with credit to you unless you prefer otherwise. Please give us a reasonable chance to fix the problem before disclosing it.

## Supported versions

Virga is pre-1.0. Only the latest commit on `main` receives security fixes.

## What is in scope

- Reading or changing another team's projects, deployments, files or tokens
- Serving one team's files on another team's hostname
- Bypassing authentication, or forging requests against a signed-in dashboard user
- The CLI uploading files it says it will not (dotfiles, `node_modules`, symlink targets)
- Leaking tokens or session secrets

## What is out of scope

- Problems that need an already-compromised Cloudflare account or owner token
- Content that a user deliberately publishes on their own deployment
- Denial of service by sheer volume of traffic
- Findings in Cloudflare's own products; report those to Cloudflare
