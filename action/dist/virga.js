#!/usr/bin/env node

// src/index.ts
import { readFile as readFile4, stat as stat3 } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";

// ../config/src/index.ts
var MAX_PROJECT_NAME_LENGTH = 40;
var MAX_FILES_PER_DEPLOYMENT = 2e4;
var MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;
var RESERVED_PROJECT_NAMES = /* @__PURE__ */ new Set(["www", "api", "app", "admin", "dashboard", "virga"]);
var PROJECT_NAME_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
function validateProjectName(name) {
  if (name.length === 0) return "Project name is empty.";
  if (name.length > MAX_PROJECT_NAME_LENGTH) {
    return `Project name is longer than ${MAX_PROJECT_NAME_LENGTH} characters.`;
  }
  if (!PROJECT_NAME_RE.test(name)) {
    return "Project name may only contain lowercase letters, digits and hyphens, and must start and end with a letter or digit.";
  }
  if (name.includes("--")) return "Project name may not contain consecutive hyphens.";
  if (RESERVED_PROJECT_NAMES.has(name)) return `"${name}" is a reserved name.`;
  return null;
}
function slugifyProjectName(input) {
  return input.toLowerCase().replace(/^@[^/]+\//, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, MAX_PROJECT_NAME_LENGTH).replace(/-+$/g, "");
}
function parseProjectConfig(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { error: `virga.json is not valid JSON: ${e.message}` };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { error: "virga.json must contain a JSON object." };
  }
  const { name, outputDirectory } = raw;
  const config = {};
  if (name !== void 0) {
    if (typeof name !== "string") return { error: "virga.json: name must be a string." };
    const nameError = validateProjectName(name);
    if (nameError) return { error: `virga.json: ${nameError}` };
    config.name = name;
  }
  if (outputDirectory !== void 0) {
    if (typeof outputDirectory !== "string" || outputDirectory.length === 0) {
      return { error: "virga.json: outputDirectory must be a non-empty string." };
    }
    config.outputDirectory = outputDirectory;
  }
  return { config };
}
var VERCEL_KEYS_NOT_APPLIED = [
  "redirects",
  "rewrites",
  "headers",
  "routes",
  "cleanUrls",
  "trailingSlash",
  "functions",
  "crons",
  "regions",
  "images",
  "buildCommand",
  "installCommand",
  "devCommand",
  "framework",
  "ignoreCommand",
  "git",
  "github"
];
function parseVercelConfig(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { error: `vercel.json is not valid JSON: ${e.message}` };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { error: "vercel.json must contain a JSON object." };
  }
  const record = raw;
  const config = { unsupported: VERCEL_KEYS_NOT_APPLIED.filter((key) => record[key] !== void 0) };
  if (typeof record.outputDirectory === "string" && record.outputDirectory.length > 0) {
    config.outputDirectory = record.outputDirectory;
  }
  return { config };
}

