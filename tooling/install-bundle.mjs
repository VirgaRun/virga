// Builds the self-contained install that "Deploy to Cloudflare" uses.
//
// Cloudflare's button copies one directory into a new repository and builds
// it there. A directory of this monorepo cannot be built on its own (it
// depends on its sibling packages), so the button is pointed at the output of
// this script instead: the Worker already bundled, the dashboard already
// built, the migrations, and a configuration with no path outside itself.
//
//   node tooling/install-bundle.mjs [out-directory]    (default: install-bundle)
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(process.argv[2] ?? join(root, "install-bundle"));
const platform = join(root, "apps/platform");
const run = (cwd, command, args) => execFileSync(command, args, { cwd, stdio: "inherit" });

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// 1. The dashboard, and the Worker bundled exactly as a deploy would bundle it.
run(root, "pnpm", ["--filter", "@virga/dashboard", "build"]);
const bundled = join(out, ".bundle");
run(platform, "pnpm", ["exec", "wrangler", "deploy", "--dry-run", "--outdir", bundled]);
const entry = readdirSync(bundled).find((name) => name.endsWith(".js"));
if (!entry) throw new Error("wrangler produced no Worker script");
cpSync(join(bundled, entry), join(out, "worker.js"));
rmSync(bundled, { recursive: true, force: true });

cpSync(join(root, "apps/dashboard/dist"), join(out, "public"), { recursive: true });
mkdirSync(join(out, "migrations"));
for (const name of readdirSync(join(root, "packages/db/migrations"))) {
  if (name.endsWith(".sql")) cpSync(join(root, "packages/db/migrations", name), join(out, "migrations", name));
}
cpSync(join(root, "LICENSE"), join(out, "LICENSE"));
// The bundled script contains its dependencies, so their notices travel with it.
cpSync(join(root, "THIRD_PARTY_NOTICES.md"), join(out, "THIRD_PARTY_NOTICES.md"));

// 2. The same configuration as apps/platform, with paths inside this directory.
const source = readFileSync(join(platform, "wrangler.jsonc"), "utf8");
const config = JSON.parse(source.replace(/^\s*\/\/.*$/gm, ""));
delete config.$schema;
config.main = "worker.js";
// The script is already bundled; it has nothing left to resolve.
config.no_bundle = true;
// Otherwise the migration files beside it would be uploaded as modules of the script.
config.find_additional_modules = false;
config.assets.directory = "public";
for (const database of config.d1_databases) database.migrations_dir = "migrations";
writeFileSync(
  join(out, "wrangler.jsonc"),
  `// Generated from apps/platform/wrangler.jsonc by tooling/install-bundle.mjs. Do not edit here.\n${JSON.stringify(config, null, 2)}\n`,
);

const versions = JSON.parse(readFileSync(join(platform, "package.json"), "utf8")).devDependencies;
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
writeFileSync(
  join(out, "package.json"),
  `${JSON.stringify(
    {
      name: "virga",
      private: true,
      description: "A ready-to-deploy build of Virga, the open-source deployment platform for Cloudflare.",
      license: "AGPL-3.0-only",
      virga: { commit },
      scripts: { deploy: "wrangler deploy && wrangler d1 migrations apply DB --remote" },
      devDependencies: { wrangler: versions.wrangler },
    },
    null,
    2,
  )}\n`,
);

// 3. What the installer is asked for. No value here may work as a secret:
//    the button offers these as defaults.
writeFileSync(
  join(out, ".dev.vars.example"),
  [
    "# The domain your deployments are served under, for example apps.example.com.",
    "DEPLOY_DOMAIN=",
    "# Your owner password for the first login: a long random string of your own (16+ characters).",
    "VIRGA_BOOTSTRAP_TOKEN=",
    "# Encrypts environment variables: another long random string (32+ characters). Keep a copy.",
    "VIRGA_ENV_KEY=",
    "",
  ].join("\n"),
);
writeFileSync(
  join(out, "README.md"),
  `# Virga, ready to deploy

This is a built copy of [Virga](https://github.com/VirgaRun/virga), an open-source deployment platform that runs on your own Cloudflare account. It is generated from commit \`${commit.slice(0, 12)}\`; the source is in the main repository, and changes belong there.

## Install

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/VirgaRun/virga/tree/install)

You are asked for three values:

- \`DEPLOY_DOMAIN\`: the domain your deployments are served under.
- \`VIRGA_BOOTSTRAP_TOKEN\`: your owner password for the first login. Make up a long random string.
- \`VIRGA_ENV_KEY\`: encrypts your projects' environment variables. Another long random string; keep a copy, because values stored with it cannot be read without it.

Or from a terminal: \`npm install && npm run deploy\`.

Then follow the [self-hosting guide](https://virga.run/docs/self-hosting/) to connect your domain.

## Update

Replace the files with a newer copy of this branch and run \`npm run deploy\` again. Your data and settings are kept.

Licensed AGPL-3.0-only.
`,
);
console.log(`Install bundle written to ${out}`);
