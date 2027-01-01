#!/usr/bin/env node
// Creates the GitHub App a Virga install needs, using GitHub's "app manifest"
// flow, and stores its credentials as Worker secrets.
//
//   pnpm github-app:setup --control https://virga.example.com [--org my-org] [--name "Virga"]
//
// What happens:
//   1. A page opens on this computer (127.0.0.1 only) that sends you to
//      GitHub with every setting filled in. You review it and press "Create".
//   2. GitHub sends a one-time code back to this script, which exchanges it
//      for the app's credentials.
//   3. The credentials are piped straight into `wrangler secret put`. They are
//      never printed, logged or written to disk.

import { spawn } from "node:child_process";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: {
    control: { type: "string" },
    org: { type: "string" },
    name: { type: "string", default: "Virga" },
    public: { type: "boolean", default: false },
    "no-open": { type: "boolean", default: false },
  },
});

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}

if (!values.control) fail("Give the address of your Virga dashboard: --control https://virga.example.com");
let control;
try {
  control = new URL(values.control);
} catch {
  fail(`"${values.control}" is not a valid URL.`);
}
if (control.protocol !== "https:")
  fail("The dashboard address must start with https://. GitHub has to be able to reach it.");
if (values.org && !/^[A-Za-z0-9-]+$/.test(values.org)) fail("--org must be a GitHub organisation name.");

const platformDir = join(dirname(fileURLToPath(import.meta.url)), "..", "apps", "platform");
const state = randomBytes(16).toString("hex");
const TIMEOUT_MS = 30 * 60 * 1000;

/** The app's settings. Permissions are the least the Git integration needs. */
function manifest(port) {
  return {
    name: values.name,
    url: control.origin,
    description: "Deploys this account's repositories to Virga.",
    public: values.public,
    redirect_url: `http://127.0.0.1:${port}/callback`,
    callback_urls: [`${control.origin}/v1/auth/github/callback`],
    hook_attributes: { url: `${control.origin}/v1/github/webhook`, active: true },
    request_oauth_on_install: false,
    setup_on_update: false,
    default_permissions: {
      contents: "read", // fetch the code to deploy
      metadata: "read",
      pull_requests: "write", // comment with the preview URL
      deployments: "write", // show deployments on GitHub
      statuses: "write", // mark commits as deployed or failed
    },
    default_events: ["push", "pull_request"],
  };
}

const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

const page = (title, body) => `<!doctype html><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<body style="font:16px/1.5 system-ui,sans-serif;max-width:34em;margin:12vh auto;padding:0 24px">
<h1 style="font-size:1.4rem">${escapeHtml(title)}</h1>${body}</body>`;

/** Store one secret on the Worker without it ever appearing in argv or output. */
function putSecret(name, value) {
  return new Promise((resolve, reject) => {
    const child = spawn("pnpm", ["exec", "wrangler", "secret", "put", name], {
      cwd: platformDir,
      stdio: ["pipe", "ignore", "pipe"],
      env: { ...process.env, WRANGLER_HIDE_BANNER: "true" },
    });
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0 ? resolve() : reject(new Error(`wrangler secret put ${name} failed:\n${stderr.trim()}`)),
    );
    child.stdin.end(value);
  });
}

function sameState(given) {
  const a = Buffer.from(String(given ?? ""));
  const b = Buffer.from(state);
  return a.length === b.length && timingSafeEqual(a, b);
}

