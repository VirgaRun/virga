---

layout: ../../layouts/Docs.astro
title: Set up with an AI agent
description: Hand the install to a coding agent such as Claude Code, and what that agent should do.
---

You can ask a coding agent to install Virga for you. This page has two halves: what you do, and the steps the agent follows.

> Installing into a live Cloudflare account is still new ground for Virga. The agent should treat the first install as a test, check each step, and tell you plainly when something does not behave as written here.

## For you: what to do

1. Have ready: a Cloudflare account, and a domain whose DNS is on Cloudflare. A domain used only for deployments is simplest.
2. Install Node.js 22.23 or newer and pnpm.
3. Sign in to Cloudflare from your terminal yourself, so the agent never sees your password:

   ```sh
   npx wrangler login
   ```

4. Give the agent this instruction, with your own domain:

   ```text
   Install Virga on my Cloudflare account by following
   https://virga.run/docs/agent-setup/ exactly.
   Deploy domain: example.com. Dashboard hostname: virga.example.com.
   ```

5. Stay nearby. The agent will stop and ask before anything that costs money, changes DNS, or cannot be undone.

## For the agent: the steps

Follow these in order. After each step, run its check and do not continue until it passes. If a check fails, stop, show the output, and say what you think is wrong.

### Rules

- Ask before you change DNS records, add Worker routes, or do anything that may be billed.
- Never print, log or commit a secret. Generate the bootstrap token and pipe it straight into `wrangler secret put`; show it to the person once, at the end, and nowhere else.
- Do not edit the repository's code to make a step pass. A step that cannot pass is a bug to report.
- Use the project's own Wrangler with `pnpm exec wrangler`, never a global install.

### 1. Get the code

```sh
git clone https://github.com/VirgaRun/virga.git
cd virga
pnpm install
```

Check: `pnpm test` passes.

### 2. Confirm the Cloudflare login

```sh
pnpm exec wrangler whoami
```

Check: it names the account the person expects. If there are several accounts, ask which one.

### 3. Deploy the Worker

```sh
cd apps/platform
pnpm run deploy
```

This builds the dashboard, deploys the `virga` Worker, creates its D1 database, KV namespace and R2 bucket, and applies the database migrations.

Check: the command ends without an error and prints a `workers.dev` URL. Open `<that URL>/v1/meta`; it must answer with JSON.

### 4. Set the configuration

Set each value with `pnpm exec wrangler secret put <NAME>`:

- `DEPLOY_DOMAIN`: the deploy domain, for example `example.com`
- `CONTROL_HOST`: the dashboard hostname, for example `virga.example.com`
- `VIRGA_BOOTSTRAP_TOKEN`: 32 or more random characters, for example from `openssl rand -hex 32`
- `VIRGA_ENV_KEY`: a different value of 32 or more random characters, for example from `openssl rand -base64 48`. It encrypts projects' environment variables. Tell the person to keep a copy; if it changes, stored values cannot be read

Check: `/v1/meta` now reports the deploy domain.

### 5. Route the domain (ask first)

Explain to the person what you are about to add, and wait for a yes:

1. A proxied DNS record: type `AAAA`, name `*`, content `100::`.
2. A Worker route `*.example.com/*` pointing at the `virga` Worker.

Every subdomain of the deploy domain that has no more specific route will now reach Virga. Say so.

Check: `https://virga.example.com/v1/meta` answers with JSON. A new certificate can take a few minutes.

### 6. Deploy a test site

```sh
cd ../..
pnpm build
export VIRGA_API_URL=https://virga.example.com
export VIRGA_TOKEN=<the bootstrap token>
mkdir -p /tmp/virga-hello && echo '<h1>It works</h1>' > /tmp/virga-hello/index.html
node packages/cli/dist/virga.js deploy /tmp/virga-hello --project hello --prod
```

Check: the printed production URL serves "It works".

### 7. Hand over

Tell the person:

- the dashboard address and the bootstrap token (once), and that the token is an owner-level password
- that they should sign in, create a personal access token on the **Tokens** page, and use that from now on
- every step whose check needed a retry or behaved differently from this page
