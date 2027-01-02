/**
 * The OpenAPI description of the HTTP API, served at `GET /v1/openapi.json`.
 *
 * This is the contract. A test (`apps/platform/test/openapi.test.ts`) fails
 * when a route exists without an entry here, or the other way round, so the
 * two cannot drift apart. Change them together.
 */

const json = (schema: object, description = "OK") => ({
  description,
  content: { "application/json": { schema } },
});

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });

const error = (description: string) => json(ref("Error"), description);

const idParam = {
  name: "id",
  in: "path",
  required: true,
  schema: { type: "string" },
} as const;

const unauthorized = { "401": error("Missing or invalid token.") };

export const openapi = {
  openapi: "3.1.0",
  info: {
    title: "Virga API",
    version: "0.1.0",
    description:
      "The control-plane API used by the Virga CLI and dashboard. It is not stable yet and may change without notice before 1.0.",
    license: { name: "AGPL-3.0-only", identifier: "AGPL-3.0-only" },
  },
  servers: [{ url: "/", description: "This Virga server" }],
  security: [{ bearer: [] }],
  tags: [{ name: "Server" }, { name: "Sign-in" }, { name: "Projects" }, { name: "Deployments" }, { name: "Tokens" }],
  paths: {
    "/v1/openapi.json": {
      get: {
        tags: ["Server"],
        summary: "This document",
        security: [],
        responses: { "200": json({ type: "object" }) },
      },
    },
    "/v1/meta": {
      get: {
        tags: ["Server"],
        summary: "How this server is set up",
        security: [],
        responses: { "200": json(ref("Meta")) },
      },
    },
    "/v1/me": {
      get: {
        tags: ["Server"],
        summary: "Who the caller is",
        responses: { "200": json(ref("Me")), ...unauthorized },
      },
    },
    "/v1/auth/github": {
      get: {
        tags: ["Sign-in"],
        summary: "Start GitHub sign-in (browser redirect)",
        security: [],
        responses: {
          "302": { description: "Redirect to GitHub." },
          "501": error("GitHub sign-in is not configured."),
        },
      },
    },
    "/v1/auth/github/callback": {
      get: {
        tags: ["Sign-in"],
        summary: "Finish GitHub sign-in and set the session cookie",
        security: [],
        parameters: [
          { name: "code", in: "query", required: true, schema: { type: "string" } },
          { name: "state", in: "query", required: true, schema: { type: "string" } },
        ],
        responses: {
          "302": { description: "Signed in; redirect to the dashboard." },
          "400": error("The sign-in could not be verified."),
          "403": error("Sign-ups are closed on this server."),
          "502": error("GitHub refused the sign-in."),
        },
      },
    },
    "/v1/github/webhook": {
      post: {
        tags: ["Sign-in"],
        summary: "Receive a GitHub App webhook delivery",
        description:
          "Called by GitHub, not by you. Authenticated by the X-Hub-Signature-256 header, which is checked against the app's webhook secret.",
        security: [],
        responses: {
          "200": json(ref("Ok"), "A ping was received."),
          "202": json(ref("Ok"), "The event was accepted; nothing acts on it yet."),
          "401": error("The signature is not valid."),
          "501": error("No GitHub App is configured."),
        },
      },
    },
    "/v1/mcp": {
      post: {
        tags: ["Agents"],
        summary: "Model Context Protocol endpoint for AI agents",
        description:
          "Takes one JSON-RPC 2.0 message per request (streamable HTTP transport, without sessions or a server stream) and answers with JSON. Each tool is carried out through this API with the caller's token, so it can do what that token may do and nothing more. Connect an MCP client to this address with an Authorization header.",
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { type: "object", description: "A JSON-RPC 2.0 request or notification." } },
          },
        },
        responses: {
          "200": json({ type: "object", description: "A JSON-RPC 2.0 response." }),
          "202": { description: "A notification was accepted; there is no body." },
          "400": error("Not a JSON-RPC 2.0 message."),
          "401": error("No access token, or one that is not valid."),
          "403": error("A cross-origin request."),
        },
      },
    },
    "/v1/auth/github-actions": {
      post: {
        tags: ["Sign-in"],
        summary: "Exchange a GitHub Actions identity token for a short-lived deploy token",
        description:
          "Send the OpenID Connect token GitHub Actions issues to a workflow, requested with this server's origin as its audience. If the token is genuine and its repository is connected to the project, the answer is a token that lasts fifteen minutes and can only deploy to that project.",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["token", "project"],
                properties: { token: { type: "string" }, project: { type: "string" } },
              },
            },
          },
        },
        responses: {
          "201": json({
            type: "object",
            required: ["token", "expiresAt", "project", "repository", "previewOnly"],
            properties: {
              previewOnly: { type: "boolean" },
              token: { type: "string" },
              expiresAt: { type: "integer" },
              project: { type: "string" },
              repository: { type: "string" },
            },
          }),
          "400": error("token and project are required."),
          "401": error("The identity token is not valid for this server."),
          "403": error(
            "The repository is not connected to the project, or is no longer the repository that was connected.",
          ),
        },
      },
    },
    "/v1/auth/logout": {
      post: {
        tags: ["Sign-in"],
        summary: "End the browser session",
        security: [],
        responses: { "200": json(ref("Ok")) },
      },
    },
    "/v1/projects": {
      get: {
        tags: ["Projects"],
        summary: "List the team's projects",
        responses: {
          "200": json({
            type: "object",
            required: ["projects"],
            properties: { projects: { type: "array", items: ref("Project") } },
          }),
          ...unauthorized,
        },
      },
      post: {
        tags: ["Projects"],
        summary: "Create an empty project",
        description: "Optional: deploying to a new name creates the project too.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { type: "object", required: ["name"], properties: { name: { type: "string" } } },
            },
          },
        },
        responses: {
          "201": json({ type: "object", required: ["project"], properties: { project: ref("Project") } }),
          "400": error("The name is not valid, or is reserved."),
          ...unauthorized,
          "409": error("The name is taken."),
        },
      },
    },
    "/v1/projects/{name}/retention": {
      put: {
        tags: ["Projects"],
        summary: "Set how long the project keeps preview deployments",
        description:
          "Ready preview deployments older than this are removed by the hourly clean-up, at most 50 a run. The deployment production serves, and deployments made as production, are never removed this way.",
        parameters: [{ name: "name", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["previewDays"],
                properties: {
                  previewDays: {
                    type: ["integer", "null"],
                    minimum: 1,
                    maximum: 3650,
                    description: "Null keeps previews for good.",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": json({
            type: "object",
            required: ["retention"],
            properties: {
              retention: {
                type: "object",
                required: ["previewDays"],
                properties: { previewDays: { type: ["integer", "null"] } },
              },
            },
          }),
          "400": error("previewDays is not valid."),
          ...unauthorized,
          "404": error("No such project in this team."),
        },
      },
    },
    "/v1/projects/{name}/protection": {
      get: {
        tags: ["Projects"],
        summary: "Whether the project's deployments ask visitors for a password",
        parameters: [{ name: "name", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": json({ type: "object", required: ["protection"], properties: { protection: ref("Protection") } }),
          ...unauthorized,
          "404": error("No such project in this team."),
        },
      },
      put: {
        tags: ["Projects"],
        summary: "Turn password protection on or off, or change its password",
        description:
          'With "previews", every deployment address asks for the password, and the production address and custom domains do not. With "all", every address does. The password is stored only as a salted, stretched key. A change reaches visitors within about a minute.',
        parameters: [{ name: "name", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["mode"],
                properties: {
                  mode: { type: "string", enum: ["off", "previews", "all"] },
                  password: {
                    type: "string",
                    minLength: 8,
                    maxLength: 200,
                    description: "Required to turn protection on. Leave out to keep the password there is.",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": json({
            type: "object",
            required: ["protection", "hostnames"],
            properties: {
              protection: ref("Protection"),
              hostnames: { type: "integer", description: "How many addresses were updated." },
            },
          }),
          "400": error("The mode or the password is not valid."),
          ...unauthorized,
          "404": error("No such project in this team."),
        },
      },
    },
    "/v1/projects/{name}/env": {
      get: {
        tags: ["Projects"],
        summary: "List the project's environment variables",
        description:
          "Values are included only with values=true. A token limited to previews is not given production's variables.",
        parameters: [
          { name: "name", in: "path", required: true, schema: { type: "string" } },
          { name: "target", in: "query", schema: { type: "string", enum: ["production", "preview", "development"] } },
          { name: "values", in: "query", schema: { type: "string", enum: ["true"] } },
        ],
        responses: {
          "200": json({
            type: "object",
            required: ["env"],
            properties: { env: { type: "array", items: ref("EnvVar") } },
          }),
          "400": error("The target is not valid."),
          ...unauthorized,
          "403": error("This token may not read production's variables."),
          "404": error("No such project in this team."),
          "501": error("The server has no VIRGA_ENV_KEY secret."),
        },
      },
      put: {
        tags: ["Projects"],
        summary: "Set a variable for one or more targets",
        parameters: [{ name: "name", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["key", "value"],
                properties: {
                  key: { type: "string" },
                  value: { type: "string" },
                  targets: {
                    type: "array",
                    items: { type: "string", enum: ["production", "preview", "development"] },
                    description: "Defaults to all three.",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": json({
            type: "object",
            required: ["ok", "key", "targets", "created"],
            properties: {
              ok: { type: "boolean" },
              key: { type: "string" },
              targets: { type: "array", items: { type: "string" } },
              created: { type: "boolean" },
            },
          }),
          "400": error("The name, value or targets are not valid."),
          ...unauthorized,
          "404": error("No such project in this team."),
          "501": error("The server has no VIRGA_ENV_KEY secret."),
        },
      },
    },
    "/v1/projects/{name}/env/{key}": {
      delete: {
        tags: ["Projects"],
        summary: "Remove a variable, from one target or from all",
        parameters: [
          { name: "name", in: "path", required: true, schema: { type: "string" } },
          { name: "key", in: "path", required: true, schema: { type: "string" } },
          { name: "target", in: "query", schema: { type: "string", enum: ["production", "preview", "development"] } },
        ],
        responses: {
          "200": json(ref("Ok")),
          "400": error("The target is not valid."),
          ...unauthorized,
          "404": error("No such project or variable."),
        },
      },
    },
    "/v1/projects/{name}/repositories": {
      post: {
        tags: ["Projects"],
        summary: "Let a GitHub repository's workflows deploy to the project without a stored token",
        parameters: [{ name: "name", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["repo"],
                properties: {
                  repo: { type: "string", description: "owner/name" },
                  productionBranch: {
                    type: ["string", "null"],
                    description: "If set, only this branch may deploy to production; other branches get previews.",
                  },
                },
              },
            },
          },
        },
        responses: {
          "201": json({
            type: "object",
            required: ["repository"],
            properties: { repository: { type: "object", properties: { repo: { type: "string" } } } },
          }),
          "400": error("The repository name is not valid."),
          ...unauthorized,
          "404": error("No such project in this team."),
        },
      },
      delete: {
        tags: ["Projects"],
        summary: "Disconnect a repository; tokens issued to it stop working at once",
        parameters: [
          { name: "name", in: "path", required: true, schema: { type: "string" } },
          { name: "repo", in: "query", required: true, schema: { type: "string" }, description: "owner/name" },
        ],
        responses: {
          "200": json(ref("Ok")),
          "400": error("The repository name is not valid."),
          ...unauthorized,
          "404": error("No such project, or the repository is not connected to it."),
        },
      },
    },
    "/v1/projects/{name}/domains": {
      get: {
        tags: ["Projects"],
        summary: "List a project's custom domains",
        parameters: [{ name: "name", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": json({
            type: "object",
            required: ["domains"],
            properties: { domains: { type: "array", items: ref("Domain") } },
          }),
          ...unauthorized,
          "404": error("No such project in this team."),
        },
      },
      post: {
        tags: ["Projects"],
        summary: "Serve the project's production deployment on a custom domain",
        description:
          "Records the domain. The hostname must also be routed to the Virga Worker by whoever runs the install.",
        parameters: [{ name: "name", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { type: "object", required: ["hostname"], properties: { hostname: { type: "string" } } },
            },
          },
        },
        responses: {
          "201": json({ type: "object", required: ["domain"], properties: { domain: ref("Domain") } }),
          "400": error("The hostname is not valid, or is reserved."),
          ...unauthorized,
          "404": error("No such project in this team."),
          "409": error("The domain is already in use."),
        },
      },
    },
    "/v1/projects/{name}/domains/{hostname}": {
      delete: {
        tags: ["Projects"],
        summary: "Remove a custom domain from a project",
        parameters: [
          { name: "name", in: "path", required: true, schema: { type: "string" } },
          { name: "hostname", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": json(ref("Ok")),
          ...unauthorized,
          "404": error("No such project, or the domain is not on it."),
        },
      },
    },
    "/v1/projects/{name}": {
      get: {
        tags: ["Projects"],
        summary: "One project and its 50 most recent deployments",
        parameters: [{ name: "name", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": json({
            type: "object",
            required: ["project", "deployments", "domains", "repositories"],
            properties: {
              project: ref("Project"),
              deployments: { type: "array", items: ref("Deployment") },
              domains: { type: "array", items: ref("Domain") },
              repositories: {
                type: "array",
                items: {
                  type: "object",
                  required: ["repo", "productionBranch", "createdAt"],
                  properties: {
                    repo: { type: "string" },
                    productionBranch: { type: ["string", "null"] },
                    createdAt: { type: "integer" },
                  },
                },
              },
            },
          }),
          ...unauthorized,
          "404": error("No such project in this team."),
        },
      },
      delete: {
        tags: ["Projects"],
        summary: "Remove a project, its deployments and its domains",
        description: "Every address of the project stops working and its name becomes free.",
        parameters: [{ name: "name", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": json(ref("Ok")),
          ...unauthorized,
          "404": error("No such project in this team."),
        },
      },
    },
    "/v1/deployments": {
      post: {
        tags: ["Deployments"],
        summary: "Step 1: declare a deployment's files",
        description:
          "Creates the project on first use. The answer lists the hashes that still have to be uploaded with PUT /v1/blobs/{sha256}.",
        requestBody: {
          required: true,
          content: { "application/json": { schema: ref("NewDeployment") } },
        },
        responses: {
          "201": json(
            {
              type: "object",
              required: ["deployment", "missing"],
              properties: {
                deployment: ref("Deployment"),
                missing: { type: "array", items: { type: "string" }, description: "Hashes not uploaded yet." },
                warnings: {
                  type: "array",
                  items: { type: "string" },
                  description: "Routing rules that were skipped, and why.",
                },
              },
            },
            "Created",
          ),
          "400": error("A bad project name, target or file list."),
          ...unauthorized,
          "409": error("The project name is taken, or the server has no deploy domain."),
        },
      },
    },
    "/v1/blobs/{sha256}": {
      put: {
        tags: ["Deployments"],
        summary: "Step 2: upload one file, addressed by its SHA-256",
        parameters: [
          {
            name: "sha256",
            in: "path",
            required: true,
            schema: { type: "string", pattern: "^[0-9a-f]{64}$" },
          },
        ],
        requestBody: {
          required: true,
          content: { "application/octet-stream": { schema: { type: "string", format: "binary" } } },
        },
        responses: {
          "201": json(ref("Ok"), "Stored"),
          "400": error("The bytes do not match the hash."),
          ...unauthorized,
          "411": error("Content-Length is required."),
          "413": error("Larger than 25 MB."),
          "503": error("The server is deleting an unused copy of this file. Try again in a few seconds."),
        },
      },
    },
    "/v1/deployments/{id}/finalize": {
      post: {
        tags: ["Deployments"],
        summary: "Step 3: make the deployment reachable",
        parameters: [idParam],
        responses: {
          "200": json(ref("DeploymentResult")),
          ...unauthorized,
          "404": error("No such deployment in this team."),
          "409": error("Some files have not been uploaded yet."),
        },
      },
    },
    "/v1/deployments/{id}/promote": {
      post: {
        tags: ["Deployments"],
        summary: "Point production at this deployment",
        description: "Promotes a preview, or rolls back to an earlier deployment. No files move.",
        parameters: [idParam],
        responses: {
          "200": json(ref("DeploymentResult")),
          ...unauthorized,
          "404": error("No such deployment in this team."),
          "409": error("The deployment is not ready."),
        },
      },
    },
    "/v1/deployments/{id}": {
      get: {
        tags: ["Deployments"],
        summary: "One deployment",
        parameters: [idParam],
        responses: {
          "200": json(ref("DeploymentResult")),
          ...unauthorized,
          "404": error("No such deployment in this team."),
        },
      },
      delete: {
        tags: ["Deployments"],
        summary: "Remove a deployment",
        description: "Its address stops working. The deployment production serves cannot be removed.",
        parameters: [idParam],
        responses: {
          "200": json(ref("Ok")),
          ...unauthorized,
          "404": error("No such deployment in this team."),
          "409": error("It is the production deployment."),
        },
      },
    },
    "/v1/tokens": {
      get: {
        tags: ["Tokens"],
        summary: "List the team's access tokens (never their values)",
        responses: {
          "200": json({
            type: "object",
            required: ["tokens"],
            properties: { tokens: { type: "array", items: ref("Token") } },
          }),
          ...unauthorized,
        },
      },
      post: {
        tags: ["Tokens"],
        summary: "Create an access token",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name"],
                properties: { name: { type: "string", minLength: 1, maxLength: 80 } },
              },
            },
          },
        },
        responses: {
          "201": json(
            {
              allOf: [
                ref("Token"),
                {
                  type: "object",
                  required: ["token"],
                  properties: { token: { type: "string", description: "Shown once. Store it now." } },
                },
              ],
            },
            "Created",
          ),
          "400": error("The name is missing or too long."),
          ...unauthorized,
        },
      },
    },
    "/v1/tokens/{id}": {
      delete: {
        tags: ["Tokens"],
        summary: "Revoke an access token",
        parameters: [idParam],
        responses: { "200": json(ref("Ok")), ...unauthorized, "404": error("No such token in this team.") },
      },
    },
  },
  components: {
    securitySchemes: {
      bearer: {
        type: "http",
        scheme: "bearer",
        description: "An access token (`vrg_...`) or the server's bootstrap token.",
      },
    },
    schemas: {
      Ok: { type: "object", required: ["ok"], properties: { ok: { type: "boolean" } } },
      Error: {
        type: "object",
        required: ["error"],
        properties: {
          error: {
            type: "object",
            required: ["message"],
            properties: { message: { type: "string", description: "Written for the person using the CLI." } },
          },
        },
      },
      Meta: {
        type: "object",
        required: ["deployDomain", "githubLogin"],
        properties: {
          deployDomain: { type: ["string", "null"] },
          githubLogin: { type: "boolean" },
          envVars: { type: "boolean", description: "Whether environment variables can be stored." },
          placeholderSecrets: {
            type: "boolean",
            description: "A secret still holds the repository's example value, which the server refuses to use.",
          },
          githubApp: {
            type: ["object", "null"],
            properties: { slug: { type: "string" } },
          },
        },
      },
      Me: {
        type: "object",
        required: ["via", "team", "user"],
        properties: {
          via: { enum: ["bootstrap", "token", "session"] },
          team: {
            type: ["object", "null"],
            properties: { id: { type: "string" }, slug: { type: "string" }, name: { type: "string" } },
          },
          user: {
            type: ["object", "null"],
            properties: {
              id: { type: "string" },
              login: { type: "string" },
              name: { type: ["string", "null"] },
              avatarUrl: { type: ["string", "null"] },
            },
          },
        },
      },
      EnvVar: {
        type: "object",
        required: ["key", "target", "updatedAt"],
        properties: {
          key: { type: "string" },
          target: { type: "string", enum: ["production", "preview", "development"] },
          updatedAt: { type: "integer" },
          value: { type: "string", description: "Only with values=true." },
        },
      },
      Project: {
        type: "object",
        required: ["id", "name", "createdAt", "productionUrl"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          createdAt: { type: "integer", description: "Unix milliseconds." },
          productionUrl: { type: ["string", "null"] },
          git: { oneOf: [ref("GitMeta"), { type: "null" }] },
          productionDeploymentId: { type: ["string", "null"] },
          protection: { type: "string", enum: ["off", "previews", "all"] },
          previewRetentionDays: { type: ["integer", "null"] },
        },
      },
      Protection: {
        type: "object",
        required: ["mode"],
        properties: { mode: { type: "string", enum: ["off", "previews", "all"] } },
      },
      ManifestFile: {
        type: "object",
        required: ["path", "sha256", "size"],
        properties: {
          path: { type: "string", description: "URL path of the file, starting with /." },
          sha256: { type: "string", pattern: "^[0-9a-f]{64}$" },
          size: { type: "integer", minimum: 0, maximum: 26214400 },
        },
      },
      NewDeployment: {
        type: "object",
        required: ["project", "files"],
        properties: {
          project: { type: "string", description: "Lowercase letters, digits and single hyphens; at most 40." },
          target: { enum: ["preview", "production"], default: "preview" },
          files: { type: "array", minItems: 1, maxItems: 20000, items: ref("ManifestFile") },
          git: ref("GitMeta"),
          routing: ref("Routing"),
        },
      },
      Routing: {
        type: "object",
        description:
          "Routing rules, with the names and meaning they have in a vercel.json. Rules that cannot be honoured yet are skipped and reported in the response's warnings.",
        properties: {
          cleanUrls: { type: "boolean" },
          trailingSlash: { type: "boolean" },
          redirects: { type: "array", items: { type: "object" } },
          rewrites: { type: "array", items: { type: "object" } },
          headers: { type: "array", items: { type: "object" } },
        },
      },
      Domain: {
        type: "object",
        required: ["hostname", "createdAt"],
        properties: { hostname: { type: "string" }, createdAt: { type: "integer" } },
      },
      GitMeta: {
        type: "object",
        description: "Where the files came from. Reported by the client and not verified.",
        required: ["repo", "sha", "ref"],
        properties: {
          repo: { type: "string", description: "owner/name on GitHub." },
          sha: { type: "string", description: "Full lowercase commit hash." },
          ref: { type: "string", description: "Branch or tag name." },
        },
      },
      Deployment: {
        type: "object",
        required: [
          "id",
          "project",
          "target",
          "status",
          "url",
          "current",
          "productionUrl",
          "fileCount",
          "totalSize",
          "createdAt",
          "readyAt",
          "git",
        ],
        properties: {
          id: { type: "string" },
          project: { type: "string" },
          target: { enum: ["preview", "production"] },
          status: { enum: ["uploading", "ready", "failed"] },
          url: { type: "string", description: "The deployment's own permanent address." },
          current: { type: "boolean", description: "True for the deployment production serves now." },
          productionUrl: { type: ["string", "null"] },
          fileCount: { type: "integer" },
          totalSize: { type: "integer" },
          createdAt: { type: "integer" },
          readyAt: { type: ["integer", "null"] },
        },
      },
      DeploymentResult: {
        type: "object",
        required: ["deployment"],
        properties: { deployment: ref("Deployment") },
      },
      Token: {
        type: "object",
        required: ["id", "name", "createdAt"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          createdAt: { type: "integer" },
          lastUsedAt: { type: ["integer", "null"] },
        },
      },
    },
  },
} as const;
