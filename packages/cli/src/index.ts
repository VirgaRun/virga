import { spawn } from "node:child_process";
import { readFile, stat, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { ENV_TARGETS, isEnvTarget, slugifyProjectName, validateEnvKey, validateProjectName } from "@virga/config";
import pkg from "../package.json" with { type: "json" };
import { ApiError, Client, type DeploymentInfo } from "./client";
import {
  actionsCredentials,
  CliError,
  clearCredentials,
  loadCredentials,
  normalizeApiUrl,
  saveCredentials,
} from "./credentials";
import { startDevServer } from "./dev";
import { DOTENV_HEADER, formatDotenv } from "./dotenv";
import { collectFiles } from "./files";
import { gitMetaFromEnv } from "./git";
import { deploymentIdFrom } from "./ids";
import { linkedConfig } from "./link";
import { resolveProject } from "./project";

const HELP = `virga - deploy to your Virga server

Usage
  virga [dir] [--prod]                        Deploy (same as "virga deploy")
  virga deploy [dir] [--project <name>] [--prod]
                                              Deploy a directory of static files
  virga build                                 Run the project's build (its "build" script, or
                                              "buildCommand" from virga.json or vercel.json)
  virga ls [--project <name>]                 List a project's deployments
  virga promote <deployment>                  Make a deployment the production one
                                              (takes a deployment id or URL)
  virga rm <deployment> [--yes]               Remove a deployment (id or URL)
  virga dev [directory] [--port <port>]       Serve the built site on this machine, with its
                                              redirects, rewrites and headers, as a deployment
                                              would (default port 3000)
  virga link [project] [--yes]                Tie this directory to a project: writes its name
                                              to virga.json, and creates the project if needed
  virga pull [--environment <environment>]    Fetch the project's variables into .env.local
                                              (the same as virga env pull)
  virga project add <name>                    Create an empty project
  virga project rm <name> [--yes]             Remove a project and everything in it
  virga git connect <owner/repo> [--project <name>] [--production-branch <branch>]
                                              Let that GitHub repository's workflows deploy
                                              to the project without a stored token; with
                                              --production-branch, only that branch may
                                              deploy to production
  virga git disconnect <owner/repo> [--project <name>]
  virga rollback [deployment]                 Go back to the previous production
                                              deployment, or to the one given
  virga env ls [environment]                  List a project's environment variables
  virga env add <NAME> [environment]          Set a variable; the value is read from standard
                                              input, or asked for. Without an environment it
                                              applies to production, preview and development
  virga env rm <NAME> [environment] [--yes]   Remove a variable
  virga env pull [file] [--environment <environment>]
                                              Write the variables to a file (default .env.local,
                                              default environment development)
  virga retention [<days>|off] [--project <name>]
                                              Remove preview deployments older than so many days,
                                              automatically. Without an argument, shows the setting
  virga protect [off|previews|all] [--project <name>]
                                              Ask visitors for a password: on preview addresses,
                                              or on every address. The password is read from
                                              standard input, or asked for. Without an argument,
                                              shows the current setting
  virga domains ls [--project <name>]         List a project's custom domains
  virga domains add <domain> [project]        Serve production on a domain of your own
  virga domains rm <domain> [--project <name>]
                                              Stop serving on that domain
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
  a known framework  where its build writes: dist for Astro and Vite, out for Next.js, ...
  otherwise          the current directory
A project that has not been built is not uploaded: build it, or name the directory.

Options
  -t, --token <token>                         Use this token for one command
  -v, --version                               Print the version
  -y, --yes                                   Accepted for compatibility; Virga never prompts on deploy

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
      version: { type: "boolean", short: "v" },
      api: { type: "string" },
      token: { type: "string", short: "t" },
      yes: { type: "boolean", short: "y" },
      project: { type: "string" },
      prod: { type: "boolean" },
      "production-branch": { type: "string" },
      environment: { type: "string" },
      port: { type: "string", short: "p" },
      // Accepted for compatibility with `vercel deploy --prebuilt`: Virga always uploads what is already built.
      prebuilt: { type: "boolean" },
      // Accepted for compatibility with `vercel env add --force`; setting always replaces.
      force: { type: "boolean" },
    },
  });
  const [command, ...rest] = positionals;

  if (values.version) {
    process.stdout.write(`${pkg.version}\n`);
    return;
  }
  if (values.help || command === "help") {
    process.stdout.write(HELP);
    return;
  }
  // Like `vercel --token`: a token for this one command.
  if (values.token && command !== "login") process.env.VIRGA_TOKEN = values.token;
  const prod = values.prod ?? false;

  // Like `vercel`: no command means deploy this directory.
  if (!command) return deploy(undefined, values.project, prod);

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
      if (rest[0] === "rm" || rest[0] === "remove") return removeProject(rest[1], values.yes ?? false);
      if (rest[0] === "add") return addProject(rest[1]);
      throw new CliError("Use `virga project ls`, `virga project add <name>` or `virga project rm <name>`.");
    case "dev":
      return dev(rest[0], values.port);
    case "link":
      return link(rest[0] ?? values.project, values.yes ?? false);
    case "pull":
      return env(["pull", ...rest], {
        project: values.project,
        environment: values.environment,
        yes: values.yes ?? false,
      });
    case "git":
      return git(rest, values.project, values["production-branch"]);
    case "deployments":
    case "ls":
    case "list":
      return listDeployments(values.project);
    case "domains":
    case "domain":
      return domains(rest, values.project);
    case "retention":
      return retention(rest[0], values.project);
    case "protect":
    case "protection":
      return protect(rest[0], values.project);
    case "env":
      return env(rest, { project: values.project, environment: values.environment, yes: values.yes ?? false });
    case "rm":
    case "remove":
      return removeDeployment(rest[0], values.yes ?? false);
    case "rollback":
      return rollback(rest[0], values.project);
    case "promote":
      return promote(rest[0]);
    case "build":
      return build();
    case "deploy":
      return deploy(rest[0], values.project, prod);
    default: {
      // Like `vercel <dir>`: a directory in place of a command is deployed.
      const info = await stat(command).catch(() => null);
      if (info?.isDirectory()) return deploy(command, values.project, prod);
      throw new CliError(`Unknown command "${command}". Run \`virga --help\`.`);
    }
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
  const project = projectArg ?? (await resolveProject(".")).name ?? slugifyProjectName(basename(process.cwd()));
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

