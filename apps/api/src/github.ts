import { Hono } from "hono";
import type { AppEnv } from "./env";
import { HttpError } from "./util";

/**
 * Check GitHub's `X-Hub-Signature-256` header: an HMAC-SHA256 of the exact
 * request body, keyed with the app's webhook secret. `crypto.subtle.verify`
 * compares in constant time.
 */
export async function verifyWebhookSignature(secret: string, body: ArrayBuffer, header: string | undefined) {
  const match = /^sha256=([0-9a-f]{64})$/.exec(header ?? "");
  if (!match) return false;
  const hex = match[1] as string;
  const signature = new Uint8Array(32);
  for (let i = 0; i < 32; i++) signature[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  return crypto.subtle.verify("HMAC", key, signature, body);
}

export const githubRoutes = new Hono<AppEnv>();

// GitHub calls this for events on repositories the app is installed on. It is
// authenticated by the signature alone, so nothing is read from the body
// before the signature has been checked.
githubRoutes.post("/webhook", async (c) => {
  const secret = c.env.GITHUB_WEBHOOK_SECRET;
  if (!secret) throw new HttpError(501, "No GitHub App is configured on this server.");

  const body = await c.req.arrayBuffer();
  if (!(await verifyWebhookSignature(secret, body, c.req.header("x-hub-signature-256")))) {
    throw new HttpError(401, "The webhook signature is not valid.");
  }

  const event = c.req.header("x-github-event") ?? "unknown";
  if (event === "ping") return c.json({ ok: true, event });

  // Deploying on push and on pull requests is not built yet. The delivery is
  // acknowledged so GitHub does not mark the webhook as failing.
  return c.json({ ok: true, event, handled: false }, 202);
});