let finishing = false;

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  const html = (status, body) => {
    res.writeHead(status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    res.end(body);
  };

  if (req.method === "GET" && url.pathname === "/") {
    const target = values.org
      ? `https://github.com/organizations/${values.org}/settings/apps/new`
      : "https://github.com/settings/apps/new";
    const json = JSON.stringify(manifest(server.address().port));
    return html(
      200,
      page(
        "Create the GitHub App for Virga",
        `<p>GitHub will show you the app's name, permissions and addresses. Nothing is created until you press <b>Create GitHub App</b> there.</p>
<p>Dashboard: <code>${escapeHtml(control.origin)}</code><br>Owner: <code>${escapeHtml(values.org ?? "your personal account")}</code></p>
<form method="post" action="${escapeHtml(`${target}?state=${state}`)}">
<input type="hidden" name="manifest" value="${escapeHtml(json)}">
<button style="font:inherit;padding:10px 18px;cursor:pointer">Continue to GitHub</button></form>`,
      ),
    );
  }

  if (req.method === "GET" && url.pathname === "/callback") {
    const code = url.searchParams.get("code") ?? "";
    if (!sameState(url.searchParams.get("state")) || !/^[A-Za-z0-9_-]{1,200}$/.test(code)) {
      return html(400, page("That did not come from this setup", "<p>Start again from the link in your terminal.</p>"));
    }
    if (finishing) return html(409, page("Already in progress", "<p>Check your terminal.</p>"));
    finishing = true;

    try {
      const response = await fetch(`https://api.github.com/app-manifests/${code}/conversions`, {
        method: "POST",
        headers: { accept: "application/vnd.github+json", "user-agent": "virga-setup" },
      });
      if (!response.ok) throw new Error(`GitHub answered ${response.status} when exchanging the setup code.`);
      const app = await response.json();
      for (const field of ["id", "slug", "client_id", "client_secret", "webhook_secret", "pem"]) {
        if (!app[field]) throw new Error(`GitHub's answer has no ${field}.`);
      }

      console.log(`Created GitHub App "${app.name}" (id ${app.id}). Storing its credentials on the Worker...`);
      await putSecret("GITHUB_APP_ID", String(app.id));
      await putSecret("GITHUB_APP_SLUG", app.slug);
      await putSecret("GITHUB_CLIENT_ID", app.client_id);
      await putSecret("GITHUB_CLIENT_SECRET", app.client_secret);
      await putSecret("GITHUB_WEBHOOK_SECRET", app.webhook_secret);
      await putSecret("GITHUB_APP_PRIVATE_KEY", app.pem);

      const install = `${app.html_url}/installations/new`;
      html(
        200,
        page(
          "The GitHub App is ready",
          `<p>Its credentials are stored on your Virga Worker.</p>
<ol><li><a href="${escapeHtml(control.origin)}">Open your dashboard</a> and sign in with GitHub now. The first person to sign in becomes the owner.</li>
<li><a href="${escapeHtml(install)}">Install the app</a> on the repositories Virga may deploy.</li></ol>
<p>You can close this tab.</p>`,
        ),
      );
      console.log("Done.");
      console.log(`  App settings: ${app.html_url}`);
      console.log(`  Sign in now:  ${control.origin}  (the first person to sign in becomes the owner)`);
      console.log(`  Install it:   ${install}`);
      server.close();
      process.exitCode = 0;
      setTimeout(() => process.exit(0), 500);
    } catch (e) {
      html(500, page("Setup failed", `<p>${escapeHtml(e.message)}</p><p>See your terminal.</p>`));
      console.error(`Error: ${e.message}`);
      console.error("If the app was created on GitHub, delete it there before trying again.");
      server.close();
      process.exitCode = 1;
      setTimeout(() => process.exit(1), 500);
    }
    return;
  }

  html(404, page("Not found", ""));
});

// Loopback only: nothing else on the network can reach this page.
server.listen(0, "127.0.0.1", () => {
  const link = `http://127.0.0.1:${server.address().port}/`;
  console.log(`Open this page to create the GitHub App:\n\n  ${link}\n`);
  console.log("Waiting for you to press Create on GitHub (gives up after 30 minutes)...");
  if (!values["no-open"] && process.platform === "darwin")
    spawn("open", [link], { stdio: "ignore" }).on("error", () => {});
});

setTimeout(() => {
  if (finishing) return;
  console.error("Gave up waiting. Run the command again when you are ready.");
  process.exit(1);
}, TIMEOUT_MS).unref();
