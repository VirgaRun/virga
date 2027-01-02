// Routing rules a site can declare, with the same names and meaning as in a
// Vercel project's `vercel.json`: redirects, rewrites, headers, cleanUrls and
// trailingSlash. The API compiles them once at deploy time; the router only
// runs the compiled regular expressions.

/** A compiled `source` pattern. */
export interface CompiledSource {
  /** Regular expression source, anchored, matched against the URL path. */
  re: string;
  /** Name of each capture group, in order. Unnamed groups are "0", "1", ... */
  keys: string[];
  /** Every one of these must hold for the rule to apply. */
  has?: Condition[];
  /** None of these may hold for the rule to apply. */
  missing?: Condition[];
}

/**
 * Something about the request other than its path. `v` is a regular
 * expression source matched against the whole value; without it, a header,
 * cookie or query parameter only has to be present.
 */
export interface Condition {
  t: "host" | "header" | "cookie" | "query";
  /** Header, cookie or query parameter name. Not used for "host". */
  k?: string;
  v?: string;
}

/** The parts of a request that rules can look at. */
export interface RuleRequest {
  /** URL path, still percent-encoded. */
  path: string;
  host: string;
  header(name: string): string | null;
  cookie(name: string): string | null;
  query(name: string): string | null;
}

export interface RedirectRule extends CompiledSource {
  to: string;
  status: number;
}
export interface RewriteRule extends CompiledSource {
  to: string;
}
export interface HeaderRule extends CompiledSource {
  headers: [name: string, value: string][];
}

/** What is stored with a deployment and read by the router. */
export interface RoutingRules {
  redirects: RedirectRule[];
  rewrites: RewriteRule[];
  headers: HeaderRule[];
  cleanUrls?: boolean;
  trailingSlash?: boolean;
}

/** The `vercel.json` keys this module reads. */
export const ROUTING_KEYS = ["redirects", "rewrites", "headers", "cleanUrls", "trailingSlash"] as const;

export const MAX_ROUTING_RULES = 1024;
const MAX_SOURCE_LENGTH = 4096;
const MAX_CONDITIONS_PER_RULE = 16;
const MAX_DESTINATION_LENGTH = 4096;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
/** Headers the platform sets from the stored file; a rule may not override them. */
const FORBIDDEN_HEADERS = new Set(["content-length", "content-encoding", "transfer-encoding", "connection", "etag"]);
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,128}$/;

/** True if the text has a control character, or (unless allowed) a space or tab. */
function hasUnsafeCharacter(text: string, allowSpaces: boolean): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 0x7f || code < 0x20 ? !(allowSpaces && code === 0x09) : code === 0x20 && !allowSpaces) return true;
  }
  return false;
}

const escapeLiteral = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

