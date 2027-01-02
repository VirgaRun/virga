---

layout: ../../layouts/Docs.astro
title: Deploy from GitHub
description: Deploy on every push and get a preview address on every pull request, with a GitHub Actions workflow.
---

Add one workflow file to a repository and Virga deploys it on every push: a production deployment for the default branch, and a preview for every pull request, with the address posted as a comment.

The build runs in GitHub Actions, in your own repository, with whatever commands your project already uses. Virga receives the finished files.

## Set it up

1. In your Virga dashboard, open **Tokens** and create a token.
2. In the GitHub repository, open **Settings → Secrets and variables → Actions** and add:
   - a secret `VIRGA_TOKEN` with the token
   - a variable `VIRGA_API_URL` with your dashboard address, for example `https://virga.example.com`
3. Add `.github/workflows/deploy.yml`:

```yaml
name: Deploy
on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read
  pull-requests: write # for the comment with the preview address
  deployments: write # to show the deployment on GitHub

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci && npm run build
      - uses: VirgaRun/virga/action@main
        with:
          api-url: ${{ vars.VIRGA_API_URL }}
          token: ${{ secrets.VIRGA_TOKEN }}
          project: my-site
          directory: dist
```

Leave out the build line for a site that needs no build, and `directory` if your `virga.json` or `vercel.json` already names the output directory.

## What it does

- A push to the default branch makes a **production** deployment.
- A pull request makes a **preview** deployment and comments its address. Later pushes update the same comment.
- The deployment records the repository, branch and commit, and the dashboard links to the commit.
- GitHub shows it as a deployment, with a "View deployment" button on the pull request.

## Inputs

| Input               | Meaning                                                                               |
| ------------------- | ------------------------------------------------------------------------------------- |
| `api-url`           | Address of your Virga server. Required                                                |
| `token`             | A Virga access token. Required                                                        |
| `project`           | Project name. Defaults to `name` in `virga.json`, then the directory name             |
| `directory`         | Directory to deploy. Defaults to what `virga.json` or `vercel.json` say               |
| `working-directory` | Where the project lives in the repository, for monorepos                              |
| `production`        | `true`, `false`, or `auto` (the default: production for pushes to the default branch) |
| `comment`           | `false` turns off the pull request comment                                            |
| `github-deployment` | `false` stops recording a GitHub deployment                                           |

Outputs: `url`, and `production` (`true` or `false`).

## Pull requests from forks

GitHub does not give secrets to workflows started by a pull request from a fork, so those are not deployed. That is the safe default: the token can deploy to your server.

## What is not here yet

- Setting this up from the dashboard by picking a repository. Today you add the workflow file yourself.
- Builds that run on Virga's side instead of in GitHub Actions.

Pin the action to a commit hash instead of `@main` if you want updates only when you choose them.
