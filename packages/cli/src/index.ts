import { readFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { type ProjectConfig, parseProjectConfig, slugifyProjectName, validateProjectName } from "@virga/config";
import { Client, type DeploymentInfo } from "./client";
import { CliError, clearCredentials, loadCredentials, normalizeApiUrl, saveCredentials } from "./credentials";
import { collectFiles } from "./files";
import { deploymentIdFrom } from "./ids";

const HELP = `virga - deploy to your Virga server

Usage
  virga login --api <url> [--token <token>]   Save a login (asks for the token if not given)
  virga logout                                Forget the saved login
  virga whoami                                Show who the saved login is
  virga deploy [dir] [--project <name>] [--prod]
                                              Deploy a directory of static files
  virga projects                              List projects
  virga deployments [--project <name>]        List a project's deployments
  virga promote <deployment>                  Make a deployment the production one.
                                              Takes a deployment id or URL; use it
                                              to roll back to an earlier deployment

Deploy reads virga.json in the current directory:
  { "name": "my-site", "outputDirectory": "dist" }

Environment
  VIRGA_API_URL, VIRGA_TOKEN                  Use instead of a saved login (for CI)
`;

// Progress goes to stderr so that stdout carries only the result (the URL).
const log = (message: string): void => void process.stderr.write(message + "\n");

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      api: { type: "string" },
      token: { type: "string" },
      project: { type: "string" },
      prod: { type: "boolean" },
    },
  });
  const [command, ...rest] = positionals;

  if (values.help || !command || command === "help") {
    process.stdout.write(HELP);
    return;
  }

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
    case "deployments":
      return listDeployments(values.project);
    case "promote":
      return promote(rest[0]);
    case "deploy":
      return deploy(rest[0], values.project, values.prod ?? false);
    default:
      throw new CliError(`Unknown command "${command}". Run \`virga --help\`.`);
  }
}

async function login(api: string | undefined, token: string | undefined): Promise<void> {
  if (!api) throw new CliError("Give the server address: virga login --api https://virga.example.com");
  const apiUrl = normalizeApiUrl(api);
  if (!token) {
    const rl = createInterface({ input: process.stdin, output: process.stderr });
    token = (await rl.question("Token: ")).trim();
    rl.close();
  }
  if (!token) throw new CliError("No token given.");
  const me = await new Client({ apiUrl, token }).request<Me>("GET", "/v1/me");
  const path = await saveCredentials({ apiUrl, token });
  log(`Logged in to ${apiUrl} as ${describe(me)}. Saved to ${path}.`);
}

interface Me {
  via: string;
  team: { slug: string; name: string } | null;
  user: { login: string } | null;
}

const describe = (me: Me) => `${me.user?.login ?? `${me.via} token`} (team ${me.team?.slug ?? "?"})`;

async function whoami(): Promise<void> {
  const creds = await loadCredentials();
  const me = await new Client(creds).request<Me>("GET", "/v1/me");
  process.stdout.write(`${describe(me)} on ${creds.apiUrl}\n`);
}

async function listProjects(): Promise<void> {
  const client = new Client(await loadCredentials());
  const { projects } = await client.request<{ projects: { name: string; productionUrl: string | null }[] }>(
    "GET",
    "/v1/projects",
  );
  if (projects.length === 0) return log("No projects yet. Run `virga deploy` in a site's directory.");
  for (const p of projects) process.stdout.write(`${p.name}\t${p.productionUrl ?? "(no production deployment)"}\n`);
}

async function listDeployments(projectArg: string | undefined): Promise<void> {
  const project = projectArg ?? (await readProjectConfig()).name ?? slugifyProjectName(basename(process.cwd()));
  const client = new Client(await loadCredentials());
  const { deployments } = await client.request<{ deployments: DeploymentInfo[] }>(
    "GET",
    `/v1/projects/${encodeURIComponent(project)}`,
  );
  if (deployments.length === 0) return log(`Project "${project}" has no deployments.`);
  for (const d of deployments) {
    const when = new Date(d.createdAt).toISOString().replace("T", " ").slice(0, 16);
    const state = d.current ? "current" : d.status === "ready" ? d.target : d.status;
    process.stdout.write(`${d.id}\t${state}\t${when}\t${d.url}\n`);
  }
}

async function promote(arg: string | undefined): Promise<void> {
  const id = arg ? deploymentIdFrom(arg) : null;
  if (!id) throw new CliError("Give a deployment id or URL: virga promote <deployment>. See `virga deployments`.");
  const client = new Client(await loadCredentials());
  const { deployment } = await client.request<{ deployment: DeploymentInfo }>("POST", `/v1/deployments/${id}/promote`);
  log(`Production for "${deployment.project}" now serves ${deployment.url}`);
  log("Visitors see the change within about a minute.");
  process.stdout.write(`${deployment.productionUrl ?? deployment.url}\n`);
}

async function readProjectConfig(): Promise<ProjectConfig> {
  let text: string;
  try {
    text = await readFile("virga.json", "utf8");
  } catch {
    return {};
  }
  const parsed = parseProjectConfig(text);
  if ("error" in parsed) throw new CliError(parsed.error);
  return parsed.config;
}

async function deploy(dirArg: string | undefined, projectArg: string | undefined, prod: boolean): Promise<void> {
  const config = await readProjectConfig();
  const root = resolve(dirArg ?? config.outputDirectory ?? ".");
  const project = projectArg ?? config.name ?? slugifyProjectName(basename(process.cwd()));
  const nameError = validateProjectName(project);
  if (nameError) throw new CliError(`${nameError} Set one with --project or "name" in virga.json.`);

  const client = new Client(await loadCredentials());
  const files = await collectFiles(root);
  const totalSize = files.reduce((sum, f) => sum + f.size, 0);
  log(`Deploying ${files.length} files (${formatBytes(totalSize)}) from ${root} to project "${project}"`);

  const created = await client.request<{ deployment: DeploymentInfo; missing: string[] }>("POST", "/v1/deployments", {
    project,
    target: prod ? "production" : "preview",
    files: files.map(({ path, sha256, size }) => ({ path, sha256, size })),
  });

  const byHash = new Map(files.map((f) => [f.sha256, f]));
  const queue = created.missing.map((sha256) => byHash.get(sha256)!);
  log(
    queue.length === 0
      ? "All files already uploaded."
      : `Uploading ${queue.length} new file${queue.length === 1 ? "" : "s"}`,
  );
  await Promise.all(
    Array.from({ length: Math.min(6, queue.length) }, async () => {
      for (let file = queue.pop(); file; file = queue.pop()) {
        await client.uploadBlob(file.sha256, await readFile(file.absolutePath));
      }
    }),
  );

  const { deployment } = await client.request<{ deployment: DeploymentInfo }>(
    "POST",
    `/v1/deployments/${created.deployment.id}/finalize`,
  );
  log(`Ready: ${deployment.url}`);
  if (deployment.productionUrl) log(`Production: ${deployment.productionUrl}`);
  process.stdout.write((deployment.productionUrl ?? deployment.url) + "\n");
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} kB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

main().catch((e: unknown) => {
  if (e instanceof CliError) {
    log(`Error: ${e.message}`);
  } else {
    console.error(e);
  }
  process.exitCode = 1;
});