/** Ask before removing something, unless --yes was given. Never proceeds silently without a terminal. */
async function confirmRemoval(question: string, yes: boolean): Promise<void> {
  if (yes) return;
  if (!process.stdin.isTTY) throw new CliError("Nothing was removed. Pass --yes to confirm when not in a terminal.");
  const prompt = createInterface({ input: process.stdin, output: process.stderr });
  const answer = await prompt.question(`${question} [y/N] `);
  prompt.close();
  if (!/^y(es)?$/i.test(answer.trim())) throw new CliError("Nothing was removed.");
}

async function removeDeployment(arg: string | undefined, yes: boolean): Promise<void> {
  const id = arg ? deploymentIdFrom(arg) : null;
  if (!id)
    throw new CliError(
      "Give a deployment id or URL: virga rm <deployment>. To remove a project: virga project rm <name>.",
    );
  await confirmRemoval(`Remove deployment ${id}? Its address stops working.`, yes);
  await new Client(await loadCredentials()).request("DELETE", `/v1/deployments/${id}`);
  log(`Removed deployment ${id}.`);
}

async function removeProject(name: string | undefined, yes: boolean): Promise<void> {
  if (!name) throw new CliError("Give the project: virga project rm <name>");
  await confirmRemoval(`Remove project "${name}" with all its deployments and domains? This cannot be undone.`, yes);
  await new Client(await loadCredentials()).request("DELETE", `/v1/projects/${encodeURIComponent(name)}`);
  log(`Removed project "${name}".`);
}

async function addProject(name: string | undefined): Promise<void> {
  if (!name) throw new CliError("Give the project a name: virga project add <name>");
  const nameError = validateProjectName(name);
  if (nameError) throw new CliError(nameError);
  await new Client(await loadCredentials()).request("POST", "/v1/projects", { name });
  log(`Created project "${name}".`);
}

async function link(nameArg: string | undefined, yes: boolean): Promise<void> {
  const current = (await resolveProject(".")).name;
  const name = nameArg ?? current ?? slugifyProjectName(basename(process.cwd()));
  const nameError = validateProjectName(name);
  if (nameError) throw new CliError(nameError);

  const existing = await readFile("virga.json", "utf8").catch(() => null);
  const change = linkedConfig(existing, name);
  if (change?.previous && !yes) {
    throw new CliError(`virga.json names the project "${change.previous}". Pass --yes to change it to "${name}".`);
  }

  // The project must be this team's before the directory is tied to it.
  const client = new Client(await loadCredentials());
  const found = await client.request("GET", `/v1/projects/${encodeURIComponent(name)}`).then(
    () => true,
    () => false,
  );
  if (!found) await client.request("POST", "/v1/projects", { name });

  if (change) await writeFile("virga.json", change.text);
  log(`${found ? "Linked to" : "Created and linked to"} project "${name}".`);
  log(
    change ? "Wrote virga.json. Commit it, so everyone deploys to the same project." : "virga.json already names it.",
  );
}