// src/credentials.ts
import { chmod, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
var CliError = class extends Error {
};
function credentialsPath() {
  const base = process.env.XDG_CONFIG_HOME || join(homedir(), ".config");
  return join(base, "virga", "config.json");
}
async function saveCredentials(creds) {
  const path = credentialsPath();
  await mkdir(dirname(path), { recursive: true, mode: 448 });
  await writeFile(path, JSON.stringify(creds, null, 2) + "\n", { mode: 384 });
  await chmod(path, 384);
  return path;
}
async function clearCredentials() {
  await rm(credentialsPath(), { force: true });
}
async function loadCredentials() {
  let saved = {};
  try {
    saved = JSON.parse(await readFile(credentialsPath(), "utf8"));
  } catch {
  }
  const apiUrl = process.env.VIRGA_API_URL || saved.apiUrl;
  const token = process.env.VIRGA_TOKEN || saved.token;
  if (!apiUrl || !token) {
    throw new CliError("Not logged in. Run `virga login`, or set VIRGA_API_URL and VIRGA_TOKEN.");
  }
  return { apiUrl: normalizeApiUrl(apiUrl), token };
}
function normalizeApiUrl(input) {
  let url;
  try {
    url = new URL(input);
  } catch {
    throw new CliError(`"${input}" is not a valid URL.`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new CliError("The API URL must start with https:// or http://.");
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
  if (url.protocol === "http:" && !local) {
    throw new CliError("Refusing to send a token over plain http to a remote server. Use https://.");
  }
  return url.origin;
}

// src/client.ts
var Client = class {
  constructor(creds) {
    this.creds = creds;
  }
  creds;
  async request(method, path, body) {
    return this.send(method, path, body === void 0 ? void 0 : JSON.stringify(body), "application/json");
  }
  async uploadBlob(sha256, bytes) {
    let lastError;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await this.send("PUT", `/v1/blobs/${sha256}`, bytes, "application/octet-stream");
        return;
      } catch (e) {
        lastError = e;
        if (!(e instanceof ApiError) || !e.retryable) throw e;
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
    throw lastError;
  }
  async send(method, path, body, contentType) {
    let res;
    try {
      res = await fetch(this.creds.apiUrl + path, {
        method,
        headers: {
          authorization: `Bearer ${this.creds.token}`,
          ...body === void 0 ? {} : { "content-type": contentType }
        },
        body
      });
    } catch (e) {
      throw new ApiError(`Could not reach ${this.creds.apiUrl}: ${e.message}`, true);
    }
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    if (!res.ok) {
      const message = json?.error?.message ?? `HTTP ${res.status} from the server.`;
      throw new ApiError(message, res.status >= 500);
    }
    return json;
  }
};
var ApiError = class extends CliError {
  constructor(message, retryable) {
    super(message);
    this.retryable = retryable;
  }
  retryable;
};

// src/files.ts
import { createHash } from "node:crypto";
import { readdir, readFile as readFile2, stat } from "node:fs/promises";
import { join as join2 } from "node:path";
var ALLOWED_DOT_ENTRIES = /* @__PURE__ */ new Set([".well-known"]);
var SKIPPED_DIRECTORIES = /* @__PURE__ */ new Set(["node_modules"]);
async function collectFiles(root) {
  const info = await stat(root).catch(() => null);
  if (!info?.isDirectory()) throw new CliError(`${root} is not a directory.`);
  const files = [];
  async function walk(dir, urlPrefix) {
    const entries = await readdir(dir, { withFileTypes: true });
    entries.sort((a, b) => a.name < b.name ? -1 : 1);
    for (const entry of entries) {
      if (entry.name.startsWith(".") && !ALLOWED_DOT_ENTRIES.has(entry.name)) continue;
      const absolutePath = join2(dir, entry.name);
      const path = `${urlPrefix}/${entry.name}`;
      if (entry.isDirectory()) {
        if (SKIPPED_DIRECTORIES.has(entry.name)) continue;
        await walk(absolutePath, path);
      } else if (entry.isFile()) {
        const bytes = await readFile2(absolutePath);
        if (bytes.byteLength > MAX_FILE_SIZE_BYTES) {
          throw new CliError(`${path} is larger than ${MAX_FILE_SIZE_BYTES / 1024 / 1024} MB.`);
        }
        files.push({
          path,
          absolutePath,
          size: bytes.byteLength,
          sha256: createHash("sha256").update(bytes).digest("hex")
        });
        if (files.length > MAX_FILES_PER_DEPLOYMENT) {
          throw new CliError(`More than ${MAX_FILES_PER_DEPLOYMENT} files; is this the right directory?`);
        }
      }
    }
  }
  await walk(root, "");
  if (files.length === 0) throw new CliError(`${root} has no files to deploy.`);
  return files;
}

// src/git.ts
function gitMetaFromEnv(env) {
  if (env.GITHUB_ACTIONS !== "true") return void 0;
  const repo = env.GITHUB_REPOSITORY;
  const sha = env.VIRGA_GIT_SHA || env.GITHUB_SHA;
  const ref = env.GITHUB_HEAD_REF || env.GITHUB_REF_NAME;
  if (!repo || !sha || !ref) return void 0;
  return { repo, sha, ref };
}

// src/ids.ts
function deploymentIdFrom(input) {
  let host = input.trim();
  try {
    if (host.includes("://")) host = new URL(host).hostname;
  } catch {
    return null;
  }
  const label = host.split(".")[0] ?? "";
  const id = label.includes("--") ? label.slice(label.lastIndexOf("--") + 2) : label;
  return /^[a-z0-9]{6,32}$/.test(id) ? id : null;
}

// src/project.ts
import { readFile as readFile3, stat as stat2 } from "node:fs/promises";
import { join as join3 } from "node:path";
var VERCEL_BUILD_OUTPUT = join3(".vercel", "output", "static");
async function readIfPresent(path) {
  try {
    return await readFile3(path, "utf8");
  } catch {
    return null;
  }
}
async function resolveProject(root) {
  const virga = await readIfPresent(join3(root, "virga.json"));
  if (virga !== null) {
    const parsed = parseProjectConfig(virga);
    if ("error" in parsed) throw new CliError(parsed.error);
    return { ...parsed.config, source: "virga.json", warnings: [] };
  }
  const warnings = [];
  let outputDirectory;
  let source = "defaults";
  const vercel = await readIfPresent(join3(root, "vercel.json"));
  if (vercel !== null) {
    const parsed = parseVercelConfig(vercel);
    if ("error" in parsed) throw new CliError(parsed.error);
    source = "vercel.json";
    outputDirectory = parsed.config.outputDirectory;
    if (parsed.config.unsupported.length > 0) {
      warnings.push(
        `vercel.json settings that Virga does not apply yet: ${parsed.config.unsupported.join(", ")}. The site is deployed without them.`
      );
    }
  }
  if (!outputDirectory) {
    const built = await stat2(join3(root, VERCEL_BUILD_OUTPUT)).catch(() => null);
    if (built?.isDirectory()) {
      outputDirectory = VERCEL_BUILD_OUTPUT;
      if (source === "defaults") source = ".vercel/output";
      const functions = await stat2(join3(root, ".vercel", "output", "functions")).catch(() => null);
      if (functions?.isDirectory()) {
        warnings.push(
          "This build has server functions in .vercel/output/functions. Virga deploys only its static files for now."
        );
      }
    }
  }
  return { outputDirectory, source, warnings };
}

// src/index.ts
var HELP = `virga - deploy to your Virga server

Usage
  virga [dir] [--prod]                        Deploy (same as "virga deploy")
  virga deploy [dir] [--project <name>] [--prod]
                                              Deploy a directory of static files
  virga ls [--project <name>]                 List a project's deployments
  virga promote <deployment>                  Make a deployment the production one
                                              (takes a deployment id or URL)
  virga rollback [deployment]                 Go back to the previous production
                                              deployment, or to the one given
  virga projects                              List projects
  virga login --api <url> [--token <token>]   Save a login (asks for the token if not given)
  virga logout                                Forget the saved login
  virga whoami                                Show who the saved login is

Coming from Vercel? The commands above match "vercel", "vercel --prod",
"vercel ls", "vercel promote" and "vercel rollback".

What gets deployed, first match wins:
  virga.json         { "name": "my-site", "outputDirectory": "dist" }
  vercel.json        its "outputDirectory"
  .vercel/output     the static files from "vercel build"
  otherwise          the current directory

Options
  -t, --token <token>                         Use this token for one command
  -y, --yes                                   Accepted for compatibility; Virga never prompts on deploy

Environment
  VIRGA_API_URL, VIRGA_TOKEN                  Use instead of a saved login (for CI)
`;
var log = (message) => void process.stderr.write(message + "\n");
async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      api: { type: "string" },
      token: { type: "string", short: "t" },
      yes: { type: "boolean", short: "y" },
      project: { type: "string" },
      prod: { type: "boolean" }
    }
  });
  const [command, ...rest] = positionals;
  if (values.help || command === "help") {
    process.stdout.write(HELP);
    return;
  }
  if (values.token && command !== "login") process.env.VIRGA_TOKEN = values.token;
  const prod = values.prod ?? false;
  if (!command) return deploy(void 0, values.project, prod);
  switch (command) {
    case "login":
      return login(values.api, values.token);
    case "logout":
      await clearCredentials();
      log("Logged out.");
      return;
    case "whoami":
      return whoami();
    case "projects":
      return listProjects();
    case "project":
      if (rest[0] === "ls" || rest[0] === "list") return listProjects();
      throw new CliError("Only `virga project ls` is available.");
    case "deployments":
    case "ls":
    case "list":
      return listDeployments(values.project);
    case "rollback":
      return rollback(rest[0], values.project);
    case "promote":
      return promote(rest[0]);
    case "deploy":
      return deploy(rest[0], values.project, prod);
    default: {
      const info = await stat3(command).catch(() => null);
      if (info?.isDirectory()) return deploy(command, values.project, prod);
      throw new CliError(`Unknown command "${command}". Run \`virga --help\`.`);
    }
  }
}
async function login(api, token) {
  if (!api) throw new CliError("Give the server address: virga login --api https://virga.example.com");
  const apiUrl = normalizeApiUrl(api);
  if (!token) {
    const rl = createInterface({ input: process.stdin, output: process.stderr });
    token = (await rl.question("Token: ")).trim();
    rl.close();
  }
  if (!token) throw new CliError("No token given.");
  const me = await new Client({ apiUrl, token }).request("GET", "/v1/me");
  const path = await saveCredentials({ apiUrl, token });
  log(`Logged in to ${apiUrl} as ${describe(me)}. Saved to ${path}.`);
}
var describe = (me) => `${me.user?.login ?? `${me.via} token`} (team ${me.team?.slug ?? "?"})`;
async function whoami() {
  const creds = await loadCredentials();
  const me = await new Client(creds).request("GET", "/v1/me");
  process.stdout.write(`${describe(me)} on ${creds.apiUrl}
`);
}
async function listProjects() {
  const client = new Client(await loadCredentials());
  const { projects } = await client.request(
    "GET",
    "/v1/projects"
  );
  if (projects.length === 0) return log("No projects yet. Run `virga deploy` in a site's directory.");
  for (const p of projects) process.stdout.write(`${p.name}	${p.productionUrl ?? "(no production deployment)"}
`);
}
async function listDeployments(projectArg) {
  const project = projectArg ?? (await resolveProject(".")).name ?? slugifyProjectName(basename(process.cwd()));
  const client = new Client(await loadCredentials());
  const { deployments } = await client.request(
    "GET",
    `/v1/projects/${encodeURIComponent(project)}`
  );
  if (deployments.length === 0) return log(`Project "${project}" has no deployments.`);
  for (const d of deployments) {
    const when = new Date(d.createdAt).toISOString().replace("T", " ").slice(0, 16);
    const state = d.current ? "current" : d.status === "ready" ? d.target : d.status;
    process.stdout.write(`${d.id}	${state}	${when}	${d.url}
`);
  }
}
async function promote(arg) {
  const id = arg ? deploymentIdFrom(arg) : null;
  if (!id) throw new CliError("Give a deployment id or URL: virga promote <deployment>. See `virga deployments`.");
  const client = new Client(await loadCredentials());
  const { deployment } = await client.request("POST", `/v1/deployments/${id}/promote`);
  log(`Production for "${deployment.project}" now serves ${deployment.url}`);
  log("Visitors see the change within about a minute.");
  process.stdout.write(`${deployment.productionUrl ?? deployment.url}
`);
}
async function rollback(arg, projectArg) {
  if (arg) return promote(arg);
  const project = projectArg ?? (await resolveProject(".")).name ?? slugifyProjectName(basename(process.cwd()));
  const client = new Client(await loadCredentials());
  const { deployments } = await client.request(
    "GET",
    `/v1/projects/${encodeURIComponent(project)}`
  );
  const current = deployments.findIndex((d) => d.current);
  if (current === -1) throw new CliError(`Project "${project}" has no production deployment to roll back from.`);
  const previous = deployments.slice(current + 1).find((d) => d.status === "ready" && d.target === "production");
  if (!previous) {
    throw new CliError("There is no earlier production deployment. Pick one from `virga ls` and use `virga promote`.");
  }
  return promote(previous.id);
}
async function deploy(dirArg, projectArg, prod) {
  const config = await resolveProject(".");
  for (const warning of config.warnings) log(`Note: ${warning}`);
  const root = resolve(dirArg ?? config.outputDirectory ?? ".");
  const project = projectArg ?? config.name ?? slugifyProjectName(basename(process.cwd()));
  const nameError = validateProjectName(project);
  if (nameError) throw new CliError(`${nameError} Set one with --project or "name" in virga.json.`);
  const client = new Client(await loadCredentials());
  const files = await collectFiles(root);
  const totalSize = files.reduce((sum, f) => sum + f.size, 0);
  log(`Deploying ${files.length} files (${formatBytes(totalSize)}) from ${root} to project "${project}"`);
  const created = await client.request("POST", "/v1/deployments", {
    project,
    target: prod ? "production" : "preview",
    files: files.map(({ path, sha256, size }) => ({ path, sha256, size })),
    git: gitMetaFromEnv(process.env)
  });
  const byHash = new Map(files.map((f) => [f.sha256, f]));
  const queue = created.missing.map((sha256) => byHash.get(sha256));
  log(
    queue.length === 0 ? "All files already uploaded." : `Uploading ${queue.length} new file${queue.length === 1 ? "" : "s"}`
  );
  await Promise.all(
    Array.from({ length: Math.min(6, queue.length) }, async () => {
      for (let file = queue.pop(); file; file = queue.pop()) {
        await client.uploadBlob(file.sha256, await readFile4(file.absolutePath));
      }
    })
  );
  const { deployment } = await client.request(
    "POST",
    `/v1/deployments/${created.deployment.id}/finalize`
  );
  log(`Ready: ${deployment.url}`);
  if (deployment.productionUrl) log(`Production: ${deployment.productionUrl}`);
  process.stdout.write((deployment.productionUrl ?? deployment.url) + "\n");
}
function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} kB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
main().catch((e) => {
  if (e instanceof CliError) {
    log(`Error: ${e.message}`);
  } else {
    console.error(e);
  }
  process.exitCode = 1;
});
