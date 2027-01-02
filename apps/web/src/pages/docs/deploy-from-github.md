---

layout: ../../layouts/Docs.astro
title: Deploy from GitHub
description: Deploy on every push and get a preview address on every pull request, with a GitHub Actions workflow.
---

Add one workflow file to a repository and Virga deploys it on every push: a production deployment for the default branch, and a preview for every pull request, with the address posted as a comment.

The build runs in GitHub Actions, in your own repository, with whatever commands your project already uses. Virga receives the finished files.

## Set it up

1. Connect the repository to a project. From your terminal:

   ```sh
   virga git connect your-name/your-repo --project my-site
   ```

   or in the dashboard, under the project's **Settings → GitHub Repositories**.

   Add `--production-branch main` to let only that branch deploy to production. Workflows on other branches, and on pull requests, can then only create previews, whatever the workflow file says.

2. In the GitHub repository, open **Settings → Secrets and variables → Actions → Variables** and add a variable `VIRGA_API_URL` with your dashboard address, for example `https://virga.example.com`.
3. Add `.github/workflows/deploy.yml`:

```yaml
name: Deploy
on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read
  id-token: write # lets the workflow prove which repository it is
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
          project: my-site
          directory: dist
```

There is no secret to store. On each run GitHub signs a statement of which repository the workflow belongs to; Virga checks it and hands back access that lasts fifteen minutes and covers this one project.

### Environment variables in the build

Keep your build's settings in the project (`virga env add`, or the dashboard) and fetch them before building. Use the action a second time with `command: env-pull`:

```yaml
- uses: VirgaRun/virga/action@main
  with:
    api-url: ${{ vars.VIRGA_API_URL }}
    project: my-site
    command: env-pull # writes .env.local
- run: npm ci && npm run build
- uses: VirgaRun/virga/action@main
  with:
    api-url: ${{ vars.VIRGA_API_URL }}
    project: my-site
    directory: dist
```

It fetches the `production` values where the deploy will be a production deploy and the `preview` values otherwise; set `environment` to choose. Values of eight characters or more are masked in the workflow log.

If the repository is connected with a production branch, workflows on other branches and on pull requests cannot read the production values.

### What Virga checks

- The statement is signed by GitHub, is meant for your Virga server and no other, and has not expired.
- The repository is one you connected to this project. Virga remembers GitHub's permanent id for it, so if the name is ever taken over by a different repository, that one is refused until you connect it again.
- If you named a production branch, the workflow runs on it before it may deploy to production.

### With a token instead

If you would rather not connect the repository, create a token in the dashboard under **Tokens**, store it as a repository secret `VIRGA_TOKEN`, and pass it to the action with `token: ${{ secrets.VIRGA_TOKEN }}`. A token does not expire and can do anything your team can, so prefer connecting.

Leave out the build line for a site that needs no build, and `directory` if your `virga.json` or `vercel.json` already names the output directory.

## What it does

- A push to the default branch makes a **production** deployment.
- A pull request makes a **preview** deployment and comments its address. Later pushes update the same comment.
- The deployment records the repository, branch and commit, and the dashboard links to the commit.
- GitHub shows it as a deployment, with a "View deployment" button on the pull request.

## Inputs

| Input               | Meaning                                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| `api-url`           | Address of your Virga server. Required                                                                 |
| `token`             | A Virga access token. Not needed when the repository is connected                                      |
| `project`           | Project name. Defaults to `name` in `virga.json`, then the directory name                              |
| `directory`         | Directory to deploy. Defaults to what `virga.json` or `vercel.json` say                                |
| `working-directory` | Where the project lives in the repository, for monorepos                                               |
| `production`        | `true`, `false`, or `auto` (the default: production for pushes to the default branch)                  |
| `command`           | `deploy` (default) or `env-pull`, which writes the project's environment variables to a file and stops |
| `env-file`          | With `env-pull`, the file to write. Default `.env.local`                                               |
| `environment`       | With `env-pull`: `production`, `preview`, `development` or `auto` (default)                            |
| `comment`           | `false` turns off the pull request comment                                                             |
| `github-deployment` | `false` stops recording a GitHub deployment                                                            |

Outputs: `url`, and `production` (`true` or `false`).

## Pull requests from forks

GitHub gives neither secrets nor a usable identity to workflows started by a pull request from a fork, so those are not deployed. That is the safe default.

## What is not here yet

- Adding the workflow file for you. Today you connect the repository and add the file yourself.
- Builds that run on Virga's side instead of in GitHub Actions.

Pin the action to a commit hash instead of `@main` if you want updates only when you choose them.