async function git(args: string[], projectArg: string | undefined, productionBranch?: string): Promise<void> {
  const [action, repo] = args;
  if ((action !== "connect" && action !== "disconnect") || !repo) {
    throw new CliError("Use `virga git connect <owner/repo>` or `virga git disconnect <owner/repo>`.");
  }
  const project = projectArg ?? (await resolveProject(".")).name ?? slugifyProjectName(basename(process.cwd()));
  const client = new Client(await loadCredentials());
  const base = `/v1/projects/${encodeURIComponent(project)}/repositories`;
  if (action === "disconnect") {
    await client.request("DELETE", `${base}?repo=${encodeURIComponent(repo)}`);
    return log(`Workflows in ${repo} can no longer deploy to "${project}".`);
  }
  // Connecting is often the first thing done for a project, so create it if needed.
  await client.request("POST", "/v1/projects", { name: project }).catch(() => undefined);
  await client.request("POST", base, { repo, ...(productionBranch ? { productionBranch } : {}) });
  log(`Workflows in ${repo} can now deploy to "${project}" without a token.`);
  if (productionBranch)
    log(`Only the "${productionBranch}" branch can deploy to production; other branches get previews.`);
  log("The job needs `permissions: id-token: write`. See https://virga.run/docs/deploy-from-github/");
}

function envTarget(value: string | undefined, what: string) {
  if (value === undefined) return undefined;
  if (!isEnvTarget(value)) throw new CliError(`${what} must be one of: ${ENV_TARGETS.join(", ")}.`);
  return value;
}

async function readStandardInput(): Promise<string> {
  let data = "";
  for await (const piece of process.stdin) data += piece;
  // `echo value | virga env add NAME` should not store the line break echo adds.
  return data.replace(/\r?\n$/, "");
}

async function retention(value: string | undefined, projectArg: string | undefined): Promise<void> {
  const project = projectArg ?? (await resolveProject(".")).name ?? slugifyProjectName(basename(process.cwd()));
  const client = new Client(await loadCredentials());
  const path = `/v1/projects/${encodeURIComponent(project)}`;
  const describe = (days: number | null) =>
    days === null
      ? "preview deployments are kept until you remove them"
      : `preview deployments are removed after ${days} day${days === 1 ? "" : "s"}`;
  if (value === undefined) {
    const { project: now } = await client.request<{ project: { previewRetentionDays: number | null } }>("GET", path);
    return log(`Project "${project}": ${describe(now.previewRetentionDays ?? null)}.`);
  }
  const days = value === "off" ? null : Number(value);
  if (days !== null && (!/^\d+$/.test(value) || days < 1)) {
    throw new CliError("Use `virga retention <days>`, for example `virga retention 30`, or `virga retention off`.");
  }
  await client.request("PUT", `${path}/retention`, { previewDays: days });
  log(`Project "${project}": ${describe(days)}.`);
  if (days !== null) {
    log("The deployment production serves, and deployments made with --prod, are never removed this way.");
  }
}

async function protect(mode: string | undefined, projectArg: string | undefined): Promise<void> {
  const project = projectArg ?? (await resolveProject(".")).name ?? slugifyProjectName(basename(process.cwd()));
  const client = new Client(await loadCredentials());
  const path = `/v1/projects/${encodeURIComponent(project)}/protection`;
  const describe = (now: string) =>
    now === "all"
      ? "every address asks for the password"
      : now === "previews"
        ? "preview addresses ask for the password; production does not"
        : "no password is asked for";
  if (mode === undefined) {
    const { protection } = await client.request<{ protection: { mode: string } }>("GET", path);
    return log(`Project "${project}": ${describe(protection.mode)}.`);
  }
  if (mode !== "off" && mode !== "previews" && mode !== "all") {
    throw new CliError("Use `virga protect previews`, `virga protect all` or `virga protect off`.");
  }
  let password: string | undefined;
  if (mode !== "off") {
    if (process.stdin.isTTY) {
      const prompt = createInterface({ input: process.stdin, output: process.stderr });
      password = await prompt.question("Password (leave empty to keep the current one): ");
      prompt.close();
    } else {
      password = await readStandardInput();
    }
    if (password === "") password = undefined;
  }
  await client.request("PUT", path, { mode, ...(password === undefined ? {} : { password }) });
  log(`Project "${project}": ${describe(mode)}. It can take a minute to reach every address.`);
}

