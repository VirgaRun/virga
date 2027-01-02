import type { Context, Hono } from "hono";
import type { AppEnv } from "./env";
import { sha256Hex } from "./util";

// A Model Context Protocol server, so an AI agent can work with this Virga
// server through the same access token a person would give the CLI.
//
// It is a thin layer: every tool is carried out by calling this server's own
// HTTP API with the caller's token, so a tool can do exactly what that token
// may do over the API and nothing else. There is no second set of rules.
//
// Transport: "streamable HTTP" in its simplest form. One JSON-RPC message per
// POST, answered with JSON; no sessions and no server-initiated stream.

const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER_VERSION = "0.1.0";

/** What an agent may send in one deploy_site call. Larger sites belong to the CLI. */
const MAX_INLINE_FILES = 200;
const MAX_INLINE_BYTES = 2 * 1024 * 1024;

const INSTRUCTIONS = `Virga hosts websites on Cloudflare. A project has deployments; each deployment has its own address, and one of them is the production deployment.
- Use list_projects and get_project to look before changing anything.
- deploy_site uploads a small static site given as files. For a real project, build it and run the "virga" command line tool instead; this tool is for small sites an agent writes itself.
- A deployment is a preview unless production is true. promote_deployment makes an existing deployment the production one, which is also how to roll back.
- Environment variable values can be set but are never returned.
- Removing a project or a deployment cannot be undone. Ask the person first.`;

type Json = Record<string, unknown>;
interface Tool {
  name: string;
  title: string;
  description: string;
  inputSchema: Json;
  annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean };
  run: (args: Json, api: Api) => Promise<unknown>;
}

/** Calls this server's own HTTP API as the caller. Throws ToolError on a refusal. */
type Api = (method: string, path: string, body?: unknown, raw?: { bytes: ArrayBuffer }) => Promise<Json>;

class ToolError extends Error {}

const text = (value: unknown, name: string): string => {
  if (typeof value !== "string" || value.length === 0) throw new ToolError(`${name} is required.`);
  return value;
};
const seg = (value: unknown, name: string) => {
  const part = text(value, name);
  // "." and ".." would be resolved as path steps and reach a different route.
  if (part === "." || part === "..") throw new ToolError(`${name} is not valid.`);
  return encodeURIComponent(part);
};
const str = (description: string) => ({ type: "string", description });
const PROJECT = str("The project's name.");
const TARGETS = {
  type: "array",
  items: { type: "string", enum: ["production", "preview", "development"] },
  description: "Environments the value applies to. Defaults to all three.",
};
const object = (properties: Json, required: string[] = []) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});