/** Read a parenthesised group starting at `start` (which must be "("). */
function readGroup(source: string, start: number): { pattern: string; end: number } | { error: string } {
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (ch === "\\") {
      i++;
    } else if (ch === "(") {
      // Only the outer group may capture, so that group numbers stay predictable.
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

/**
 * Compile a `source` such as `/blog/:slug`, `/docs/:path*` or `/old/(.*)` to
 * a regular expression. This follows the path-to-regexp syntax Vercel uses:
 * `:name` matches one path segment, `:name*` zero or more, `:name+` one or
 * more, `:name?` zero or one, and `(regex)` a custom pattern.
 */
export function compileSource(source: unknown): CompiledSource | { error: string } {
  if (typeof source !== "string" || !source.startsWith("/")) return { error: "must be a string that starts with /" };
  if (source.length > MAX_SOURCE_LENGTH) return { error: `is longer than ${MAX_SOURCE_LENGTH} characters` };

  const keys: string[] = [];
  let unnamed = 0;
  let re = "";
  let i = 0;
  while (i < source.length) {
    const ch = source[i] as string;
    let name: string | null = null;
    let pattern: string | null = null;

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
        re += escapeLiteral(source[i + 1] as string);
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
    const modifier = "*+?".includes(source[i] ?? " ") ? (source[i++] as string) : "";

    // As in path-to-regexp, a "/" directly before a parameter belongs to it,
    // so "/blog/:path*" also matches "/blog".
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
    return { error: `is not a valid pattern: ${(e as Error).message}` };
  }
  return { re: full, keys };
}

/** Match a URL path against a compiled source. Returns the captured values, or null. */
export function matchSource(rule: CompiledSource, pathname: string): Record<string, string> | null {
  const match = new RegExp(rule.re, "i").exec(pathname);
  if (!match) return null;
  const params: Record<string, string> = {};
  rule.keys.forEach((key, index) => {
    params[key] = match[index + 1] ?? "";
  });
  return params;
}

function conditionValue(condition: Condition, request: RuleRequest): string | null {
  if (condition.t === "host") return request.host;
  const key = condition.k ?? "";
  if (condition.t === "header") return request.header(key);
  if (condition.t === "cookie") return request.cookie(key);
  return request.query(key);
}

/** Does the condition hold? Returns the named groups its pattern captured, or null. */
function matchCondition(condition: Condition, request: RuleRequest): Record<string, string> | null {
  const value = conditionValue(condition, request);
  if (value === null) return null;
  if (condition.v === undefined) return {};
  const match = new RegExp(`^(?:${condition.v})$`).exec(value);
  if (!match) return null;
  const groups: Record<string, string> = {};
  for (const [name, captured] of Object.entries(match.groups ?? {})) groups[name] = captured ?? "";
  return groups;
}

/**
 * Match a whole rule: its `source` against the path, then its `has` and
 * `missing` conditions. Returns every captured value, or null.
 */
export function matchRule(rule: CompiledSource, request: RuleRequest): Record<string, string> | null {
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

/**
 * Put captured values into a destination: `:name` (optionally followed by
 * `*`, `+` or `?`) and `$1`-style references to unnamed groups.
 */
export function fillDestination(to: string, params: Record<string, string>): string {
  const filled = to
    .replace(/:([A-Za-z0-9_]+)[*+?]?/g, (whole, name: string) => (name in params ? (params[name] as string) : whole))
    .replace(/\$(\d+)/g, (whole, index: string) => {
      const key = String(Number(index) - 1);
      return key in params ? (params[key] as string) : whole;
    });
  // A captured value must never turn a path into "//other-site.example",
  // which browsers read as an address on another site.
  return /^[/\\]/.test(filled) ? filled.replace(/^[/\\]+/, "/") : filled;
}

/** Validate the `has` or `missing` list of a rule. */
function parseConditions(input: unknown, where: string): { conditions: Condition[] | undefined } | { error: string } {
  if (input === undefined) return { conditions: undefined };
  if (!Array.isArray(input)) return { error: `${where} must be a list.` };
  if (input.length > MAX_CONDITIONS_PER_RULE) {
    return { error: `${where} may hold at most ${MAX_CONDITIONS_PER_RULE} conditions.` };
  }
  const conditions: Condition[] = [];
  for (const item of input) {
    if (!isRecord(item)) return { error: `${where}: each condition must be an object.` };
    const { type, key, value } = item;
    if (type !== "host" && type !== "header" && type !== "cookie" && type !== "query") {
      return { error: `${where}: type must be "host", "header", "cookie" or "query".` };
    }
    const condition: Condition = { t: type };
    if (type === "host") {
      if (typeof value !== "string") return { error: `${where}: a host condition needs a value.` };
    } else {
      if (typeof key !== "string" || key.length === 0 || key.length > 256 || hasUnsafeCharacter(key, false)) {
        return { error: `${where}: a ${type} condition needs a key.` };
      }
      // Header names are case-insensitive; the router looks them up in lowercase.
      condition.k = type === "header" ? key.toLowerCase() : key;
    }
    if (value !== undefined) {
      if (typeof value !== "string" || value.length > MAX_SOURCE_LENGTH) {
        return { error: `${where}: value must be a string of at most ${MAX_SOURCE_LENGTH} characters.` };
      }
      try {
        new RegExp(`^(?:${value})$`);
      } catch (e) {
        return { error: `${where}: value is not a valid pattern: ${(e as Error).message}` };
      }
      condition.v = value;
    }
    conditions.push(condition);
  }
  return { conditions: conditions.length > 0 ? conditions : undefined };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isExternal = (destination: string) => /^https?:\/\//i.test(destination);

/** Whether a rewrite's destination is on another site, which the router reaches by proxying. */
export const isExternalDestination = isExternal;

const EXTERNAL_ORIGIN = /^https?:\/\/[^/?#]*/i;
const PLAIN_HOST = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;

/**
 * Split an external destination into its origin ("https://api.example.com")
 * and everything after it. Captured values are only ever put into the second
 * part, so a visitor can never choose which site a request is sent to.
 */
export function splitExternalDestination(to: string): { origin: string; rest: string } {
  const origin = EXTERNAL_ORIGIN.exec(to)?.[0] ?? "";
  return { origin, rest: to.slice(origin.length) };
}

/** Check the site an external rewrite points at. Returns a problem, or null. */
function checkExternalOrigin(to: string): string | null {
  const { origin } = splitExternalDestination(to);
  const authority = origin.replace(/^https?:\/\//i, "");
  const [host = "", port, ...more] = authority.split(":");
  if (authority.includes("@") || more.length > 0 || (port !== undefined && !/^\d{1,5}$/.test(port))) {
    return "has a destination whose site is not a plain domain name, optionally with a port";
  }
  const name = host.toLowerCase();
  if (!PLAIN_HOST.test(name)) {
    // This also refuses IP addresses and a ":name" placeholder in the host.
    return "has a destination whose site is not a plain domain name; a captured value cannot choose the site";
  }
  if (name === "localhost" || /\.(?:localhost|local|internal|lan|home\.arpa)$/.test(name)) {
    return "has a destination on a private network name";
  }
  return null;
}

function checkDestination(value: unknown, allowExternal: boolean): string | null {
  if (typeof value !== "string" || value.length === 0) return "needs a destination";
  if (value.length > MAX_DESTINATION_LENGTH)
    return `has a destination longer than ${MAX_DESTINATION_LENGTH} characters`;
  if (hasUnsafeCharacter(value, false)) return "has a destination with a space or control character";
  if (value.startsWith("/") && !value.startsWith("//")) return null;
  if (allowExternal && isExternal(value)) return null;
  return allowExternal
    ? "has a destination that is neither a path nor an http(s) address"
    : "has a destination that is not a path";
}

/**
 * Validate and compile untrusted routing settings (the relevant keys of a
 * `vercel.json`). Rules Virga cannot honour yet are left out and reported in
 * `warnings`; anything malformed is an error.
 */
export function parseRouting(input: unknown): { routing: RoutingRules | null; warnings: string[] } | { error: string } {
  if (input === undefined || input === null) return { routing: null, warnings: [] };
  if (!isRecord(input)) return { error: "routing must be an object." };

  const warnings: string[] = [];
  const routing: RoutingRules = { redirects: [], rewrites: [], headers: [] };

  for (const key of ["cleanUrls", "trailingSlash"] as const) {
    const value = input[key];
    if (value === undefined) continue;
    if (typeof value !== "boolean") return { error: `${key} must be true or false.` };
    routing[key] = value;
  }

  const list = (key: string): unknown[] | { error: string } => {
    const value = input[key];
    if (value === undefined) return [];
    if (!Array.isArray(value)) return { error: `${key} must be a list.` };
    return value;
  };

  for (const kind of ["redirects", "rewrites", "headers"] as const) {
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
      const compiled: CompiledSource = { ...source };
      if (has.conditions) compiled.has = has.conditions;
      if (missing.conditions) compiled.missing = missing.conditions;

      if (kind === "headers") {
        if (!Array.isArray(rule.headers) || rule.headers.length === 0)
          return { error: `${where} needs a headers list.` };
        const headers: [string, string][] = [];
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
      const to = rule.destination as string;

      if (kind === "rewrites") {
        if (isExternal(to)) {
          const problem = checkExternalOrigin(to);
          if (problem) return { error: `${where} ${problem}.` };
        }
        routing.rewrites.push({ ...compiled, to });
        continue;
      }

      let status = rule.permanent === false ? 307 : 308;
      if (rule.permanent !== undefined && typeof rule.permanent !== "boolean") {
        return { error: `${where}: permanent must be true or false.` };
      }
      if (rule.statusCode !== undefined) {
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
  const empty = total === 0 && routing.cleanUrls === undefined && routing.trailingSlash === undefined;
  return { routing: empty ? null : routing, warnings };
}