async function env(
  args: string[],
  opts: { project: string | undefined; environment: string | undefined; yes: boolean },
): Promise<void> {
  const [action = "ls", first, second] = args;
  const project = opts.project ?? (await resolveProject(".")).name ?? slugifyProjectName(basename(process.cwd()));
  const base = `/v1/projects/${encodeURIComponent(project)}/env`;
  // In GitHub Actions a connected repository needs no stored token.
  const client = new Client((await actionsCredentials(project)) ?? (await loadCredentials()));
  type Row = { key: string; target: string; value?: string };

  if (action === "ls" || action === "list") {
    const target = envTarget(first ?? opts.environment, "The environment");
    const { env: rows } = await client.request<{ env: Row[] }>("GET", base + (target ? `?target=${target}` : ""));
    if (rows.length === 0)
      return log(`Project "${project}" has no environment variables${target ? ` for ${target}` : ""}.`);
    const byKey = new Map<string, string[]>();
    for (const row of rows) byKey.set(row.key, [...(byKey.get(row.key) ?? []), row.target]);
    const width = Math.max(...[...byKey.keys()].map((key) => key.length));
    for (const [key, targets] of byKey) process.stdout.write(`${key.padEnd(width)}  ${targets.join(", ")}\n`);
    return;
  }

  if (action === "pull") {
    const file = first ?? ".env.local";
    const target = envTarget(opts.environment, "--environment") ?? "development";
    const existing = await readFile(file, "utf8").catch(() => null);
    if (existing !== null && !existing.startsWith(DOTENV_HEADER) && !opts.yes) {
      throw new CliError(`${file} exists and was not written by this command. Pass --yes to replace it.`);
    }
    const { env: rows } = await client.request<{ env: Row[] }>("GET", `${base}?values=true&target=${target}`);
    const { text, skipped } = formatDotenv(rows.map((row) => ({ key: row.key, value: row.value ?? "" })));
    await writeFile(file, text, { mode: 0o600 });
    if (process.env.GITHUB_ACTIONS === "true") {
      // Keep the values out of the workflow's log if a later step prints them.
      for (const row of rows) {
        for (const line of (row.value ?? "").split(/\r?\n/)) {
          if (line.length >= 8) process.stdout.write(`::add-mask::${line}\n`);
        }
      }
    }
    for (const key of skipped) log(`Note: ${key} was left out: its value cannot be written to a .env file unchanged.`);
    log(
      `Wrote ${rows.length - skipped.length} ${target} variable${rows.length - skipped.length === 1 ? "" : "s"} to ${file}.`,
    );
    return;
  }

  if (!first) throw new CliError(`Give the variable's name: virga env ${action} NAME`);
  const keyError = validateEnvKey(first);
  if (keyError) throw new CliError(keyError);
  const target = envTarget(second ?? opts.environment, "The environment");

  if (action === "add" || action === "set") {
    let value: string;
    if (process.stdin.isTTY) {
      const prompt = createInterface({ input: process.stdin, output: process.stderr });
      value = await prompt.question(`Value of ${first}: `);
      prompt.close();
    } else {
      value = await readStandardInput();
    }
    const { targets } = await client.request<{ targets: string[] }>("PUT", base, {
      key: first,
      value,
      ...(target ? { targets: [target] } : {}),
    });
    log(`Set ${first} for ${targets.join(", ")} in project "${project}".`);
    return;
  }
  if (action === "rm" || action === "remove") {
    await confirmRemoval(
      `Remove ${first}${target ? ` (${target})` : " from every environment"} in project "${project}"?`,
      opts.yes,
    );
    await client.request("DELETE", `${base}/${encodeURIComponent(first)}${target ? `?target=${target}` : ""}`);
    log(`Removed ${first}${target ? ` (${target})` : ""} from project "${project}".`);
    return;
  }
  throw new CliError("Use `virga env ls`, `virga env add NAME`, `virga env rm NAME` or `virga env pull`.");
}