const TOOLS: Tool[] = [
  {
    name: "whoami",
    title: "Who am I",
    description: "The team and user this access token belongs to, and the domain sites are served under.",
    inputSchema: object({}),
    annotations: { readOnlyHint: true },
    run: async (_args, api) => ({ ...(await api("GET", "/v1/me")), server: await api("GET", "/v1/meta") }),
  },
  {
    name: "list_projects",
    title: "List projects",
    description: "Every project of the team, with its production address.",
    inputSchema: object({}),
    annotations: { readOnlyHint: true },
    run: (_args, api) => api("GET", "/v1/projects"),
  },
  {
    name: "get_project",
    title: "Get a project",
    description: "One project with its recent deployments, custom domains and connected repositories.",
    inputSchema: object({ project: PROJECT }, ["project"]),
    annotations: { readOnlyHint: true },
    run: (args, api) => api("GET", `/v1/projects/${seg(args.project, "project")}`),
  },
  {
    name: "create_project",
    title: "Create a project",
    description: "Create an empty project. Deploying to a new name creates the project too, so this is rarely needed.",
    inputSchema: object({ name: str("Lowercase letters, digits and hyphens.") }, ["name"]),
    run: (args, api) => api("POST", "/v1/projects", { name: text(args.name, "name") }),
  },
  {
    name: "remove_project",
    title: "Remove a project",
    description:
      "Remove a project with all its deployments, domains and variables. Its addresses stop working. This cannot be undone.",
    inputSchema: object({ project: PROJECT }, ["project"]),
    annotations: { destructiveHint: true },
    run: (args, api) => api("DELETE", `/v1/projects/${seg(args.project, "project")}`),
  },
  {
    name: "deploy_site",
    title: "Deploy a small site",
    description: `Deploy a static site given as files, and return its address. At most ${MAX_INLINE_FILES} files and ${MAX_INLINE_BYTES / 1024 / 1024} MB in all. The site needs an /index.html. A preview unless production is true.`,
    inputSchema: object(
      {
        project: PROJECT,
        production: { type: "boolean", description: "Make this the production deployment. Default false." },
        files: {
          type: "array",
          description: "The site's files.",
          items: object(
            {
              path: str('Path within the site, starting with "/", for example "/index.html".'),
              content: str("The file's content."),
              encoding: {
                type: "string",
                enum: ["utf8", "base64"],
                description: "Default utf8. Use base64 for images.",
              },
            },
            ["path", "content"],
          ),
        },
        routing: {
          type: "object",
          description:
            "Optional redirects, rewrites, headers, cleanUrls and trailingSlash, in the syntax of vercel.json.",
        },
      },
      ["project", "files"],
    ),
    run: deploySite,
  },
  {
    name: "get_deployment",
    title: "Get a deployment",
    description: "One deployment: its status, address, and the commit it came from if known.",
    inputSchema: object({ deployment: str("The deployment's id.") }, ["deployment"]),
    annotations: { readOnlyHint: true },
    run: (args, api) => api("GET", `/v1/deployments/${seg(args.deployment, "deployment")}`),
  },
  {
    name: "promote_deployment",
    title: "Promote a deployment to production",
    description:
      "Point the project's production address and its custom domains at an existing deployment. Promoting an earlier deployment is how to roll back.",
    inputSchema: object({ deployment: str("The deployment's id.") }, ["deployment"]),
    annotations: { idempotentHint: true },
    run: (args, api) => api("POST", `/v1/deployments/${seg(args.deployment, "deployment")}/promote`),
  },
  {
    name: "remove_deployment",
    title: "Remove a deployment",
    description: "Remove one deployment; its address stops working. The production deployment cannot be removed.",
    inputSchema: object({ deployment: str("The deployment's id.") }, ["deployment"]),
    annotations: { destructiveHint: true },
    run: (args, api) => api("DELETE", `/v1/deployments/${seg(args.deployment, "deployment")}`),
  },
  {
    name: "add_domain",
    title: "Add a custom domain",
    description:
      "Serve the project's production deployment on a domain. The domain must also be routed to the Virga Worker on Cloudflare, which this tool cannot do.",
    inputSchema: object({ project: PROJECT, domain: str("For example www.example.com.") }, ["project", "domain"]),
    run: (args, api) =>
      api("POST", `/v1/projects/${seg(args.project, "project")}/domains`, { hostname: text(args.domain, "domain") }),
  },
  {
    name: "remove_domain",
    title: "Remove a custom domain",
    description: "Stop serving the project on a domain.",
    inputSchema: object({ project: PROJECT, domain: str("The domain to remove.") }, ["project", "domain"]),
    annotations: { destructiveHint: true },
    run: (args, api) =>
      api("DELETE", `/v1/projects/${seg(args.project, "project")}/domains/${seg(args.domain, "domain")}`),
  },
  {
    name: "set_retention",
    title: "Set how long previews are kept",
    description:
      "Remove the project's preview deployments automatically once they are older than a number of days. The deployment production serves, and deployments made as production, are never removed this way. Removed deployments cannot be brought back.",
    inputSchema: object(
      {
        project: PROJECT,
        previewDays: { type: ["integer", "null"], description: "1 to 3650, or null to keep previews for good." },
      },
      ["project", "previewDays"],
    ),
    annotations: { destructiveHint: true, idempotentHint: true },
    run: (args, api) =>
      api("PUT", `/v1/projects/${seg(args.project, "project")}/retention`, { previewDays: args.previewDays ?? null }),
  },
  {
    name: "set_protection",
    title: "Set password protection",
    description:
      'Ask visitors for a password before they see the project\'s deployments. "previews" covers every deployment address and leaves the production address and custom domains open; "all" covers every address; "off" removes it. A password of at least 8 characters is needed to turn it on.',
    inputSchema: object(
      {
        project: PROJECT,
        mode: { type: "string", enum: ["off", "previews", "all"] },
        password: str("Leave out to keep the current password."),
      },
      ["project", "mode"],
    ),
    annotations: { idempotentHint: true },
    run: (args, api) =>
      api("PUT", `/v1/projects/${seg(args.project, "project")}/protection`, {
        mode: text(args.mode, "mode"),
        ...(typeof args.password === "string" ? { password: args.password } : {}),
      }),
  },
  {
    name: "list_env",
    title: "List environment variables",
    description: "The names of a project's environment variables and where each applies. Values are never returned.",
    inputSchema: object({ project: PROJECT }, ["project"]),
    annotations: { readOnlyHint: true },
    run: (args, api) => api("GET", `/v1/projects/${seg(args.project, "project")}/env`),
  },
  {
    name: "set_env",
    title: "Set an environment variable",
    description: "Set a variable for a project's builds, replacing any value it had.",
    inputSchema: object(
      { project: PROJECT, key: str("The variable's name."), value: str("Its value."), targets: TARGETS },
      ["project", "key", "value"],
    ),
    annotations: { idempotentHint: true },
    run: (args, api) => {
      if (typeof args.value !== "string") throw new ToolError("value is required.");
      return api("PUT", `/v1/projects/${seg(args.project, "project")}/env`, {
        key: text(args.key, "key"),
        value: args.value,
        ...(args.targets === undefined ? {} : { targets: args.targets }),
      });
    },
  },
  {
    name: "remove_env",
    title: "Remove an environment variable",
    description: "Remove a variable from every environment of a project.",
    inputSchema: object({ project: PROJECT, key: str("The variable's name.") }, ["project", "key"]),
    annotations: { destructiveHint: true },
    run: (args, api) => api("DELETE", `/v1/projects/${seg(args.project, "project")}/env/${seg(args.key, "key")}`),
  },
  {
    name: "connect_repository",
    title: "Connect a GitHub repository",
    description:
      "Let the workflows of a GitHub repository deploy to the project without a stored token. With productionBranch, only that branch may deploy to production.",
    inputSchema: object(
      {
        project: PROJECT,
        repository: str("owner/name on GitHub."),
        productionBranch: str("Optional. For example main."),
      },
      ["project", "repository"],
    ),
    annotations: { idempotentHint: true },
    run: (args, api) =>
      api("POST", `/v1/projects/${seg(args.project, "project")}/repositories`, {
        repo: text(args.repository, "repository"),
        ...(typeof args.productionBranch === "string" ? { productionBranch: args.productionBranch } : {}),
      }),
  },
  {
    name: "disconnect_repository",
    title: "Disconnect a GitHub repository",
    description: "Stop a repository's workflows from deploying to the project.",
    inputSchema: object({ project: PROJECT, repository: str("owner/name on GitHub.") }, ["project", "repository"]),
    annotations: { destructiveHint: true },
    run: (args, api) =>
      api(
        "DELETE",
        `/v1/projects/${seg(args.project, "project")}/repositories?repo=${seg(args.repository, "repository")}`,
      ),
  },
];

