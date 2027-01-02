# Virga, ready to deploy

This is a built copy of [Virga](https://github.com/VirgaRun/virga), an open-source deployment platform that runs on your own Cloudflare account. It is generated from commit `38858f28fb82`; the source is in the main repository, and changes belong there.

## Install

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/VirgaRun/virga/tree/install)

You are asked for three values:

- `DEPLOY_DOMAIN`: the domain your deployments are served under.
- `VIRGA_BOOTSTRAP_TOKEN`: your owner password for the first login. Make up a long random string.
- `VIRGA_ENV_KEY`: encrypts your projects' environment variables. Another long random string; keep a copy, because values stored with it cannot be read without it.

Or from a terminal: `npm install && npm run deploy`.

Then follow the [self-hosting guide](https://virga.run/docs/self-hosting/) to connect your domain.

## Update

Replace the files with a newer copy of this branch and run `npm run deploy` again. Your data and settings are kept.

Licensed AGPL-3.0-only.