async function domains(args: string[], projectArg: string | undefined): Promise<void> {
  const [action = "ls", hostname, projectPositional] = args;
  const project =
    projectArg ?? projectPositional ?? (await resolveProject(".")).name ?? slugifyProjectName(basename(process.cwd()));
  const base = `/v1/projects/${encodeURIComponent(project)}/domains`;
  const client = new Client(await loadCredentials());

  if (action === "ls" || action === "list") {
    const { domains: rows } = await client.request<{ domains: { hostname: string }[] }>("GET", base);
    if (rows.length === 0) return log(`Project "${project}" has no custom domains.`);
    for (const row of rows) process.stdout.write(`${row.hostname}\n`);
    return;
  }
  if (!hostname) throw new CliError(`Give the domain: virga domains ${action} www.example.com`);
  if (action === "add") {
    const { domain } = await client.request<{ domain: { hostname: string } }>("POST", base, { hostname });
    log(`Added ${domain.hostname} to project "${project}".`);
    log("It serves the project's production deployment once the domain is routed to your Virga Worker.");
    process.stdout.write(`https://${domain.hostname}\n`);
    return;
  }
  if (action === "rm" || action === "remove") {
    await client.request("DELETE", `${base}/${encodeURIComponent(hostname.toLowerCase())}`);
    log(`Removed ${hostname} from project "${project}".`);
    return;
  }
  throw new CliError("Use `virga domains ls`, `virga domains add <domain>` or `virga domains rm <domain>`.");
}

/** Promote the production deployment that was live before the current one. */
async function rollback(arg: string | undefined, projectArg: string | undefined): Promise<void> {
  if (arg) return promote(arg);
  const project = projectArg ?? (await resolveProject(".")).name ?? slugifyProjectName(basename(process.cwd()));
  const client = new Client(await loadCredentials());
  const { deployments } = await client.request<{ deployments: DeploymentInfo[] }>(
    "GET",
    `/v1/projects/${encodeURIComponent(project)}`,
  );
  const current = deployments.findIndex((d) => d.current);
  if (current === -1) throw new CliError(`Project "${project}" has no production deployment to roll back from.`);
  // Deployments are listed newest first, so the previous one comes after the current one.
  const previous = deployments.slice(current + 1).find((d) => d.status === "ready" && d.target === "production");
  if (!previous) {
    throw new CliError("There is no earlier production deployment. Pick one from `virga ls` and use `virga promote`.");
  }
  return promote(previous.id);
}

async function build(): Promise<void> {
  const config = await resolveProject(".");
  if (!config.buildCommand) {
    throw new CliError(
      'Nothing to build: there is no "build" script in package.json and no buildCommand in virga.json.',
    );
  }
  log(`Running: ${config.buildCommand}`);
  // The command comes from the project's own files, like an npm script.
  const child = spawn(config.buildCommand, { shell: true, stdio: "inherit", env: { ...process.env, VIRGA: "1" } });
  const code = await new Promise<number | null>((done, fail) => {
    child.on("error", fail);
    child.on("close", done);
  });
  if (code !== 0) throw new CliError(`The build failed (${config.buildCommand} exited with ${code ?? "a signal"}).`);
  const built = await resolveProject(".");
  if (built.outputDirectory) log(`Built. \`virga deploy\` will upload ${built.outputDirectory}.`);
}

/**
 * Refuse to upload what looks like a project's source instead of its built
 * site. Naming the directory on the command line always overrides this.
 */
async function checkBuilt(config: Awaited<ReturnType<typeof resolveProject>>): Promise<void> {
  const how = config.buildCommand ? `Build it first with \`virga build\` (${config.buildCommand})` : "Build it first";
  if (config.framework && config.missingOutput) {
    const where = config.missingOutput.map((dir) => `\`${dir}\``).join(" or ");
    throw new CliError(
      `This is a ${config.framework.name} project, but its build output (${where}) is not there. ${how}, or name the directory to deploy: virga deploy <dir>.${config.framework.hint ? `\n${config.framework.hint}` : ""}`,
    );
  }
  if (!config.outputDirectory && config.hasPackageJson) {
    const index = await stat("index.html").catch(() => null);
    if (!index) {
      throw new CliError(
        `This directory has a package.json and no index.html, so it looks like source code, not a built site. ${how}, then name the directory to deploy: virga deploy <dir> (or set "outputDirectory" in virga.json).`,
      );
    }
  }
}