function decodeBase64(value: string): Uint8Array {
  try {
    return Uint8Array.from(atob(value), (ch) => ch.charCodeAt(0));
  } catch {
    throw new ToolError("A file marked base64 is not valid base64.");
  }
}

async function deploySite(args: Json, api: Api): Promise<unknown> {
  const project = text(args.project, "project");
  if (!Array.isArray(args.files) || args.files.length === 0) throw new ToolError("files must list at least one file.");
  if (args.files.length > MAX_INLINE_FILES) {
    throw new ToolError(`At most ${MAX_INLINE_FILES} files can be sent this way. Use the virga command line tool.`);
  }
  const files: { path: string; sha256: string; size: number; bytes: Uint8Array }[] = [];
  let total = 0;
  for (const file of args.files as Json[]) {
    const path = text(file?.path, "files[].path");
    if (typeof file.content !== "string") throw new ToolError(`${path}: content is required.`);
    const bytes = file.encoding === "base64" ? decodeBase64(file.content) : new TextEncoder().encode(file.content);
    total += bytes.byteLength;
    if (total > MAX_INLINE_BYTES) {
      throw new ToolError(
        `The files are larger than ${MAX_INLINE_BYTES / 1024 / 1024} MB in all. Use the virga command line tool.`,
      );
    }
    files.push({ path, sha256: await sha256Hex(bytes.buffer as ArrayBuffer), size: bytes.byteLength, bytes });
  }

  const created = await api("POST", "/v1/deployments", {
    project,
    target: args.production === true ? "production" : "preview",
    files: files.map(({ path, sha256, size }) => ({ path, sha256, size })),
    ...(args.routing === undefined ? {} : { routing: args.routing }),
  });
  const id = (created.deployment as { id: string }).id;
  const missing = new Set(created.missing as string[]);
  for (const file of files) {
    if (!missing.delete(file.sha256)) continue;
    await api("PUT", `/v1/blobs/${file.sha256}`, undefined, { bytes: file.bytes.buffer as ArrayBuffer });
  }
  const done = await api("POST", `/v1/deployments/${id}/finalize`);
  return { ...done, warnings: created.warnings };
}

