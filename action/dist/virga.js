#!/usr/bin/env node

// src/index.ts
import { spawn } from "node:child_process";
import { readFile as readFile4, stat as stat3, writeFile as writeFile2 } from "node:fs/promises";
import { basename, resolve as resolve3 } from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";

// ../config/src/env.ts
var ENV_TARGETS = ["production", "preview", "development"];
var MAX_ENV_KEY_LENGTH = 256;
var MAX_ENV_VALUE_BYTES = 64 * 1024;
var ENV_KEY = /^[A-Za-z_][A-Za-z0-9_]*$/;
function isEnvTarget(value) {
  return typeof value === "string" && ENV_TARGETS.includes(value);
}
function validateEnvKey(key) {
  if (typeof key !== "string" || key.length === 0) return "A variable needs a name.";
  if (key.length > MAX_ENV_KEY_LENGTH) return `A variable name may be at most ${MAX_ENV_KEY_LENGTH} characters.`;
  if (!ENV_KEY.test(key))
    return "A variable name may hold letters, digits and underscores, and may not start with a digit.";
  return null;
}

// ../config/src/frameworks.ts
var FRAMEWORKS = [
  {
    slug: "nextjs",
    name: "Next.js",
    packages: ["next"],
    output: ["out"],
    hint: 'Virga deploys static sites for now: set `output: "export"` in next.config, which makes `next build` write the `out` directory.'
  },
  { slug: "astro", name: "Astro", packages: ["astro"], output: ["dist"] },
  {
    slug: "sveltekit-1",
    name: "SvelteKit",
    packages: ["@sveltejs/kit"],
    output: ["build"],
    hint: "Virga deploys static sites for now: use @sveltejs/adapter-static, which writes the `build` directory."
  },
  {
    slug: "nuxtjs",
    name: "Nuxt",
    packages: ["nuxt", "nuxt3"],
    output: [".output/public", "dist"],
    hint: "Virga deploys static sites for now: build with `nuxt generate`."
  },
  { slug: "gatsby", name: "Gatsby", packages: ["gatsby"], output: ["public"] },
  { slug: "docusaurus-2", name: "Docusaurus", packages: ["@docusaurus/core"], output: ["build"] },
  {
    slug: "vitepress",
    name: "VitePress",
    packages: ["vitepress"],
    output: [".vitepress/dist", "docs/.vitepress/dist"]
  },
  {
    slug: "vuepress",
    name: "VuePress",
    packages: ["vuepress"],
    output: [".vuepress/dist", "docs/.vuepress/dist"]
  },
  { slug: "eleventy", name: "Eleventy", packages: ["@11ty/eleventy"], output: ["_site"] },
  {
    slug: "remix",
    name: "Remix",
    packages: ["@remix-run/dev"],
    output: ["build/client"],
    hint: "Virga deploys static sites for now: use Remix's SPA mode."
  },
  {
    slug: "react-router",
    name: "React Router",
    packages: ["@react-router/dev"],
    output: ["build/client"],
    hint: "Virga deploys static sites for now: set `ssr: false` in react-router.config."
  },
  {
    slug: "solidstart-1",
    name: "SolidStart",
    packages: ["@solidjs/start"],
    output: [".output/public"],
    hint: "Virga deploys static sites for now: use the static preset."
  },
  { slug: "create-react-app", name: "Create React App", packages: ["react-scripts"], output: ["build"] },
  { slug: "storybook", name: "Storybook", packages: [], output: ["storybook-static"] },
  { slug: "parcel", name: "Parcel", packages: ["parcel"], output: ["dist"] },
  { slug: "vite", name: "Vite", packages: ["vite"], output: ["dist"] },
  // Hexo also has a _config.yml, so it must come before Jekyll.
  { slug: "hexo", name: "Hexo", packages: ["hexo"], output: ["public"] },
  { slug: "hugo", name: "Hugo", files: ["hugo.toml", "hugo.yaml", "hugo.yml", "hugo.json"], output: ["public"] },
  { slug: "jekyll", name: "Jekyll", files: ["_config.yml", "_config.yaml"], output: ["_site"] },
  { slug: "mkdocs", name: "MkDocs", files: ["mkdocs.yml", "mkdocs.yaml"], output: ["site"] },
  { slug: "zola", name: "Zola", files: ["zola.toml"], output: ["public"] }
];
function frameworkBySlug(slug) {
  return FRAMEWORKS.find((preset) => preset.slug === slug);
}
function detectFramework(project) {
  const packages = new Set(project.packages);
  const files = new Set(project.files);
  return FRAMEWORKS.find(
    (preset) => preset.packages?.some((name) => packages.has(name)) || preset.files?.some((name) => files.has(name))
  );
}
function defaultBuildCommand(files) {
  const present = new Set(files);
  if (present.has("pnpm-lock.yaml")) return "pnpm run build";
  if (present.has("yarn.lock")) return "yarn run build";
  if (present.has("bun.lock") || present.has("bun.lockb")) return "bun run build";
  return "npm run build";
}