async function dev(dirArg: string | undefined, portArg: string | undefined): Promise<void> {
  const port = portArg === undefined ? 3000 : Number(portArg);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new CliError("--port must be a number from 1 to 65535.");
  const config = await resolveProject(".");
  for (const warning of config.warnings) log(`Note: ${warning}`);
  if (!dirArg) await checkBuilt(config);
  const directory = resolve(dirArg ?? config.outputDirectory ?? ".");

  const server = await startDevServer({
    directory,
    port,
    // Read again as the server runs, so an edit to the rules shows on the next request.
    routing: async () => (await resolveProject(".")).routing,
    warn: (message) => log(`Note: ${message}`),
    onRequest: (method, path, status) => log(`${status} ${method} ${path}`),
  }).catch((e: NodeJS.ErrnoException) => {
    if (e.code === "EADDRINUSE") throw new CliError(`Port ${port} is in use. Choose another with --port.`);
    throw e;
  });
  log(`Serving ${directory}`);
  log(`  http://localhost:${port}`);
  log("This serves what is built; it does not rebuild. Press Ctrl+C to stop.");
  await new Promise<void>((done) => {
    process.once("SIGINT", () => server.close(() => done()));
    process.once("SIGTERM", () => server.close(() => done()));
  });
}

async function deploy(dirArg: string | undefined, projectArg: string | undefined, prod: boolean): Promise<void> {
  const config = await resolveProject(".");
  for (const warning of config.warnings) log(`Note: ${warning}`);
  if (!dirArg) {
    await checkBuilt(config);
    if (config.source === "framework" && config.framework) {
      log(`Detected ${config.framework.name}: deploying ${config.outputDirectory}`);
    }
  }
  const root = resolve(dirArg ?? config.outputDirectory ?? ".");
  const project = projectArg ?? config.name ?? slugifyProjectName(basename(process.cwd()));
  const nameError = validateProjectName(project);
  if (nameError) throw new CliError(`${nameError} Set one with --project or "name" in virga.json.`);

  // In GitHub Actions a connected repository needs no stored token.
  const client = new Client((await actionsCredentials(project)) ?? (await loadCredentials()));
  const files = await collectFiles(root);
  const totalSize = files.reduce((sum, f) => sum + f.size, 0);
  if (!files.some((f) => f.path === "/index.html")) {
    log("Note: there is no index.html at the top of this directory, so the site's front page will not be found.");
  }
  log(`Deploying ${files.length} files (${formatBytes(totalSize)}) from ${root} to project "${project}"`);

  const created = await client.request<{ deployment: DeploymentInfo; missing: string[] }>("POST", "/v1/deployments", {
    project,
    target: prod ? "production" : "preview",
    files: files.map(({ path, sha256, size }) => ({ path, sha256, size })),
    git: gitMetaFromEnv(process.env),
    routing: config.routing,
  });

  const byHash = new Map(files.map((f) => [f.sha256, f]));
  const uploadAll = async (hashes: string[]) => {
    const queue = hashes.map((sha256) => byHash.get(sha256)).filter((f) => f !== undefined);
    await Promise.all(
      Array.from({ length: Math.min(6, queue.length) }, async () => {
        for (let file = queue.pop(); file; file = queue.pop()) {
          await client.uploadBlob(file.sha256, await readFile(file.absolutePath));
        }
      }),
    );
  };
  const count = created.missing.length;
  log(count === 0 ? "All files already uploaded." : `Uploading ${count} new file${count === 1 ? "" : "s"}`);
  await uploadAll(created.missing);

  const finalize = () =>
    client.request<{ deployment: DeploymentInfo }>("POST", `/v1/deployments/${created.deployment.id}/finalize`);
  let result: { deployment: DeploymentInfo } | undefined;
  for (let round = 0; !result; round++) {
    try {
      result = await finalize();
    } catch (e) {
      // The server may have cleaned up a file it first reported as present. It
      // says which; upload those and finish.
      if (!(e instanceof ApiError) || e.missing.length === 0 || round >= 3) throw e;
      await uploadAll(e.missing);
    }
  }
  const { deployment } = result;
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
  } else if (e instanceof TypeError && String((e as { code?: string }).code).startsWith("ERR_PARSE_ARGS")) {
    // A mistyped option: say which, without a stack trace.
    log(`Error: ${e.message.split(". ")[0]}. Run "virga --help" for the options.`);
  } else {
    console.error(e);
  }
  process.exitCode = 1;
});