const rpcError = (id: unknown, code: number, message: string) => ({
  jsonrpc: "2.0",
  id: id ?? null,
  error: { code, message },
});

export function addMcpRoute(app: Hono<AppEnv>): void {
  app.post("/mcp", async (c) => {
    // A browser page on another site must not be able to drive this, whatever
    // credentials it can make the browser send.
    const origin = c.req.header("origin");
    if (origin && origin !== new URL(c.req.url).origin) {
      return c.json(rpcError(null, -32600, "Cross-origin request refused."), 403);
    }
    const authorization = c.req.header("authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return c.json(rpcError(null, -32001, "An access token is required: Authorization: Bearer <token>."), 401, {
        "www-authenticate": "Bearer",
      });
    }

    const message = (await c.req.json().catch(() => null)) as Json | null;
    if (!message || Array.isArray(message) || message.jsonrpc !== "2.0" || typeof message.method !== "string") {
      return c.json(rpcError(null, -32600, "Expected one JSON-RPC 2.0 request."), 400);
    }
    const { id, method } = message;
    const params = (message.params ?? {}) as Json;
    // A notification has no id and gets no answer.
    if (id === undefined) return c.body(null, 202);

    const result = (value: unknown) => c.json({ jsonrpc: "2.0", id, result: value });
    switch (method) {
      case "initialize": {
        // Say so now if the token is not valid, not at the first tool call.
        try {
          await internalApi(app, c, authorization)("GET", "/v1/me");
        } catch {
          return c.json(rpcError(id, -32001, "The access token is not valid."), 401, { "www-authenticate": "Bearer" });
        }
        const asked = params.protocolVersion;
        return result({
          protocolVersion: PROTOCOL_VERSIONS.includes(asked as string) ? asked : PROTOCOL_VERSIONS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "virga", title: "Virga", version: SERVER_VERSION },
          instructions: INSTRUCTIONS,
        });
      }
      case "ping":
        return result({});
      case "tools/list":
        return result({ tools: TOOLS.map(({ run: _run, ...tool }) => tool) });
      case "tools/call": {
        const tool = TOOLS.find((candidate) => candidate.name === params.name);
        if (!tool) return c.json(rpcError(id, -32602, `Unknown tool: ${String(params.name)}`));
        const args = (params.arguments ?? {}) as Json;
        try {
          const value = await tool.run(args, internalApi(app, c, authorization));
          return result({ content: [{ type: "text", text: JSON.stringify(value, null, 2) }] });
        } catch (e) {
          // What went wrong is for the agent to read and act on, so it is a
          // tool result, not a protocol error. Unexpected failures say no more
          // than that they happened.
          const reason = e instanceof ToolError ? e.message : "The tool failed unexpectedly.";
          if (!(e instanceof ToolError)) console.error(e);
          return result({ content: [{ type: "text", text: reason }], isError: true });
        }
      }
      default:
        return c.json(rpcError(id, -32601, `Method not found: ${method}`));
    }
  });

  // There is no server-initiated stream to open with GET and no session to
  // end with DELETE; the protocol asks for 405 in that case.
  app.all("/mcp", (c) => c.json(rpcError(null, -32600, "Send JSON-RPC messages with POST."), 405, { allow: "POST" }));
}

/** Carry out a tool by calling this server's own API with the caller's token. */
function internalApi(app: Hono<AppEnv>, c: Context<AppEnv>, authorization: string): Api {
  const base = new URL(c.req.url).origin;
  return async (method, path, body, raw) => {
    const headers: Record<string, string> = { authorization };
    let payload: BodyInit | undefined;
    if (raw) {
      payload = raw.bytes;
      headers["content-length"] = String(raw.bytes.byteLength);
    } else if (body !== undefined) {
      payload = JSON.stringify(body);
      headers["content-type"] = "application/json";
    }
    const response = await app.fetch(
      new Request(base + path, { method, headers, body: payload }),
      c.env,
      c.executionCtx,
    );
    const json = (await response.json().catch(() => null)) as Json | null;
    if (!response.ok) {
      const message = (json?.error as { message?: string } | undefined)?.message;
      throw new ToolError(message ?? `The server answered ${response.status}.`);
    }
    return json ?? {};
  };
}
