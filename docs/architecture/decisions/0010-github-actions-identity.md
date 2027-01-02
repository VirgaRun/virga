# 0010. GitHub Actions deploys with its own identity, not a stored token

Status: Accepted (2027-01-02)

## Context

Deploying from GitHub Actions needed a Virga access token stored as a repository secret. That token does not expire, can do anything its team can, and is copied into every repository that deploys.

GitHub Actions can issue a workflow a signed OpenID Connect token that states which repository it runs in.

## Decision

- A project has a list of connected GitHub repositories.
- `POST /v1/auth/github-actions` takes a workflow's identity token and a project name. Virga verifies the signature against GitHub's published keys, the issuer, the validity period, and that the audience is this server's own origin. If the token's repository is connected to the project, Virga issues an access token that lasts fifteen minutes and is limited to that project.
- A limited token may call only what a deploy needs. The list is an allowlist in `requireAuth`, so a route added later is closed to these tokens by default, and each handler also checks the project.
- Disconnecting a repository deletes the tokens issued to it.
- A deploy made this way must report the repository GitHub vouched for.
- The first time a connected repository deploys, Virga records GitHub's permanent id for it. Later tokens must carry the same id, so a different repository that takes over the name (after a deletion or rename) is refused. Connecting again accepts the new one.
- A connection may name a production branch. Workflows on any other ref, including pull requests and tags, get a token that can only create previews.

## Consequences

- A connected repository needs no secret, and a leaked token is useless within minutes and outside its project.
- Anyone who can run a workflow in a connected repository can deploy that project; to production too, unless the connection names a production branch and that branch is protected on GitHub. That is no worse than a stored secret. Pull requests from forks cannot, because GitHub does not give them an identity token with this permission.
- Connecting grants a repository access to a project. It claims nothing about who owns the repository, so no proof of ownership is needed.
- Files are still stored per team, not per project. A limited token can deploy, to its own project, a file its team already uploaded for another project, if it knows the file's hash (record 0003).
- The signing keys are fetched from GitHub and cached in memory for an hour. If GitHub's key endpoint is unreachable and nothing is cached, these deploys fail; stored tokens keep working.
- Without a production branch on the connection, any branch of a connected repository can deploy to production. Restricting by GitHub environment is not built.
