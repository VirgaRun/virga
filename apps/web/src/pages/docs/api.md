---

layout: ../../layouts/Docs.astro
title: HTTP API
description: The endpoints the CLI and dashboard use, for scripts and integrations.
---

The CLI and the dashboard use this API, and you can too. It lives under `/v1` on your control hostname.

A machine-readable OpenAPI 3.1 description is served by every Virga server at `/v1/openapi.json`. It is tested against the server's real routes, so it is always complete.

> The API is not stable yet. It may change without notice until Virga reaches 1.0.

## Authentication

Send an access token as a bearer token:

```sh
curl https://virga.example.com/v1/projects \
  -H "Authorization: Bearer vrg_..."
```

Create tokens on the **Tokens** page of the dashboard. The server's bootstrap token also works.

## Errors

Errors are JSON with a message meant for people:

```json
{ "error": { "message": "The project name \"my-site\" is already taken." } }
```

| Status       | Meaning                                                                                  |
| ------------ | ---------------------------------------------------------------------------------------- |
| `400`        | The request is malformed or breaks a rule (bad name, unsafe path, hash mismatch)         |
| `401`        | Missing or invalid token                                                                 |
| `403`        | Not allowed                                                                              |
| `404`        | Not found, or it belongs to another team                                                 |
| `409`        | Conflict: the name is taken, files are still missing, or the server has no deploy domain |
| `411`, `413` | An upload without a length, or larger than 25 MB                                         |

## Server

### `GET /v1/meta`

No authentication. Returns how the server is set up.

```json
{ "deployDomain": "example.com", "githubLogin": true }
```

### `GET /v1/me`

Who the token belongs to.

```json
{
  "via": "token",
  "team": { "id": "...", "slug": "default", "name": "Default" },
  "user": null
}
```

## Projects

### `GET /v1/projects`

```json
{
  "projects": [
    { "id": "...", "name": "my-site", "createdAt": 1798841207776, "productionUrl": "https://my-site.example.com" }
  ]
}
```

### `GET /v1/projects/:name`

The project and its 50 most recent deployments.

Projects are created by the first deployment to a new name.

## Deployments

Deploying takes three calls. See [Architecture](/docs/architecture/) for why.

### 1. `POST /v1/deployments`

```json
{
  "project": "my-site",
  "target": "preview",
  "files": [{ "path": "/index.html", "sha256": "2cf24dba...", "size": 5120 }]
}
```

- `target` is `preview` (the default) or `production`.
- `path` starts with `/` and names a file. `sha256` is lowercase hex.
- At most 20,000 files, each at most 25 MB.

Response, status `201`:

```json
{
  "deployment": {
    "id": "k3v9x0q2ab",
    "project": "my-site",
    "target": "preview",
    "status": "uploading",
    "url": "https://my-site--k3v9x0q2ab.example.com",
    "productionUrl": null,
    "current": false,
    "fileCount": 1,
    "totalSize": 5120,
    "createdAt": 1798841208163,
    "readyAt": null
  },
  "missing": ["2cf24dba..."]
}
```

`missing` lists the hashes you still have to upload.

### 2. `PUT /v1/blobs/:sha256`

Upload one file. The body is the raw bytes, and `Content-Length` is required. The server hashes the body and rejects it if it does not match the address. Uploading the same file twice is harmless.

### 3. `POST /v1/deployments/:id/finalize`

Makes the deployment reachable. Fails with `409` and a `missing` list if any file has not been uploaded. Returns the deployment with `status` set to `ready`.

### `GET /v1/deployments/:id`

Returns one deployment. `current` is `true` for the deployment the production hostname serves.

### `POST /v1/deployments/:id/promote`

Points the project's production hostname at this deployment. Use it to promote a preview or to roll back to an earlier deployment. The deployment must be `ready`; otherwise the answer is `409`.

## Tokens

### `GET /v1/tokens`

Lists the team's tokens. The token values themselves are never returned.

### `POST /v1/tokens`

```json
{ "name": "github-actions" }
```

Returns the new token once, in `token`. Store it then; it cannot be read again.

### `DELETE /v1/tokens/:id`

Revokes a token immediately.
