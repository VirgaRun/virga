# 0012. Environment variables are encrypted with a key the database does not hold

Status: Accepted (2027-01-02)

## Context

Builds need settings and secrets. They have to be stored on the server, shown to the people and workflows that may have them, and not to anyone else: not to someone who obtains a copy of the database, and not to a pull request that should only ever see preview values.

## Decision

- A project has variables, each for one of three environments named as Vercel names them: `production`, `preview`, `development`.
- Values are encrypted with AES-256-GCM before they are stored. The key is derived from a Worker secret, `VIRGA_ENV_KEY`, which is not in the database. Without the secret the feature answers "not set up"; it never stores a value unencrypted.
- The project, name and environment a value belongs to are authenticated together with it, so a stored value cannot be moved to another place in the database and read there.
- Listing returns names only. Values are returned only when asked for (`values=true`), with `Cache-Control: no-store`. The dashboard never shows a value after it is saved.
- A token issued to a GitHub workflow may read its own project's variables and change none. If the repository's connection names a production branch, a workflow on any other ref is not given the production values.
- For now the values reach a build through `virga env pull`, which writes a `.env` file. When builds run on Virga they will be injected directly.

## Consequences

- A copy of the database alone does not reveal the values.
- Losing or changing `VIRGA_ENV_KEY` makes every stored value unreadable. The server says which variable could not be read; the values must be entered again. Rotating the key without that is not built.
- Anyone who can read a project through the API with a full token can read its values. There are no per-person roles yet.
- Without a production branch on the connection, any workflow in a connected repository can read production values, as it could read a repository secret.
- A value that cannot be written to a `.env` file unchanged (it contains every kind of quote, or a carriage return) is left out of the file and named in a message. It is still stored and returned by the API.
