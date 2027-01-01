# Contributing to Virga

Thanks for wanting to help. Virga is young, so small, focused contributions are the easiest to review and merge.

## Before you start

- **Bugs:** open an issue with steps to reproduce.
- **Features:** read [docs/plan.md](docs/plan.md) first. The roadmap has a set order, and a pull request for something far down it will probably wait. For anything larger than a small fix, open an issue to agree on the approach before writing code.
- **Security problems:** do not open an issue. Follow [SECURITY.md](SECURITY.md).

## Setting up

You need Node.js 22.23 or newer (the repository pins 24 in `.node-version`) and pnpm.

```sh
pnpm install
cp apps/platform/.dev.vars.example apps/platform/.dev.vars
pnpm dev
```

The dashboard is at `http://localhost:8787`. Sign in with the `VIRGA_BOOTSTRAP_TOKEN` from `.dev.vars`.

## Everyday commands

| Command            | What it does                                       |
| ------------------ | -------------------------------------------------- |
| `pnpm dev`         | Run the platform Worker locally                    |
| `pnpm check`       | Everything CI runs: lint, typecheck, test, build   |
| `pnpm lint`        | Lint and check formatting (Biome)                  |
| `pnpm format`      | Fix formatting and safe lint findings              |
| `pnpm test`        | Run all tests                                      |
| `pnpm db:generate` | Generate a SQL migration after changing the schema |

Run `pnpm check` before you push. CI runs the same steps.

## How the code is organised

[AGENTS.md](AGENTS.md) describes the layout, the conventions, and a short list of security rules that must keep holding (team isolation, hostname rules, how secrets are stored). Please read it; it applies to people as much as to AI agents. The [architecture guide](apps/web/src/pages/docs/architecture.md) explains how a request and a deployment flow through the system.

## Pull requests

- Keep each pull request to one change. Unrelated clean-ups belong in their own.
- Add or update tests for behaviour you change. Anything touching authentication, team scoping or routing needs a test in `apps/platform/test`.
- Update the docs in `apps/web/src/pages/docs` when users will notice the change, and add a line to [CHANGELOG.md](CHANGELOG.md) under "Unreleased".
- Write commit messages that say what changed and why. No particular format is enforced.
- New dependencies need a reason in the pull request description. Fewer is better.

## Licence of contributions

Virga is licensed under [AGPL-3.0](LICENSE). Your contribution is licensed under the same terms.

Contributions are accepted under the [Developer Certificate of Origin](https://developercertificate.org/) (DCO). It is a short statement that you wrote the change, or otherwise have the right to submit it under the project's licence. You agree to it by adding a sign-off line to every commit:

```sh
git commit -s
```

That appends `Signed-off-by: Your Name <you@example.com>` using your Git identity. CI checks every commit in a pull request for it. If you forgot, `git commit --amend -s` fixes the last commit and `git rebase --signoff main` fixes a whole branch.

New dependencies must have a licence compatible with AGPL-3.0. `pnpm licenses:check` checks this, and `pnpm licenses:write` refreshes [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) after you add or remove one.

## Conduct

Everyone taking part is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