// ../config/src/routing.ts
var ROUTING_KEYS = ["redirects", "rewrites", "headers", "cleanUrls", "trailingSlash"];
var MAX_ROUTING_RULES = 1024;
var MAX_SOURCE_LENGTH = 4096;
var MAX_CONDITIONS_PER_RULE = 16;
var MAX_DESTINATION_LENGTH = 4096;
var REDIRECT_STATUSES = /* @__PURE__ */ new Set([301, 302, 303, 307, 308]);
var FORBIDDEN_HEADERS = /* @__PURE__ */ new Set(["content-length", "content-encoding", "transfer-encoding", "connection", "etag"]);
var HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,128}$/;
function hasUnsafeCharacter(text2, allowSpaces) {
  for (let i = 0; i < text2.length; i++) {
    const code = text2.charCodeAt(i);
    if (code === 127 || code < 32 ? !(allowSpaces && code === 9) : code === 32 && !allowSpaces) return true;
  }
  return false;
}
var escapeLiteral = (text2) => text2.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
function readGroup(source, start) {
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (ch === "\\") {
      i++;
    } else if (ch === "(") {
      if (depth > 0 && source[i + 1] !== "?") return { error: "uses a nested capturing group; write it as (?:...)" };
      depth++;
    } else if (ch === ")") {
      depth--;
      if (depth === 0) {
        const pattern = source.slice(start + 1, i);
        if (pattern.length === 0) return { error: "has an empty group" };
        if (pattern.startsWith("?")) return { error: "has a group that starts with ?" };
        return { pattern, end: i + 1 };
      }
    }
  }
  return { error: "has an unclosed (" };
}
function compileSource(source) {
  if (typeof source !== "string" || !source.startsWith("/")) return { error: "must be a string that starts with /" };
  if (source.length > MAX_SOURCE_LENGTH) return { error: `is longer than ${MAX_SOURCE_LENGTH} characters` };
  const keys = [];
  let unnamed = 0;
  let re = "";
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    let name = null;
    let pattern = null;
    if (ch === ":") {
      const match = /^[A-Za-z0-9_]+/.exec(source.slice(i + 1));
      if (!match) return { error: "has a : that is not followed by a name" };
      name = match[0];
      i += 1 + name.length;
    }
    if (source[i] === "(" && (name !== null || ch === "(")) {
      const group = readGroup(source, i);
      if ("error" in group) return group;
      pattern = group.pattern;
      i = group.end;
    }
    if (name === null && pattern === null) {
      if (ch === "\\" && i + 1 < source.length) {
        re += escapeLiteral(source[i + 1]);
        i += 2;
      } else {
        re += escapeLiteral(ch);
        i++;
      }
      continue;
    }
    const key = name ?? String(unnamed++);
    if (keys.includes(key)) return { error: `uses the name "${key}" twice` };
    keys.push(key);
    const segment = pattern ?? "[^/]+?";
    const modifier = "*+?".includes(source[i] ?? " ") ? source[i++] : "";
    const hasPrefix = re.endsWith("\\/") && (name !== null || modifier !== "");
    if (hasPrefix) re = re.slice(0, -2);
    const prefix = hasPrefix ? "\\/" : "";
    const repeated = `(?:${segment})(?:\\/(?:${segment}))*`;
    if (modifier === "*") re += `(?:${prefix}(${repeated}))?`;
    else if (modifier === "+") re += `${prefix}(${repeated})`;
    else if (modifier === "?") re += `(?:${prefix}(${segment}))?`;
    else re += `${prefix}(${segment})`;
  }
  const full = `^${re}(?:\\/)?$`;
  try {
    new RegExp(full, "i");
  } catch (e) {
    return { error: `is not a valid pattern: ${e.message}` };
  }
  return { re: full, keys };
}
function matchSource(rule, pathname) {
  const match = new RegExp(rule.re, "i").exec(pathname);
  if (!match) return null;
  const params = {};
  rule.keys.forEach((key, index) => {
    params[key] = match[index + 1] ?? "";
  });
  return params;
}
function conditionValue(condition, request) {
  if (condition.t === "host") return request.host;
  const key = condition.k ?? "";
  if (condition.t === "header") return request.header(key);
  if (condition.t === "cookie") return request.cookie(key);
  return request.query(key);
}
function matchCondition(condition, request) {
  const value = conditionValue(condition, request);
  if (value === null) return null;
  if (condition.v === void 0) return {};
  const match = new RegExp(`^(?:${condition.v})$`).exec(value);
  if (!match) return null;
  const groups = {};
  for (const [name, captured] of Object.entries(match.groups ?? {})) groups[name] = captured ?? "";
  return groups;
}
function matchRule(rule, request) {
  const params = matchSource(rule, request.path);
  if (!params) return null;
  for (const condition of rule.missing ?? []) {
    if (matchCondition(condition, request)) return null;
  }
  for (const condition of rule.has ?? []) {
    const groups = matchCondition(condition, request);
    if (!groups) return null;
    Object.assign(params, groups);
  }
  return params;
}
function fillDestination(to, params) {
  const filled = to.replace(/:([A-Za-z0-9_]+)[*+?]?/g, (whole, name) => name in params ? params[name] : whole).replace(/\$(\d+)/g, (whole, index) => {
    const key = String(Number(index) - 1);
    return key in params ? params[key] : whole;
  });
  return /^[/\\]/.test(filled) ? filled.replace(/^[/\\]+/, "/") : filled;
}
function parseConditions(input, where) {
  if (input === void 0) return { conditions: void 0 };
  if (!Array.isArray(input)) return { error: `${where} must be a list.` };
  if (input.length > MAX_CONDITIONS_PER_RULE) {
    return { error: `${where} may hold at most ${MAX_CONDITIONS_PER_RULE} conditions.` };
  }
  const conditions = [];
  for (const item of input) {
    if (!isRecord(item)) return { error: `${where}: each condition must be an object.` };
    const { type, key, value } = item;
    if (type !== "host" && type !== "header" && type !== "cookie" && type !== "query") {
      return { error: `${where}: type must be "host", "header", "cookie" or "query".` };
    }
    const condition = { t: type };
    if (type === "host") {
      if (typeof value !== "string") return { error: `${where}: a host condition needs a value.` };
    } else {
      if (typeof key !== "string" || key.length === 0 || key.length > 256 || hasUnsafeCharacter(key, false)) {
        return { error: `${where}: a ${type} condition needs a key.` };
      }
      condition.k = type === "header" ? key.toLowerCase() : key;
    }
    if (value !== void 0) {
      if (typeof value !== "string" || value.length > MAX_SOURCE_LENGTH) {
        return { error: `${where}: value must be a string of at most ${MAX_SOURCE_LENGTH} characters.` };
      }
      try {
        new RegExp(`^(?:${value})$`);
      } catch (e) {
        return { error: `${where}: value is not a valid pattern: ${e.message}` };
      }
      condition.v = value;
    }
    conditions.push(condition);
  }
  return { conditions: conditions.length > 0 ? conditions : void 0 };
}
var isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var isExternal = (destination) => /^https?:\/\//i.test(destination);
var isExternalDestination = isExternal;
var EXTERNAL_ORIGIN = /^https?:\/\/[^/?#]*/i;
var PLAIN_HOST = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;
function splitExternalDestination(to) {
  const origin = EXTERNAL_ORIGIN.exec(to)?.[0] ?? "";
  return { origin, rest: to.slice(origin.length) };
}
function checkExternalOrigin(to) {
  const { origin } = splitExternalDestination(to);
  const authority = origin.replace(/^https?:\/\//i, "");
  const [host = "", port, ...more] = authority.split(":");
  if (authority.includes("@") || more.length > 0 || port !== void 0 && !/^\d{1,5}$/.test(port)) {
    return "has a destination whose site is not a plain domain name, optionally with a port";
  }
  const name = host.toLowerCase();
  if (!PLAIN_HOST.test(name)) {
    return "has a destination whose site is not a plain domain name; a captured value cannot choose the site";
  }
  if (name === "localhost" || /\.(?:localhost|local|internal|lan|home\.arpa)$/.test(name)) {
    return "has a destination on a private network name";
  }
  return null;
}
function checkDestination(value, allowExternal) {
  if (typeof value !== "string" || value.length === 0) return "needs a destination";
  if (value.length > MAX_DESTINATION_LENGTH)
    return `has a destination longer than ${MAX_DESTINATION_LENGTH} characters`;
  if (hasUnsafeCharacter(value, false)) return "has a destination with a space or control character";
  if (value.startsWith("/") && !value.startsWith("//")) return null;
  if (allowExternal && isExternal(value)) return null;
  return allowExternal ? "has a destination that is neither a path nor an http(s) address" : "has a destination that is not a path";
}
function parseRouting(input) {
  if (input === void 0 || input === null) return { routing: null, warnings: [] };
  if (!isRecord(input)) return { error: "routing must be an object." };
  const warnings = [];
  const routing = { redirects: [], rewrites: [], headers: [] };
  for (const key of ["cleanUrls", "trailingSlash"]) {
    const value = input[key];
    if (value === void 0) continue;
    if (typeof value !== "boolean") return { error: `${key} must be true or false.` };
    routing[key] = value;
  }
  const list = (key) => {
    const value = input[key];
    if (value === void 0) return [];
    if (!Array.isArray(value)) return { error: `${key} must be a list.` };
    return value;
  };
  for (const kind of ["redirects", "rewrites", "headers"]) {
    const rules = list(kind);
    if (!Array.isArray(rules)) return rules;
    for (const [index, rule] of rules.entries()) {
      const where = `${kind}[${index}]`;
      if (!isRecord(rule)) return { error: `${where} must be an object.` };
      const source = compileSource(rule.source);
      if ("error" in source) return { error: `${where}: source ${source.error}.` };
      const has = parseConditions(rule.has, `${where}.has`);
      if ("error" in has) return has;
      const missing = parseConditions(rule.missing, `${where}.missing`);
      if ("error" in missing) return missing;
      const compiled = { ...source };
      if (has.conditions) compiled.has = has.conditions;
      if (missing.conditions) compiled.missing = missing.conditions;
      if (kind === "headers") {
        if (!Array.isArray(rule.headers) || rule.headers.length === 0)
          return { error: `${where} needs a headers list.` };
        const headers = [];
        for (const header of rule.headers) {
          if (!isRecord(header) || typeof header.key !== "string" || typeof header.value !== "string") {
            return { error: `${where}: each header needs a key and a value.` };
          }
          if (!HEADER_NAME.test(header.key)) return { error: `${where}: "${header.key}" is not a valid header name.` };
          if (FORBIDDEN_HEADERS.has(header.key.toLowerCase())) {
            return { error: `${where}: the ${header.key} header cannot be set.` };
          }
          if (header.value.length > 4096 || hasUnsafeCharacter(header.value, true)) {
            return { error: `${where}: the value of ${header.key} is too long or has a control character.` };
          }
          headers.push([header.key, header.value]);
        }
        routing.headers.push({ ...compiled, headers });
        continue;
      }
      const problem = checkDestination(rule.destination, true);
      if (problem) return { error: `${where} ${problem}.` };
      const to = rule.destination;
      if (kind === "rewrites") {
        if (isExternal(to)) {
          const problem2 = checkExternalOrigin(to);
          if (problem2) return { error: `${where} ${problem2}.` };
        }
        routing.rewrites.push({ ...compiled, to });
        continue;
      }
      let status = rule.permanent === false ? 307 : 308;
      if (rule.permanent !== void 0 && typeof rule.permanent !== "boolean") {
        return { error: `${where}: permanent must be true or false.` };
      }
      if (rule.statusCode !== void 0) {
        if (typeof rule.statusCode !== "number" || !REDIRECT_STATUSES.has(rule.statusCode)) {
          return { error: `${where}: statusCode must be 301, 302, 303, 307 or 308.` };
        }
        status = rule.statusCode;
      }
      routing.redirects.push({ ...compiled, to, status });
    }
  }
  const total = routing.redirects.length + routing.rewrites.length + routing.headers.length;
  if (total > MAX_ROUTING_RULES)
    return { error: `At most ${MAX_ROUTING_RULES} routing rules are allowed; found ${total}.` };
  const empty = total === 0 && routing.cleanUrls === void 0 && routing.trailingSlash === void 0;
  return { routing: empty ? null : routing, warnings };
}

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
function readBuildSettings(raw, file) {
  const out = {};
  if (raw.buildCommand !== void 0 && raw.buildCommand !== null) {
    if (typeof raw.buildCommand !== "string" || raw.buildCommand.trim().length === 0) {
      return { error: `${file}: buildCommand must be a non-empty string.` };
    }
    out.buildCommand = raw.buildCommand;
  }
  if (raw.framework !== void 0) {
    if (raw.framework !== null && typeof raw.framework !== "string") {
      return { error: `${file}: framework must be a string or null.` };
    }
    out.framework = raw.framework;
  }
  return out;
}
function parseProjectConfig(text2) {
  let raw;
  try {
    raw = JSON.parse(text2);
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
  const build2 = readBuildSettings(raw, "virga.json");
  if ("error" in build2) return build2;
  return { config: { ...config, ...build2 } };
}
var VERCEL_KEYS_NOT_APPLIED = [
  "routes",
  "functions",
  "crons",
  "regions",
  "images",
  "installCommand",
  "devCommand",
  "ignoreCommand",
  "git",
  "github"
];
function parseVercelConfig(text2) {
  let raw;
  try {
    raw = JSON.parse(text2);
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
  const build2 = readBuildSettings(record, "vercel.json");
  if ("error" in build2) return build2;
  return { config: { ...config, ...build2 } };
}

// package.json
var package_default = {
  name: "virga",
  version: "0.1.0",
  description: "Command line for Virga, the open-source deployment platform on Cloudflare.",
  license: "AGPL-3.0-only",
  type: "module",
  bin: {
    virga: "./dist/virga.js"
  },
  files: [
    "dist",
    "README.md"
  ],
  engines: {
    node: ">=22"
  },
  scripts: {
    build: "esbuild src/index.ts --bundle --platform=node --target=node22 --format=esm --banner:js='#!/usr/bin/env node' --outfile=dist/virga.js",
    typecheck: "tsc -p tsconfig.json",
    test: "vitest run"
  },
  devDependencies: {
    "@types/node": "^26.6.12",
    "@virga/config": "workspace:*",
    "@virga/db": "workspace:*",
    "@virga/router": "workspace:*",
    dotenv: "16.3.1",
    esbuild: "^0.28.2",
    typescript: "^7.1.2",
    vitest: "^5.1.2"
  },
  repository: {
    type: "git",
    url: "git+https://github.com/VirgaRun/virga.git",
    directory: "packages/cli"
  },
  bugs: "https://github.com/VirgaRun/virga/issues",
  homepage: "https://virga.run",
  keywords: [
    "virga",
    "deploy",
    "cloudflare",
    "workers",
    "hosting",
    "cli"
  ],
  publishConfig: {
    access: "public",
    provenance: true
  }
};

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
async function actionsCredentials(project) {
  const requestUrl = process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
  const requestToken = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (process.env.VIRGA_TOKEN || !process.env.VIRGA_API_URL || !requestUrl || !requestToken) return null;
  const apiUrl = normalizeApiUrl(process.env.VIRGA_API_URL);
  const ask = new URL(requestUrl);
  ask.searchParams.set("audience", new URL(apiUrl).origin);
  const identity = await fetch(ask, { headers: { authorization: `Bearer ${requestToken}` } }).catch(() => null);
  const idToken = identity?.ok ? (await identity.json().catch(() => null))?.value : null;
  if (!idToken) throw new CliError("GitHub did not issue an identity token. Does the job have `id-token: write`?");
  const res = await fetch(`${apiUrl}/v1/auth/github-actions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token: idToken, project })
  }).catch(() => null);
  if (!res) throw new CliError(`Could not reach ${apiUrl}.`);
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.token)
    throw new CliError(body?.error?.message ?? `The server refused the identity token (${res.status}).`);
  return { apiUrl, token: body.token };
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
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        await this.send("PUT", `/v1/blobs/${sha256}`, bytes, "application/octet-stream");
        return;
      } catch (e) {
        lastError = e;
        if (!(e instanceof ApiError) || !e.retryable) throw e;
        await new Promise((r) => setTimeout(r, 1e3 * 2 ** attempt));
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
    const text2 = await res.text();
    let json;
    try {
      json = JSON.parse(text2);
    } catch {
      json = null;
    }
    if (!res.ok) {
      const message = json?.error?.message ?? `HTTP ${res.status} from the server.`;
      const missing = json?.error?.missing;
      throw new ApiError(
        message,
        res.status >= 500,
        Array.isArray(missing) ? missing.filter((m) => typeof m === "string") : []
      );
    }
    return json;
  }
};
var ApiError = class extends CliError {
  constructor(message, retryable, missing = []) {
    super(message);
    this.retryable = retryable;
    this.missing = missing;
  }
  retryable;
  missing;
};

// src/dev.ts
import { createReadStream } from "node:fs";
import { createServer } from "node:http";
import { Readable } from "node:stream";

// ../db/src/store.ts
function blobKey(teamId, sha256) {
  return `blobs/${teamId}/${sha256}`;
}
function packDeployment(deployment) {
  return JSON.stringify(deployment.routing ? { v: 2, ...deployment } : deployment.files);
}
function unpackDeployment(raw) {
  const value = raw;
  if (value.v === 2 && value.files) return { files: value.files, routing: value.routing ?? null };
  return { files: raw, routing: null };
}
var hostKey = (hostname) => `host:${hostname}`;
var manifestKey = (deploymentId) => `manifest:${deploymentId}`;

// ../db/src/protection.ts
var PROTECTION_COOKIE = "__virga_pw";
var PROTECTION_PATH = "/_virga/password";
var PROTECTION_COOKIE_DAYS = 7;
var MAX_PASSWORD_LENGTH = 200;
var encoder = new TextEncoder();
var toBase64 = (bytes) => btoa(String.fromCharCode(...bytes));
var fromBase64 = (value) => Uint8Array.from(atob(value), (ch) => ch.charCodeAt(0));
async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt.slice().buffer, iterations },
    key,
    256
  );
  return new Uint8Array(bits);
}
function sameBytes(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
async function verifyPassword(password, stored) {
  if (password.length > MAX_PASSWORD_LENGTH) return false;
  try {
    return sameBytes(await derive(password, fromBase64(stored.s), stored.i), fromBase64(stored.h));
  } catch {
    return false;
  }
}
async function accessCookieValue(stored, hostname) {
  const key = await crypto.subtle.importKey("raw", fromBase64(stored.h), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign"
  ]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(hostname)));
  return toBase64(mac).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function hasAccess(cookie, stored, hostname) {
  if (!cookie) return false;
  try {
    return sameBytes(encoder.encode(cookie), encoder.encode(await accessCookieValue(stored, hostname)));
  } catch {
    return false;
  }
}

// ../../apps/router/src/content-type.ts
var TYPES = {
  html: "text/html; charset=utf-8",
  htm: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8",
  json: "application/json; charset=utf-8",
  map: "application/json; charset=utf-8",
  webmanifest: "application/manifest+json; charset=utf-8",
  xml: "application/xml; charset=utf-8",
  txt: "text/plain; charset=utf-8",
  md: "text/markdown; charset=utf-8",
  csv: "text/csv; charset=utf-8",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  ico: "image/x-icon",
  woff: "font/woff",
  woff2: "font/woff2",
  ttf: "font/ttf",
  otf: "font/otf",
  mp4: "video/mp4",
  webm: "video/webm",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  pdf: "application/pdf",
  wasm: "application/wasm",
  zip: "application/zip"
};
function contentTypeFor(path) {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  const ext = dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
  return TYPES[ext] ?? "application/octet-stream";
}

// ../../apps/router/src/index.ts
var PROXY_MARK = "x-virga-proxied";
async function handleDeploymentRequest(request, env2, hostname) {
  const host = await env2.ROUTES.get(hostKey(hostname), { type: "json", cacheTtl: 60 });
  if (!host) return text("Deployment not found", 404);
  if (!host.protect) return serve(request, env2, hostname, host);
  const refused = await passwordGate(request, hostname, host.protect);
  if (refused) return refused;
  const response = await serve(request, env2, hostname, host);
  const headers = new Headers(response.headers);
  const caching = headers.get("cache-control");
  if (caching) headers.set("cache-control", caching.replace(/\bpublic\b/gi, "private"));
  headers.set("x-robots-tag", "noindex");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
async function serve(request, env2, hostname, host) {
  const readOnly = request.method === "GET" || request.method === "HEAD";
  const notAllowed = () => new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
  const stored = await env2.ROUTES.get(manifestKey(host.deploymentId), { type: "json", cacheTtl: 3600 });
  if (!stored) return text("Deployment not found", 404);
  const { files: manifest, routing } = unpackDeployment(stored);
  if (!readOnly && !routing?.rewrites.some((rule) => isExternalDestination(rule.to))) return notAllowed();
  const url = new URL(request.url);
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return text("Bad request", 400);
  }
  const rawPath = url.pathname;
  const redirect = (location, status2 = 308) => {
    const target = location.includes("?") ? location : location + url.search;
    return new Response(null, { status: status2, headers: { location: target } });
  };
  const ruleRequest = {
    path: rawPath,
    host: hostname,
    header: (name) => request.headers.get(name),
    query: (name) => url.searchParams.get(name),
    cookie: (name) => readCookie(request.headers.get("cookie"), name)
  };
  if (routing) {
    for (const rule of routing.redirects) {
      const params = matchRule(rule, ruleRequest);
      if (params) return redirect(fillDestination(rule.to, params), rule.status);
    }
    const canonical = canonicalPath(rawPath, routing);
    if (canonical !== rawPath) return redirect(canonical);
  }
  let match = readOnly ? resolve(manifest, pathname, routing) : null;
  if (match?.redirect) return redirect(rawPath + "/");
  if (!match?.path && routing) {
    for (const rule of routing.rewrites) {
      const params = matchRule(rule, ruleRequest);
      if (!params) continue;
      if (isExternalDestination(rule.to)) {
        const proxied = await proxy(request, rule.to, params, url, hostname, env2);
        return decorate(proxied, routing, ruleRequest, host.production);
      }
      if (!readOnly) return notAllowed();
      const destination = fillDestination(rule.to, params).split(/[?#]/)[0];
      let decoded;
      try {
        decoded = decodeURIComponent(destination);
      } catch {
        return text("Bad request", 400);
      }
      match = resolve(manifest, decoded, routing);
      if (match?.redirect) match = { path: decoded + "/index.html" };
      break;
    }
  }
  if (!readOnly) return notAllowed();
  let status = 200;
  let file = match?.path;
  if (!file) {
    if (!manifest["/404.html"]) return text("Not found", 404);
    file = "/404.html";
    status = 404;
  }
  const [sha256] = manifest[file];
  const etag = `"${sha256}"`;
  const headers = new Headers({
    "content-type": contentTypeFor(file),
    etag,
    // Always revalidate; the ETag is the content hash, so unchanged files
    // cost a 304 and a new deployment is visible immediately.
    "cache-control": "public, max-age=0, must-revalidate",
    "x-content-type-options": "nosniff"
  });
  if (routing) {
    for (const rule of routing.headers) {
      if (!matchRule(rule, ruleRequest)) continue;
      for (const [name, value] of rule.headers) headers.set(name, value);
    }
    headers.set("etag", etag);
  }
  if (!host.production) headers.set("x-robots-tag", "noindex");
  if (status === 200 && request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }
  if (request.method === "HEAD") {
    headers.set("content-length", String(manifest[file][1]));
    return new Response(null, { status, headers });
  }
  const object = await env2.BUCKET.get(blobKey(host.teamId, sha256));
  if (!object) return text("Deployment file is missing from storage", 500);
  return new Response(object.body, { status, headers });
}
async function proxy(request, to, params, url, hostname, env2) {
  if (request.headers.has(PROXY_MARK)) return text("This address is rewritten in a loop", 508);
  const { origin, rest } = splitExternalDestination(to);
  let target;
  try {
    target = new URL(origin + fillDestination(rest, params));
  } catch {
    return text("Bad request", 400);
  }
  if (target.origin !== new URL(origin).origin) return text("Bad gateway", 502);
  const targetHost = target.hostname.toLowerCase();
  if (targetHost === hostname || targetHost === env2.CONTROL_HOST?.trim().toLowerCase()) {
    return text("This address is rewritten to a site it may not be sent to", 502);
  }
  for (const [name, value] of url.searchParams) {
    if (!target.searchParams.has(name)) target.searchParams.append(name, value);
  }
  const headers = new Headers(request.headers);
  headers.delete("host");
  const cookies = (headers.get("cookie") ?? "").split(";").filter((part) => part.split("=")[0]?.trim() !== PROTECTION_COOKIE).join(";").trim();
  if (cookies) headers.set("cookie", cookies);
  else headers.delete("cookie");
  headers.set(PROXY_MARK, "1");
  headers.set("x-forwarded-host", hostname);
  headers.set("x-forwarded-proto", url.protocol.replace(":", ""));
  const hasBody = request.method !== "GET" && request.method !== "HEAD" && request.body !== null;
  try {
    return await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? request.body : void 0,
      // A redirect from the other site is the visitor's to follow, not ours.
      redirect: "manual",
      ...hasBody ? { duplex: "half" } : {}
    });
  } catch {
    return text("The site this address is rewritten to could not be reached", 502);
  }
}
function decorate(response, routing, ruleRequest, production) {
  const headers = new Headers(response.headers);
  for (const rule of routing.headers) {
    if (!matchRule(rule, ruleRequest)) continue;
    for (const [name, value] of rule.headers) headers.set(name, value);
  }
  if (!production) headers.set("x-robots-tag", "noindex");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
function canonicalPath(path, routing) {
  let result = path;
  if (routing.cleanUrls) {
    if (result.endsWith("/index.html")) result = result.slice(0, -"index.html".length);
    else if (result.endsWith(".html")) result = result.slice(0, -".html".length);
  }
  if (result === "/") return result;
  if (routing.trailingSlash === false && result.endsWith("/")) return result.replace(/\/+$/, "") || "/";
  if (routing.trailingSlash === true && !result.endsWith("/") && !/\.[^/]+$/.test(result)) return result + "/";
  return result;
}
function resolve(manifest, pathname, routing = null) {
  if (pathname.endsWith("/")) {
    const index = pathname + "index.html";
    if (manifest[index]) return { path: index };
    const page = pathname.slice(0, -1) + ".html";
    if (routing?.trailingSlash === true && pathname !== "/" && manifest[page]) return { path: page };
    return null;
  }
  if (manifest[pathname]) return { path: pathname };
  if (manifest[pathname + ".html"]) return { path: pathname + ".html" };
  if (manifest[pathname + "/index.html"]) {
    if (routing?.trailingSlash === false) return { path: pathname + "/index.html" };
    return { redirect: true };
  }
  return null;
}
async function passwordGate(request, hostname, protect2) {
  const url = new URL(request.url);
  const submitting = request.method === "POST" && url.pathname === PROTECTION_PATH;
  if (!submitting) {
    if (await hasAccess(readCookie(request.headers.get("cookie"), PROTECTION_COOKIE), protect2, hostname)) return null;
    return passwordPage(hostname, url.pathname + url.search, false);
  }
  let password = "";
  let next = "/";
  try {
    const form = await request.formData();
    password = String(form.get("password") ?? "");
    next = String(form.get("next") ?? "/");
  } catch {
    return passwordPage(hostname, "/", true);
  }
  if (!/^\/(?![/\\])/.test(next) || next.startsWith(PROTECTION_PATH)) next = "/";
  if (!await verifyPassword(password, protect2)) return passwordPage(hostname, next, true);
  const cookie = [
    `${PROTECTION_COOKIE}=${await accessCookieValue(protect2, hostname)}`,
    "Path=/",
    `Max-Age=${PROTECTION_COOKIE_DAYS * 24 * 60 * 60}`,
    "HttpOnly",
    "SameSite=Lax",
    ...url.protocol === "https:" ? ["Secure"] : []
  ].join("; ");
  return new Response(null, {
    status: 303,
    headers: { location: next, "set-cookie": cookie, "cache-control": "no-store" }
  });
}
var escapeHtml = (value) => value.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
function passwordPage(hostname, next, wrong) {
  const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Password required</title>
<style>
  :root { color-scheme: light dark; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; font: 15px/1.5 system-ui, sans-serif; background: Canvas; color: CanvasText; }
  form { width: min(22rem, calc(100vw - 3rem)); }
  h1 { font-size: 1.25rem; margin: 0 0 .25rem; }
  p { margin: 0 0 1.25rem; opacity: .7; overflow-wrap: anywhere; }
  label { display: block; font-weight: 600; margin-bottom: .375rem; }
  input, button { box-sizing: border-box; width: 100%; font: inherit; padding: .625rem .75rem; border-radius: .5rem; }
  input { border: 1px solid color-mix(in srgb, CanvasText 30%, transparent); background: Canvas; color: CanvasText; }
  button { margin-top: .75rem; border: 0; background: CanvasText; color: Canvas; font-weight: 600; cursor: pointer; }
  .error { color: #d92d20; opacity: 1; margin: .5rem 0 0; }
</style>
</head>
<body>
<form method="post" action="${PROTECTION_PATH}">
  <h1>Password required</h1>
  <p>${escapeHtml(hostname)} is protected.</p>
  <label for="password">Password</label>
  <input id="password" name="password" type="password" autocomplete="current-password" required autofocus${wrong ? ' aria-invalid="true" aria-describedby="error"' : ""}>
  ${wrong ? '<p class="error" id="error" role="alert">That password is not right.</p>' : ""}
  <input type="hidden" name="next" value="${escapeHtml(next)}">
  <button type="submit">Continue</button>
</form>
</body>
</html>`;
  return new Response(body, {
    status: 401,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
      "x-frame-options": "DENY",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'"
    }
  });
}
function readCookie(header, name) {
  if (!header) return null;
  for (const part of header.split(";")) {
    const equals = part.indexOf("=");
    if (equals === -1) continue;
    if (part.slice(0, equals).trim() === name) return part.slice(equals + 1).trim();
  }
  return null;
}
function text(body, status) {
  return new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
}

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

// src/dev.ts
var HOSTNAME = "localhost";
var TEAM = "local";
var DEPLOYMENT = "local";
var FRESH_MS = 500;
function createDevHandler(source) {
  let loaded;
  const warned = /* @__PURE__ */ new Set();
  const warn = (message) => {
    if (warned.has(message)) return;
    warned.add(message);
    source.warn?.(message);
  };
  async function load() {
    if (loaded && Date.now() - loaded.at < FRESH_MS) return loaded;
    const files = await collectFiles(source.directory);
    const manifest = {};
    const paths = /* @__PURE__ */ new Map();
    for (const file of files) {
      manifest[file.path] = [file.sha256, file.size];
      paths.set(blobKey(TEAM, file.sha256), file.absolutePath);
    }
    let routing = null;
    try {
      const parsed = parseRouting(await source.routing() ?? {});
      if ("error" in parsed) warn(`Routing rules ignored: ${parsed.error}`);
      else {
        routing = parsed.routing;
        for (const warning of parsed.warnings) warn(warning);
      }
    } catch (e) {
      warn(`Routing rules ignored: ${e.message}`);
    }
    loaded = { at: Date.now(), manifest: packDeployment({ files: manifest, routing }), paths };
    return loaded;
  }
  const host = { deploymentId: DEPLOYMENT, teamId: TEAM, production: true };
  return async (request) => {
    const current = await load();
    const env2 = {
      ROUTES: {
        get: async (key) => key === hostKey(HOSTNAME) ? host : key === manifestKey(DEPLOYMENT) ? JSON.parse(current.manifest) : null
      },
      BUCKET: {
        get: async (key) => {
          const path = current.paths.get(key);
          return path ? { body: Readable.toWeb(createReadStream(path)) } : null;
        }
      }
    };
    const response = await handleDeploymentRequest(request, env2, HOSTNAME);
    const headers = new Headers(response.headers);
    headers.set("cache-control", "no-store");
    headers.delete("etag");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  };
}
function toRequest(req, port) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === void 0 || name.startsWith(":")) continue;
    for (const item of Array.isArray(value) ? value : [value]) headers.append(name, item);
  }
  headers.delete("if-none-match");
  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  return new Request(`http://${HOSTNAME}:${port}${req.url ?? "/"}`, {
    method: req.method,
    headers,
    body: hasBody ? Readable.toWeb(req) : void 0,
    ...hasBody ? { duplex: "half" } : {}
  });
}
async function send(response, res) {
  const headers = {};
  response.headers.forEach((value, name) => {
    if (name !== "set-cookie") headers[name] = value;
  });
  const cookies = response.headers.getSetCookie();
  if (cookies.length > 0) headers["set-cookie"] = cookies;
  res.writeHead(response.status, headers);
  if (!response.body) {
    res.end();
    return;
  }
  Readable.fromWeb(response.body).pipe(res);
}
function startDevServer(options) {
  const handle = createDevHandler(options);
  const server = createServer((req, res) => {
    handle(toRequest(req, options.port)).then((response) => {
      options.onRequest?.(req.method ?? "GET", req.url ?? "/", response.status);
      return send(response, res);
    }).catch((e) => {
      if (!res.headersSent) res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
      res.end(`virga dev: ${e.message}
`);
    });
  });
  return new Promise((resolve4, reject) => {
    server.once("error", reject);
    server.listen(options.port, "127.0.0.1", () => resolve4(server));
  });
}

// src/dotenv.ts
var DOTENV_HEADER = "# Created by Virga CLI";
var BARE = /^[A-Za-z0-9_./:@+,-]+$/;
function quoteDotenvValue(value) {
  if (BARE.test(value)) return value;
  if (!value.includes('"') && !/\\[nr]/.test(value)) return `"${value}"`;
  if (!value.includes("'")) return `'${value}'`;
  if (!value.includes("`")) return `\`${value}\``;
  return null;
}
function formatDotenv(vars) {
  const lines = [DOTENV_HEADER];
  const skipped = [];
  for (const { key, value } of vars) {
    const quoted = value.includes("\r") ? null : quoteDotenvValue(value);
    if (quoted === null) skipped.push(key);
    else lines.push(`${key}=${quoted}`);
  }
  return { text: `${lines.join("\n")}
`, skipped };
}

// src/git.ts
function gitMetaFromEnv(env2) {
  if (env2.GITHUB_ACTIONS !== "true") return void 0;
  const repo = env2.GITHUB_REPOSITORY;
  const sha = env2.VIRGA_GIT_SHA || env2.GITHUB_SHA;
  const ref = env2.GITHUB_HEAD_REF || env2.GITHUB_REF_NAME;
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

// src/link.ts
function linkedConfig(existing, name) {
  let config = {};
  if (existing !== null && existing.trim() !== "") {
    let parsed;
    try {
      parsed = JSON.parse(existing);
    } catch (e) {
      throw new CliError(`virga.json is not valid JSON, so it was left alone: ${e.message}`);
    }
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new CliError("virga.json does not hold an object, so it was left alone.");
    }
    config = parsed;
  }
  const previous = typeof config.name === "string" ? config.name : null;
  if (previous === name) return null;
  const { name: _old, ...rest } = config;
  return { text: `${JSON.stringify({ name, ...rest }, null, 2)}
`, previous };
}

// src/project.ts
import { readdir as readdir2, readFile as readFile3, stat as stat2 } from "node:fs/promises";
import { dirname as dirname2, join as join3, resolve as resolve2 } from "node:path";
var VERCEL_BUILD_OUTPUT = join3(".vercel", "output", "static");
function readRouting(text2, file, warnings) {
  const raw = JSON.parse(text2);
  const routing = {};
  for (const key of ROUTING_KEYS) if (raw[key] !== void 0) routing[key] = raw[key];
  if (Object.keys(routing).length === 0) return void 0;
  const parsed = parseRouting(routing);
  if ("error" in parsed) throw new CliError(`${file}: ${parsed.error}`);
  for (const warning of parsed.warnings) warnings.push(`${file}: ${warning}`);
  return routing;
}
async function readIfPresent(path) {
  try {
    return await readFile3(path, "utf8");
  } catch {
    return null;
  }
}
async function resolveProject(root) {
  const { project, framework: named, buildCommand } = await readConfig(root);
  const files = await readdir2(root).catch(() => []);
  const manifest = await readPackageJson(root);
  let framework;
  if (named === null) {
  } else if (named !== void 0) {
    framework = frameworkBySlug(named);
    if (!framework) project.warnings.push(`Unknown framework "${named}"; deploying without a preset.`);
  } else {
    framework = detectFramework({ packages: manifest?.packages ?? [], files });
  }
  if (framework) project.framework = framework;
  if (manifest) project.hasPackageJson = true;
  if (buildCommand) project.buildCommand = buildCommand;
  else if (manifest?.hasBuildScript) project.buildCommand = defaultBuildCommand(await lockFiles(root, files));
  if (!project.outputDirectory && framework) {
    for (const candidate of framework.output) {
      const found = await stat2(join3(root, candidate)).catch(() => null);
      if (found?.isDirectory()) {
        project.outputDirectory = candidate;
        if (project.source === "defaults") project.source = "framework";
        break;
      }
    }
    if (!project.outputDirectory) project.missingOutput = framework.output;
  }
  return project;
}
var LOCK_FILES = ["pnpm-lock.yaml", "yarn.lock", "bun.lock", "bun.lockb", "package-lock.json"];
async function lockFiles(root, rootFiles) {
  let dir = resolve2(root);
  let files = rootFiles;
  for (let depth = 0; depth < 8; depth++) {
    const found = files.filter((name) => LOCK_FILES.includes(name));
    if (found.length > 0) return found;
    const parent = dirname2(dir);
    if (parent === dir) break;
    dir = parent;
    files = await readdir2(dir).catch(() => []);
  }
  return [];
}
async function readPackageJson(root) {
  const text2 = await readIfPresent(join3(root, "package.json"));
  if (text2 === null) return null;
  try {
    const raw = JSON.parse(text2);
    const names = (value) => value && typeof value === "object" ? Object.keys(value) : [];
    return {
      packages: [...names(raw.dependencies), ...names(raw.devDependencies)],
      hasBuildScript: typeof raw.scripts?.build === "string"
    };
  } catch {
    return { packages: [], hasBuildScript: false };
  }
}
async function readConfig(root) {
  const virga = await readIfPresent(join3(root, "virga.json"));
  if (virga !== null) {
    const parsed = parseProjectConfig(virga);
    if ("error" in parsed) throw new CliError(parsed.error);
    const warnings2 = [];
    const routing2 = readRouting(virga, "virga.json", warnings2);
    const { framework: framework2, buildCommand: buildCommand2, ...rest } = parsed.config;
    return { project: { ...rest, source: "virga.json", warnings: warnings2, routing: routing2 }, framework: framework2, buildCommand: buildCommand2 };
  }
  const warnings = [];
  let outputDirectory;
  let source = "defaults";
  let routing;
  let framework;
  let buildCommand;
  const vercel = await readIfPresent(join3(root, "vercel.json"));
  if (vercel !== null) {
    const parsed = parseVercelConfig(vercel);
    if ("error" in parsed) throw new CliError(parsed.error);
    source = "vercel.json";
    outputDirectory = parsed.config.outputDirectory;
    framework = parsed.config.framework;
    buildCommand = parsed.config.buildCommand;
    routing = readRouting(vercel, "vercel.json", warnings);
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
  return { project: { outputDirectory, source, warnings, routing }, framework, buildCommand };
}

// src/index.ts
var HELP = `virga - deploy to your Virga server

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
var log = (message) => void process.stderr.write(message + "\n");
async function main() {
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
      force: { type: "boolean" }
    }
  });
  const [command, ...rest] = positionals;
  if (values.version) {
    process.stdout.write(`${package_default.version}
`);
    return;
  }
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
        yes: values.yes ?? false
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
async function confirmRemoval(question, yes) {
  if (yes) return;
  if (!process.stdin.isTTY) throw new CliError("Nothing was removed. Pass --yes to confirm when not in a terminal.");
  const prompt = createInterface({ input: process.stdin, output: process.stderr });
  const answer = await prompt.question(`${question} [y/N] `);
  prompt.close();
  if (!/^y(es)?$/i.test(answer.trim())) throw new CliError("Nothing was removed.");
}
async function removeDeployment(arg, yes) {
  const id = arg ? deploymentIdFrom(arg) : null;
  if (!id)
    throw new CliError(
      "Give a deployment id or URL: virga rm <deployment>. To remove a project: virga project rm <name>."
    );
  await confirmRemoval(`Remove deployment ${id}? Its address stops working.`, yes);
  await new Client(await loadCredentials()).request("DELETE", `/v1/deployments/${id}`);
  log(`Removed deployment ${id}.`);
}
async function removeProject(name, yes) {
  if (!name) throw new CliError("Give the project: virga project rm <name>");
  await confirmRemoval(`Remove project "${name}" with all its deployments and domains? This cannot be undone.`, yes);
  await new Client(await loadCredentials()).request("DELETE", `/v1/projects/${encodeURIComponent(name)}`);
  log(`Removed project "${name}".`);
}
async function addProject(name) {
  if (!name) throw new CliError("Give the project a name: virga project add <name>");
  const nameError = validateProjectName(name);
  if (nameError) throw new CliError(nameError);
  await new Client(await loadCredentials()).request("POST", "/v1/projects", { name });
  log(`Created project "${name}".`);
}
async function link(nameArg, yes) {
  const current = (await resolveProject(".")).name;
  const name = nameArg ?? current ?? slugifyProjectName(basename(process.cwd()));
  const nameError = validateProjectName(name);
  if (nameError) throw new CliError(nameError);
  const existing = await readFile4("virga.json", "utf8").catch(() => null);
  const change = linkedConfig(existing, name);
  if (change?.previous && !yes) {
    throw new CliError(`virga.json names the project "${change.previous}". Pass --yes to change it to "${name}".`);
  }
  const client = new Client(await loadCredentials());
  const found = await client.request("GET", `/v1/projects/${encodeURIComponent(name)}`).then(
    () => true,
    () => false
  );
  if (!found) await client.request("POST", "/v1/projects", { name });
  if (change) await writeFile2("virga.json", change.text);
  log(`${found ? "Linked to" : "Created and linked to"} project "${name}".`);
  log(
    change ? "Wrote virga.json. Commit it, so everyone deploys to the same project." : "virga.json already names it."
  );
}
async function git(args, projectArg, productionBranch) {
  const [action, repo] = args;
  if (action !== "connect" && action !== "disconnect" || !repo) {
    throw new CliError("Use `virga git connect <owner/repo>` or `virga git disconnect <owner/repo>`.");
  }
  const project = projectArg ?? (await resolveProject(".")).name ?? slugifyProjectName(basename(process.cwd()));
  const client = new Client(await loadCredentials());
  const base = `/v1/projects/${encodeURIComponent(project)}/repositories`;
  if (action === "disconnect") {
    await client.request("DELETE", `${base}?repo=${encodeURIComponent(repo)}`);
    return log(`Workflows in ${repo} can no longer deploy to "${project}".`);
  }
  await client.request("POST", "/v1/projects", { name: project }).catch(() => void 0);
  await client.request("POST", base, { repo, ...productionBranch ? { productionBranch } : {} });
  log(`Workflows in ${repo} can now deploy to "${project}" without a token.`);
  if (productionBranch)
    log(`Only the "${productionBranch}" branch can deploy to production; other branches get previews.`);
  log("The job needs `permissions: id-token: write`. See https://virga.run/docs/deploy-from-github/");
}
function envTarget(value, what) {
  if (value === void 0) return void 0;
  if (!isEnvTarget(value)) throw new CliError(`${what} must be one of: ${ENV_TARGETS.join(", ")}.`);
  return value;
}
async function readStandardInput() {
  let data = "";
  for await (const piece of process.stdin) data += piece;
  return data.replace(/\r?\n$/, "");
}
async function retention(value, projectArg) {
  const project = projectArg ?? (await resolveProject(".")).name ?? slugifyProjectName(basename(process.cwd()));
  const client = new Client(await loadCredentials());
  const path = `/v1/projects/${encodeURIComponent(project)}`;
  const describe2 = (days2) => days2 === null ? "preview deployments are kept until you remove them" : `preview deployments are removed after ${days2} day${days2 === 1 ? "" : "s"}`;
  if (value === void 0) {
    const { project: now } = await client.request("GET", path);
    return log(`Project "${project}": ${describe2(now.previewRetentionDays ?? null)}.`);
  }
  const days = value === "off" ? null : Number(value);
  if (days !== null && (!/^\d+$/.test(value) || days < 1)) {
    throw new CliError("Use `virga retention <days>`, for example `virga retention 30`, or `virga retention off`.");
  }
  await client.request("PUT", `${path}/retention`, { previewDays: days });
  log(`Project "${project}": ${describe2(days)}.`);
  if (days !== null) {
    log("The deployment production serves, and deployments made with --prod, are never removed this way.");
  }
}
async function protect(mode, projectArg) {
  const project = projectArg ?? (await resolveProject(".")).name ?? slugifyProjectName(basename(process.cwd()));
  const client = new Client(await loadCredentials());
  const path = `/v1/projects/${encodeURIComponent(project)}/protection`;
  const describe2 = (now) => now === "all" ? "every address asks for the password" : now === "previews" ? "preview addresses ask for the password; production does not" : "no password is asked for";
  if (mode === void 0) {
    const { protection } = await client.request("GET", path);
    return log(`Project "${project}": ${describe2(protection.mode)}.`);
  }
  if (mode !== "off" && mode !== "previews" && mode !== "all") {
    throw new CliError("Use `virga protect previews`, `virga protect all` or `virga protect off`.");
  }
  let password;
  if (mode !== "off") {
    if (process.stdin.isTTY) {
      const prompt = createInterface({ input: process.stdin, output: process.stderr });
      password = await prompt.question("Password (leave empty to keep the current one): ");
      prompt.close();
    } else {
      password = await readStandardInput();
    }
    if (password === "") password = void 0;
  }
  await client.request("PUT", path, { mode, ...password === void 0 ? {} : { password } });
  log(`Project "${project}": ${describe2(mode)}. It can take a minute to reach every address.`);
}
async function env(args, opts) {
  const [action = "ls", first, second] = args;
  const project = opts.project ?? (await resolveProject(".")).name ?? slugifyProjectName(basename(process.cwd()));
  const base = `/v1/projects/${encodeURIComponent(project)}/env`;
  const client = new Client(await actionsCredentials(project) ?? await loadCredentials());
  if (action === "ls" || action === "list") {
    const target2 = envTarget(first ?? opts.environment, "The environment");
    const { env: rows } = await client.request("GET", base + (target2 ? `?target=${target2}` : ""));
    if (rows.length === 0)
      return log(`Project "${project}" has no environment variables${target2 ? ` for ${target2}` : ""}.`);
    const byKey = /* @__PURE__ */ new Map();
    for (const row of rows) byKey.set(row.key, [...byKey.get(row.key) ?? [], row.target]);
    const width = Math.max(...[...byKey.keys()].map((key) => key.length));
    for (const [key, targets] of byKey) process.stdout.write(`${key.padEnd(width)}  ${targets.join(", ")}
`);
    return;
  }
  if (action === "pull") {
    const file = first ?? ".env.local";
    const target2 = envTarget(opts.environment, "--environment") ?? "development";
    const existing = await readFile4(file, "utf8").catch(() => null);
    if (existing !== null && !existing.startsWith(DOTENV_HEADER) && !opts.yes) {
      throw new CliError(`${file} exists and was not written by this command. Pass --yes to replace it.`);
    }
    const { env: rows } = await client.request("GET", `${base}?values=true&target=${target2}`);
    const { text: text2, skipped } = formatDotenv(rows.map((row) => ({ key: row.key, value: row.value ?? "" })));
    await writeFile2(file, text2, { mode: 384 });
    if (process.env.GITHUB_ACTIONS === "true") {
      for (const row of rows) {
        for (const line of (row.value ?? "").split(/\r?\n/)) {
          if (line.length >= 8) process.stdout.write(`::add-mask::${line}
`);
        }
      }
    }
    for (const key of skipped) log(`Note: ${key} was left out: its value cannot be written to a .env file unchanged.`);
    log(
      `Wrote ${rows.length - skipped.length} ${target2} variable${rows.length - skipped.length === 1 ? "" : "s"} to ${file}.`
    );
    return;
  }
  if (!first) throw new CliError(`Give the variable's name: virga env ${action} NAME`);
  const keyError = validateEnvKey(first);
  if (keyError) throw new CliError(keyError);
  const target = envTarget(second ?? opts.environment, "The environment");
  if (action === "add" || action === "set") {
    let value;
    if (process.stdin.isTTY) {
      const prompt = createInterface({ input: process.stdin, output: process.stderr });
      value = await prompt.question(`Value of ${first}: `);
      prompt.close();
    } else {
      value = await readStandardInput();
    }
    const { targets } = await client.request("PUT", base, {
      key: first,
      value,
      ...target ? { targets: [target] } : {}
    });
    log(`Set ${first} for ${targets.join(", ")} in project "${project}".`);
    return;
  }
  if (action === "rm" || action === "remove") {
    await confirmRemoval(
      `Remove ${first}${target ? ` (${target})` : " from every environment"} in project "${project}"?`,
      opts.yes
    );
    await client.request("DELETE", `${base}/${encodeURIComponent(first)}${target ? `?target=${target}` : ""}`);
    log(`Removed ${first}${target ? ` (${target})` : ""} from project "${project}".`);
    return;
  }
  throw new CliError("Use `virga env ls`, `virga env add NAME`, `virga env rm NAME` or `virga env pull`.");
}
async function domains(args, projectArg) {
  const [action = "ls", hostname, projectPositional] = args;
  const project = projectArg ?? projectPositional ?? (await resolveProject(".")).name ?? slugifyProjectName(basename(process.cwd()));
  const base = `/v1/projects/${encodeURIComponent(project)}/domains`;
  const client = new Client(await loadCredentials());
  if (action === "ls" || action === "list") {
    const { domains: rows } = await client.request("GET", base);
    if (rows.length === 0) return log(`Project "${project}" has no custom domains.`);
    for (const row of rows) process.stdout.write(`${row.hostname}
`);
    return;
  }
  if (!hostname) throw new CliError(`Give the domain: virga domains ${action} www.example.com`);
  if (action === "add") {
    const { domain } = await client.request("POST", base, { hostname });
    log(`Added ${domain.hostname} to project "${project}".`);
    log("It serves the project's production deployment once the domain is routed to your Virga Worker.");
    process.stdout.write(`https://${domain.hostname}
`);
    return;
  }
  if (action === "rm" || action === "remove") {
    await client.request("DELETE", `${base}/${encodeURIComponent(hostname.toLowerCase())}`);
    log(`Removed ${hostname} from project "${project}".`);
    return;
  }
  throw new CliError("Use `virga domains ls`, `virga domains add <domain>` or `virga domains rm <domain>`.");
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
async function build() {
  const config = await resolveProject(".");
  if (!config.buildCommand) {
    throw new CliError(
      'Nothing to build: there is no "build" script in package.json and no buildCommand in virga.json.'
    );
  }
  log(`Running: ${config.buildCommand}`);
  const child = spawn(config.buildCommand, { shell: true, stdio: "inherit", env: { ...process.env, VIRGA: "1" } });
  const code = await new Promise((done, fail) => {
    child.on("error", fail);
    child.on("close", done);
  });
  if (code !== 0) throw new CliError(`The build failed (${config.buildCommand} exited with ${code ?? "a signal"}).`);
  const built = await resolveProject(".");
  if (built.outputDirectory) log(`Built. \`virga deploy\` will upload ${built.outputDirectory}.`);
}
async function checkBuilt(config) {
  const how = config.buildCommand ? `Build it first with \`virga build\` (${config.buildCommand})` : "Build it first";
  if (config.framework && config.missingOutput) {
    const where = config.missingOutput.map((dir) => `\`${dir}\``).join(" or ");
    throw new CliError(
      `This is a ${config.framework.name} project, but its build output (${where}) is not there. ${how}, or name the directory to deploy: virga deploy <dir>.${config.framework.hint ? `
${config.framework.hint}` : ""}`
    );
  }
  if (!config.outputDirectory && config.hasPackageJson) {
    const index = await stat3("index.html").catch(() => null);
    if (!index) {
      throw new CliError(
        `This directory has a package.json and no index.html, so it looks like source code, not a built site. ${how}, then name the directory to deploy: virga deploy <dir> (or set "outputDirectory" in virga.json).`
      );
    }
  }
}
async function dev(dirArg, portArg) {
  const port = portArg === void 0 ? 3e3 : Number(portArg);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new CliError("--port must be a number from 1 to 65535.");
  const config = await resolveProject(".");
  for (const warning of config.warnings) log(`Note: ${warning}`);
  if (!dirArg) await checkBuilt(config);
  const directory = resolve3(dirArg ?? config.outputDirectory ?? ".");
  const server = await startDevServer({
    directory,
    port,
    // Read again as the server runs, so an edit to the rules shows on the next request.
    routing: async () => (await resolveProject(".")).routing,
    warn: (message) => log(`Note: ${message}`),
    onRequest: (method, path, status) => log(`${status} ${method} ${path}`)
  }).catch((e) => {
    if (e.code === "EADDRINUSE") throw new CliError(`Port ${port} is in use. Choose another with --port.`);
    throw e;
  });
  log(`Serving ${directory}`);
  log(`  http://localhost:${port}`);
  log("This serves what is built; it does not rebuild. Press Ctrl+C to stop.");
  await new Promise((done) => {
    process.once("SIGINT", () => server.close(() => done()));
    process.once("SIGTERM", () => server.close(() => done()));
  });
}
async function deploy(dirArg, projectArg, prod) {
  const config = await resolveProject(".");
  for (const warning of config.warnings) log(`Note: ${warning}`);
  if (!dirArg) {
    await checkBuilt(config);
    if (config.source === "framework" && config.framework) {
      log(`Detected ${config.framework.name}: deploying ${config.outputDirectory}`);
    }
  }
  const root = resolve3(dirArg ?? config.outputDirectory ?? ".");
  const project = projectArg ?? config.name ?? slugifyProjectName(basename(process.cwd()));
  const nameError = validateProjectName(project);
  if (nameError) throw new CliError(`${nameError} Set one with --project or "name" in virga.json.`);
  const client = new Client(await actionsCredentials(project) ?? await loadCredentials());
  const files = await collectFiles(root);
  const totalSize = files.reduce((sum, f) => sum + f.size, 0);
  if (!files.some((f) => f.path === "/index.html")) {
    log("Note: there is no index.html at the top of this directory, so the site's front page will not be found.");
  }
  log(`Deploying ${files.length} files (${formatBytes(totalSize)}) from ${root} to project "${project}"`);
  const created = await client.request("POST", "/v1/deployments", {
    project,
    target: prod ? "production" : "preview",
    files: files.map(({ path, sha256, size }) => ({ path, sha256, size })),
    git: gitMetaFromEnv(process.env),
    routing: config.routing
  });
  const byHash = new Map(files.map((f) => [f.sha256, f]));
  const uploadAll = async (hashes) => {
    const queue = hashes.map((sha256) => byHash.get(sha256)).filter((f) => f !== void 0);
    await Promise.all(
      Array.from({ length: Math.min(6, queue.length) }, async () => {
        for (let file = queue.pop(); file; file = queue.pop()) {
          await client.uploadBlob(file.sha256, await readFile4(file.absolutePath));
        }
      })
    );
  };
  const count = created.missing.length;
  log(count === 0 ? "All files already uploaded." : `Uploading ${count} new file${count === 1 ? "" : "s"}`);
  await uploadAll(created.missing);
  const finalize = () => client.request("POST", `/v1/deployments/${created.deployment.id}/finalize`);
  let result;
  for (let round = 0; !result; round++) {
    try {
      result = await finalize();
    } catch (e) {
      if (!(e instanceof ApiError) || e.missing.length === 0 || round >= 3) throw e;
      await uploadAll(e.missing);
    }
  }
  const { deployment } = result;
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
  } else if (e instanceof TypeError && String(e.code).startsWith("ERR_PARSE_ARGS")) {
    log(`Error: ${e.message.split(". ")[0]}. Run "virga --help" for the options.`);
  } else {
    console.error(e);
  }
  process.exitCode = 1;
});
