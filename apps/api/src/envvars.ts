import {
  ENV_TARGETS,
  type EnvTarget,
  isEnvTarget,
  MAX_ENV_VARS_PER_PROJECT,
  validateEnvKey,
  validateEnvValue,
} from "@virga/config";
import { envVars } from "@virga/db";
import { and, eq, inArray } from "drizzle-orm";
import type { Context, Hono } from "hono";
import type { ApiEnv, AppEnv } from "./env";
import { usableSecret } from "./placeholders";
import { HttpError, randomId } from "./util";

// A project's environment variables. Values are secrets: they are encrypted
// before they reach the database, returned only when asked for by name of
// purpose (`?values=true`), and never logged.

const MIN_KEY_LENGTH = 32;

/** The key is set, long enough, and not a published example value (except on a developer's machine). */
function encryptionConfigured(env: ApiEnv, requestUrl: string): boolean {
  return (usableSecret(env.VIRGA_ENV_KEY, requestUrl)?.length ?? 0) >= MIN_KEY_LENGTH;
}

async function encryptionKey(env: ApiEnv, requestUrl: string): Promise<CryptoKey> {
  if (!encryptionConfigured(env, requestUrl)) {
    throw new HttpError(
      501,
      "Environment variables are not set up on this server. Set the VIRGA_ENV_KEY secret to a long random value of your own; the example value from the repository is not accepted.",
    );
  }
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(env.VIRGA_ENV_KEY));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

/**
 * The slot a value belongs to. It is authenticated with the ciphertext, so a
 * stored value cannot be moved to another project, name or target.
 */
const slot = (projectId: string, key: string, target: string) =>
  new TextEncoder().encode(`${projectId}\n${key}\n${target}`);

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (ch) => ch.charCodeAt(0));

async function encrypt(key: CryptoKey, value: string, additionalData: Uint8Array): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData }, key, new TextEncoder().encode(value)),
  );
  // Sealed in pieces: String.fromCharCode cannot take a 64 kB value at once.
  let body = "";
  for (let i = 0; i < sealed.length; i += 8192) body += String.fromCharCode(...sealed.subarray(i, i + 8192));
  return `v1:${toBase64(iv)}:${btoa(body)}`;
}

async function decrypt(key: CryptoKey, stored: string, additionalData: Uint8Array): Promise<string> {
  const [version, iv, body] = stored.split(":");
  if (version !== "v1" || !iv || body === undefined) throw new Error("unknown format");
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(iv), additionalData },
    key,
    fromBase64(body),
  );
  return new TextDecoder().decode(plain);
}

type FindProject = (c: Context<AppEnv>) => Promise<{ id: string; teamId: string; name: string }>;

export function addEnvRoutes(routes: Hono<AppEnv>, findProject: FindProject): void {
  // List the variables. Values are included only with ?values=true, which is
  // what `virga env pull` uses.
  routes.get("/:name/env", async (c) => {
    const project = await findProject(c);
    const principal = c.get("principal");
    const wantValues = c.req.query("values") === "true";
    const target = c.req.query("target");
    if (target !== undefined && !isEnvTarget(target)) {
      throw new HttpError(400, `target must be one of: ${ENV_TARGETS.join(", ")}.`);
    }
    // A token limited to previews never sees what production uses.
    const hidden: EnvTarget[] = principal.scopePreviewOnly ? ["production"] : [];
    if (target && hidden.includes(target)) {
      throw new HttpError(403, "This branch may not read the production variables of this project.");
    }
    const targets = (target ? [target] : [...ENV_TARGETS]).filter((t) => !hidden.includes(t));

    const rows = await c.get("db").query.envVars.findMany({
      where: and(eq(envVars.projectId, project.id), inArray(envVars.target, targets)),
      orderBy: [envVars.key, envVars.target],
    });
    const key = wantValues && rows.length > 0 ? await encryptionKey(c.env, c.req.url) : null;
    const env = [];
    for (const row of rows) {
      let value: string | undefined;
      if (key) {
        try {
          value = await decrypt(key, row.value, slot(project.id, row.key, row.target));
        } catch {
          throw new HttpError(
            500,
            `The value of ${row.key} (${row.target}) cannot be read. Was VIRGA_ENV_KEY changed? Set the variable again.`,
          );
        }
      }
      env.push({ key: row.key, target: row.target, updatedAt: row.updatedAt, ...(key ? { value } : {}) });
    }
    if (wantValues) c.header("cache-control", "no-store");
    return c.json({ env });
  });

  // Set a variable for one or more targets, replacing what was there.
  routes.put("/:name/env", async (c) => {
    const project = await findProject(c);
    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    const keyError = validateEnvKey(body?.key);
    if (keyError) throw new HttpError(400, keyError);
    const valueError = validateEnvValue(body?.value);
    if (valueError) throw new HttpError(400, valueError);
    const name = body?.key as string;
    const value = body?.value as string;

    const wanted = body?.targets ?? [...ENV_TARGETS];
    if (!Array.isArray(wanted) || wanted.length === 0 || !wanted.every(isEnvTarget)) {
      throw new HttpError(400, `targets must be a list of: ${ENV_TARGETS.join(", ")}.`);
    }
    const targets = [...new Set(wanted)];

    const db = c.get("db");
    const existing = await db.query.envVars.findMany({
      where: eq(envVars.projectId, project.id),
      columns: { key: true, target: true },
    });
    const added = targets.filter((t) => !existing.some((row) => row.key === name && row.target === t)).length;
    if (existing.length + added > MAX_ENV_VARS_PER_PROJECT) {
      throw new HttpError(400, `A project may have at most ${MAX_ENV_VARS_PER_PROJECT} variables.`);
    }

    const key = await encryptionKey(c.env, c.req.url);
    const now = Date.now();
    for (const target of targets) {
      const sealed = await encrypt(key, value, slot(project.id, name, target));
      await db
        .insert(envVars)
        .values({
          id: randomId(),
          projectId: project.id,
          teamId: project.teamId,
          key: name,
          target,
          value: sealed,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [envVars.projectId, envVars.key, envVars.target],
          set: { value: sealed, updatedAt: now },
        });
    }
    return c.json({ ok: true, key: name, targets, created: added > 0 });
  });

  // Remove a variable, from one target or from all.
  routes.delete("/:name/env/:key", async (c) => {
    const project = await findProject(c);
    const target = c.req.query("target");
    if (target !== undefined && !isEnvTarget(target)) {
      throw new HttpError(400, `target must be one of: ${ENV_TARGETS.join(", ")}.`);
    }
    const removed = await c
      .get("db")
      .delete(envVars)
      .where(
        and(
          eq(envVars.projectId, project.id),
          eq(envVars.key, c.req.param("key")),
          ...(target ? [eq(envVars.target, target)] : []),
        ),
      )
      .returning({ id: envVars.id });
    if (removed.length === 0) throw new HttpError(404, "No such variable.");
    return c.json({ ok: true });
  });
}

export { encryptionConfigured };
