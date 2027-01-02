import {
  isGitRef,
  isSha256,
  MAX_FILE_SIZE_BYTES,
  type ManifestFile,
  normalizeGitRepo,
  parseGitMeta,
  parseManifest,
  parseRouting,
  validateCustomDomain,
  validateProjectName,
} from "@virga/config";
import {
  apiTokens,
  deployments,
  domains,
  type HostRecord,
  hostKey,
  manifestKey,
  packDeployment,
  projectRepositories,
  projects,
  type StoredManifest,
  unpackDeployment,
} from "@virga/db";
import { and, desc, eq } from "drizzle-orm";
import { type Context, Hono } from "hono";
import { countDeployment, deleteDeploymentRow, findMissing, pendingManifestKey, storeBlob, touchUnused } from "./blobs";
import type { AppEnv } from "./env";
import { addEnvRoutes } from "./envvars";
import { addProtectionRoutes, hostRecord, protectionDiffers } from "./protection";
import { chunk, HttpError, randomId, sha256Hex } from "./util";

type Deployment = typeof deployments.$inferSelect;

/** Manifest of a deployment that is still uploading. R2 is strongly consistent; KV is not. */

const MAX_RETENTION_DAYS = 3650;

function deployDomain(c: Context<AppEnv>): string {
  const domain = c.env.DEPLOY_DOMAIN?.trim().toLowerCase();
  if (!domain) {
    throw new HttpError(409, "This server has no DEPLOY_DOMAIN set, so it cannot serve deployments yet.");
  }
  return domain;
}

/** Public URL of a hostname, mirroring the scheme and port the API was reached on. */
function urlFor(c: Context<AppEnv>, hostname: string): string {
  const { protocol, port } = new URL(c.req.url);
  return `${protocol}//${hostname}${port ? `:${port}` : ""}`;
}

type ProjectRef = { name: string; productionDeploymentId: string | null };

function present(c: Context<AppEnv>, d: Deployment, project: ProjectRef) {
  const domain = c.env.DEPLOY_DOMAIN?.trim().toLowerCase();
  const current = d.id === project.productionDeploymentId;
  return {
    id: d.id,
    project: project.name,
    target: d.target,
    status: d.status,
    url: urlFor(c, d.hostname),
    /** True for the one deployment the project's production hostname serves. */
    current,
    productionUrl: current && domain ? urlFor(c, `${project.name}.${domain}`) : null,
    fileCount: d.fileCount,
    totalSize: d.totalSize,
    createdAt: d.createdAt,
    readyAt: d.readyAt,
    /** Where the files came from, as reported by whoever deployed. Not verified. */
    git: d.gitRepo && d.gitSha && d.gitRef ? { repo: d.gitRepo, sha: d.gitSha, ref: d.gitRef } : null,
  };
}

/** Point every custom domain of a project at a deployment. */
async function pointDomains(c: Context<AppEnv>, projectId: string, record: HostRecord): Promise<void> {
  const rows = await c.get("db").query.domains.findMany({ where: eq(domains.projectId, projectId) });
  await Promise.all(rows.map((row) => c.env.ROUTES.put(hostKey(row.hostname), JSON.stringify(record))));
}

async function findProject(c: Context<AppEnv>) {
  const principal = c.get("principal");
  const project = await c.get("db").query.projects.findFirst({
    where: and(eq(projects.name, c.req.param("name") ?? ""), eq(projects.teamId, principal.teamId)),
  });
  // A project-scoped token sees its own project and nothing else.
  if (!project || (principal.scopeProjectId && principal.scopeProjectId !== project.id)) {
    throw new HttpError(404, "Project not found.");
  }
  return project;
}

/** Refuse a project-scoped token that reaches for a deployment of another project. */
function checkScope(c: Context<AppEnv>, projectId: string): void {
  const scope = c.get("principal").scopeProjectId;
  if (scope && scope !== projectId) throw new HttpError(404, "Deployment not found.");
}

export const projectRoutes = new Hono<AppEnv>();

// Create an empty project, to connect a repository or add a domain before the
// first deploy. Deploying to a new name creates the project too.
projectRoutes.post("/", async (c) => {
  const body = (await c.req.json().catch(() => null)) as { name?: unknown } | null;
  const name = body?.name;
  if (typeof name !== "string") throw new HttpError(400, "name is required.");
  const nameError = validateProjectName(name);
  if (nameError) throw new HttpError(400, nameError);
  const deploy = c.env.DEPLOY_DOMAIN?.trim().toLowerCase();
  if (deploy && `${name}.${deploy}` === c.env.CONTROL_HOST?.trim().toLowerCase()) {
    throw new HttpError(400, `"${name}" is reserved on this server.`);
  }
  const db = c.get("db");
  const { teamId } = c.get("principal");
  const created = await db
    .insert(projects)
    .values({ id: randomId(), teamId, name, createdAt: Date.now() })
    .onConflictDoNothing()
    .returning();
  if (created.length === 0) throw new HttpError(409, `The project name "${name}" is already taken.`);
  const project = created[0] as typeof projects.$inferSelect;
  return c.json(
    { project: { id: project.id, name: project.name, createdAt: project.createdAt, productionUrl: null } },
    201,
  );
});

// Let the workflows of a GitHub repository deploy to this project without a
// stored token. This grants that repository access to this project only; it
// claims nothing about who owns the repository.
projectRoutes.post("/:name/repositories", async (c) => {
  const project = await findProject(c);
  const body = (await c.req.json().catch(() => null)) as { repo?: unknown } | null;
  const repo = normalizeGitRepo(body?.repo);
  if (!repo) throw new HttpError(400, 'Give the repository as "owner/name".');
  const branch = (body as { productionBranch?: unknown }).productionBranch;
  let productionBranch: string | null = null;
  if (branch !== undefined && branch !== null && branch !== "") {
    if (typeof branch !== "string" || !isGitRef(branch) || branch.startsWith("refs/")) {
      throw new HttpError(400, 'productionBranch must be a branch name such as "main".');
    }
    productionBranch = branch;
  }
  const createdAt = Date.now();
  // Connecting again updates the branch rule and forgets the pinned id, which
  // is how a deliberately replaced repository is accepted.
  await c
    .get("db")
    .insert(projectRepositories)
    .values({ projectId: project.id, repo, teamId: project.teamId, createdAt, productionBranch })
    .onConflictDoUpdate({
      target: [projectRepositories.projectId, projectRepositories.repo],
      set: { productionBranch, repoId: null },
    });
  // Tokens issued under the previous rule stop working now.
  await c
    .get("db")
    .delete(apiTokens)
    .where(and(eq(apiTokens.scopeProjectId, project.id), eq(apiTokens.scopeRepo, repo)));
  return c.json({ repository: { repo, productionBranch } }, 201);
});

projectRoutes.delete("/:name/repositories", async (c) => {
  const project = await findProject(c);
  const repo = normalizeGitRepo(c.req.query("repo"));
  if (!repo) throw new HttpError(400, 'Give the repository as "?repo=owner/name".');
  const db = c.get("db");
  const removed = await db
    .delete(projectRepositories)
    .where(and(eq(projectRepositories.projectId, project.id), eq(projectRepositories.repo, repo)))
    .returning();
  if (removed.length === 0) throw new HttpError(404, "That repository is not connected to this project.");
  // Tokens already issued to its workflows stop working now, not in fifteen minutes.
  await db.delete(apiTokens).where(and(eq(apiTokens.scopeProjectId, project.id), eq(apiTokens.scopeRepo, repo)));
  return c.json({ ok: true });
});

// Remove a project with everything that serves it. Stop serving first, then
// delete the rows; the project's name becomes free again.
projectRoutes.delete("/:name", async (c) => {
  const project = await findProject(c);
  const db = c.get("db");
  const [deploymentRows, domainRows] = await Promise.all([
    db.query.deployments.findMany({ where: eq(deployments.projectId, project.id) }),
    db.query.domains.findMany({ where: eq(domains.projectId, project.id) }),
  ]);
  const deploy = c.env.DEPLOY_DOMAIN?.trim().toLowerCase();
  const remove = async (keys: string[]) => {
    for (const group of chunk(keys, 25)) await Promise.all(group.map((key) => c.env.ROUTES.delete(key)));
  };
  // Hostnames first, so nothing points at a deployment that is going away.
  await remove([
    ...(deploy ? [hostKey(`${project.name}.${deploy}`)] : []),
    ...domainRows.map((row) => hostKey(row.hostname)),
    ...deploymentRows.map((row) => hostKey(row.hostname)),
  ]);
  // Each deployment stops being counted as a user of its files as its row
  // goes, which needs its file list: rows first, file lists after.
  for (const row of deploymentRows) await deleteDeploymentRow(c.env, row);
  if (deploymentRows.length > 0) {
    await remove(deploymentRows.map((row) => manifestKey(row.id)));
    await c.env.BUCKET.delete(deploymentRows.map((row) => pendingManifestKey(row.id)));
  }
  await db.delete(apiTokens).where(eq(apiTokens.scopeProjectId, project.id));
  // Deployments, domains and connected repositories go with the project (ON DELETE CASCADE).
  await db.delete(projects).where(eq(projects.id, project.id));
  return c.json({ ok: true });
});

projectRoutes.get("/:name/domains", async (c) => {
  const project = await findProject(c);
  const rows = await c.get("db").query.domains.findMany({
    where: eq(domains.projectId, project.id),
    orderBy: domains.hostname,
  });
  return c.json({ domains: rows.map((row) => ({ hostname: row.hostname, createdAt: row.createdAt })) });
});

// Serve a project's production deployment on a hostname of the owner's own.
// This records the hostname; whoever runs the install must also route it to
// the Worker (see the self-hosting guide).
projectRoutes.post("/:name/domains", async (c) => {
  const project = await findProject(c);
  const body = (await c.req.json().catch(() => null)) as { hostname?: unknown } | null;
  const hostname = typeof body?.hostname === "string" ? body.hostname.trim().toLowerCase().replace(/\.$/, "") : "";
  const problem = validateCustomDomain(hostname);
  if (problem) throw new HttpError(400, problem);

  const control = c.env.CONTROL_HOST?.trim().toLowerCase();
  const deploy = c.env.DEPLOY_DOMAIN?.trim().toLowerCase();
  if (hostname === control) throw new HttpError(400, "That is the address of this Virga dashboard.");
  // Names under the deploy domain belong to projects and deployments.
  if (deploy && hostname.endsWith(`.${deploy}`)) {
    throw new HttpError(400, `Addresses under ${deploy} are assigned by project name and cannot be added as domains.`);
  }

  const db = c.get("db");
  const { teamId } = c.get("principal");
  await db
    .insert(domains)
    .values({ hostname, projectId: project.id, teamId, createdAt: Date.now() })
    .onConflictDoNothing();
  const row = await db.query.domains.findFirst({ where: eq(domains.hostname, hostname) });
  if (!row || row.teamId !== teamId || row.projectId !== project.id) {
    throw new HttpError(409, `The domain ${hostname} is already in use.`);
  }
  if (project.productionDeploymentId) {
    const record = hostRecord(project, project.productionDeploymentId, true);
    await c.env.ROUTES.put(hostKey(hostname), JSON.stringify(record));
  }
  return c.json({ domain: { hostname: row.hostname, createdAt: row.createdAt } }, 201);
});

projectRoutes.delete("/:name/domains/:hostname", async (c) => {
  const project = await findProject(c);
  const hostname = c.req.param("hostname").toLowerCase();
  const db = c.get("db");
  const row = await db.query.domains.findFirst({
    where: and(eq(domains.hostname, hostname), eq(domains.projectId, project.id)),
  });
  if (!row) throw new HttpError(404, "That domain is not on this project.");
  // Stop serving first, then forget it.
  await c.env.ROUTES.delete(hostKey(hostname));
  await db.delete(domains).where(eq(domains.hostname, hostname));
  return c.json({ ok: true });
});

projectRoutes.get("/", async (c) => {
  const rows = await c.get("db").query.projects.findMany({
    where: eq(projects.teamId, c.get("principal").teamId),
    orderBy: desc(projects.createdAt),
  });
  const domain = c.env.DEPLOY_DOMAIN?.trim().toLowerCase();
  return c.json({
    projects: rows.map((p) => ({
      id: p.id,
      name: p.name,
      createdAt: p.createdAt,
      productionUrl: p.productionDeploymentId && domain ? urlFor(c, `${p.name}.${domain}`) : null,
    })),
  });
});

projectRoutes.get("/:name", async (c) => {
  const db = c.get("db");
  const project = await findProject(c);
  const rows = await db.query.deployments.findMany({
    where: eq(deployments.projectId, project.id),
    orderBy: desc(deployments.createdAt),
    limit: 50,
  });
  const domain = c.env.DEPLOY_DOMAIN?.trim().toLowerCase();
  return c.json({
    project: {
      id: project.id,
      name: project.name,
      createdAt: project.createdAt,
      productionDeploymentId: project.productionDeploymentId,
      productionUrl: project.productionDeploymentId && domain ? urlFor(c, `${project.name}.${domain}`) : null,
      /** Password protection: "off", "previews" or "all". */
      protection: project.protectionMode ?? "off",
      /** Previews older than this many days are removed. Null keeps them. */
      previewRetentionDays: project.previewRetentionDays,
    },
    deployments: rows.map((d) => present(c, d, project)),
    domains: (
      await db.query.domains.findMany({ where: eq(domains.projectId, project.id), orderBy: domains.hostname })
    ).map((row) => ({ hostname: row.hostname, createdAt: row.createdAt })),
    repositories: (
      await db.query.projectRepositories.findMany({
        where: eq(projectRepositories.projectId, project.id),
        orderBy: projectRepositories.repo,
      })
    ).map((row) => ({ repo: row.repo, productionBranch: row.productionBranch, createdAt: row.createdAt })),
  });
});

export const deploymentRoutes = new Hono<AppEnv>();

// Step 1: declare the files. Creates the project on first deploy and answers
// with the hashes the client still has to upload.
deploymentRoutes.post("/", async (c) => {
  const domain = deployDomain(c);
  const db = c.get("db");
  const { teamId } = c.get("principal");
  const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) throw new HttpError(400, "The request body must be JSON.");

  const name = body.project;
  if (typeof name !== "string") throw new HttpError(400, "project is required.");
  const nameError = validateProjectName(name);
  if (nameError) throw new HttpError(400, nameError);
  if (`${name}.${domain}` === c.env.CONTROL_HOST?.trim().toLowerCase()) {
    throw new HttpError(400, `"${name}" is reserved on this server.`);
  }

  const target = body.target ?? "preview";
  if (target !== "preview" && target !== "production") {
    throw new HttpError(400, 'target must be "preview" or "production".');
  }

  const parsed = parseManifest(body.files);
  if ("error" in parsed) throw new HttpError(400, parsed.error);
  const files: ManifestFile[] = parsed.files;
  const parsedGit = parseGitMeta(body.git);
  if ("error" in parsedGit) throw new HttpError(400, parsedGit.error);
  const git = parsedGit.git;
  const parsedRouting = parseRouting(body.routing);
  if ("error" in parsedRouting) throw new HttpError(400, parsedRouting.error);

  const principal = c.get("principal");
  // A project-scoped token never creates a project: it deploys to its own or not at all.
  if (!principal.scopeProjectId) {
    await db.insert(projects).values({ id: randomId(), teamId, name, createdAt: Date.now() }).onConflictDoNothing();
  }
  const project = await db.query.projects.findFirst({ where: eq(projects.name, name) });
  if (principal.scopeProjectId && project?.id !== principal.scopeProjectId) {
    throw new HttpError(403, "This token can only deploy to its own project.");
  }
  if (principal.scopePreviewOnly && target === "production") {
    throw new HttpError(403, "This branch may not deploy to production for this project. Deploy a preview instead.");
  }
  if (!project || project.teamId !== teamId) {
    throw new HttpError(409, `The project name "${name}" is already taken.`);
  }
  // GitHub vouched for the repository; do not let the client say otherwise.
  if (principal.scopeRepo && git && git.repo.toLowerCase() !== principal.scopeRepo) {
    throw new HttpError(400, "git.repo does not match the repository this token was issued to.");
  }

  const id = randomId(10);
  const manifest: StoredManifest = {};
  let totalSize = 0;
  for (const f of files) {
    manifest[f.path] = [f.sha256, f.size];
    totalSize += f.size;
  }
  await c.env.BUCKET.put(pendingManifestKey(id), packDeployment({ files: manifest, routing: parsedRouting.routing }));

  const row: Deployment = {
    id,
    projectId: project.id,
    teamId,
    target,
    status: "uploading",
    // Project names cannot contain "--", so a deployment hostname can never
    // be claimed as the production hostname of another project.
    hostname: `${name}--${id}.${domain}`,
    fileCount: files.length,
    totalSize,
    createdAt: Date.now(),
    readyAt: null,
    gitRepo: git?.repo ?? null,
    gitSha: git?.sha ?? null,
    gitRef: git?.ref ?? null,
    blobsCounted: false,
  };
  await db.insert(deployments).values(row);

  const hashes = [...new Set(files.map((f) => f.sha256))];
  // First keep the files nothing uses from being collected under this
  // deployment, then report which are missing: in that order, so a file is
  // never reported present and then collected before the deployment finishes.
  await touchUnused(c.env.DB, teamId, hashes);
  const missing = await findMissing(c.env.DB, teamId, hashes);
  return c.json({ deployment: present(c, row, project), missing, warnings: parsedRouting.warnings }, 201);
});

// Step 3: every file is uploaded; make the deployment reachable.
deploymentRoutes.post("/:id/finalize", async (c) => {
  const domain = deployDomain(c);
  const db = c.get("db");
  const { teamId } = c.get("principal");
  const deployment = await db.query.deployments.findFirst({
    where: and(eq(deployments.id, c.req.param("id")), eq(deployments.teamId, teamId)),
  });
  if (!deployment) throw new HttpError(404, "Deployment not found.");
  checkScope(c, deployment.projectId);
  const project = await db.query.projects.findFirst({ where: eq(projects.id, deployment.projectId) });
  if (!project) throw new HttpError(404, "Deployment not found.");
  if (deployment.status === "ready") return c.json({ deployment: present(c, deployment, project) });
  if (deployment.status !== "uploading") throw new HttpError(409, "This deployment failed and cannot be finalized.");
  // Finalizing a production deployment is what puts it live.
  if (c.get("principal").scopePreviewOnly && deployment.target === "production") {
    throw new HttpError(403, "This branch may not deploy to production for this project.");
  }

  const pending = await c.env.BUCKET.get(pendingManifestKey(deployment.id));
  if (!pending) throw new HttpError(409, "The deployment's file list is gone. Start a new deployment.");
  const stored = unpackDeployment(await pending.json());
  const manifest = stored.files;

  const hashes = [...new Set(Object.values(manifest).map(([sha256]) => sha256))];
  const missing = await findMissing(c.env.DB, teamId, hashes);
  if (missing.length > 0) {
    throw new HttpError(409, `${missing.length} file(s) have not been uploaded yet.`, {
      missing: missing.slice(0, 100),
    });
  }

  // Count this deployment as a user of its files before it can be reached.
  // The count fails as a whole if a file has gone since the check above.
  if (!deployment.blobsCounted) {
    try {
      await countDeployment(c.env.DB, teamId, deployment.id, hashes, { verify: true });
    } catch (e) {
      const gone = await findMissing(c.env.DB, teamId, hashes);
      if (gone.length === 0) throw e;
      throw new HttpError(409, `${gone.length} file(s) have not been uploaded yet.`, { missing: gone.slice(0, 100) });
    }
  }

  // Manifest first, hostnames second: a hostname must never point at a
  // deployment whose manifest is not there yet.
  await c.env.ROUTES.put(manifestKey(deployment.id), packDeployment(stored));
  const writeHostnames = async (settings: typeof project) => {
    await c.env.ROUTES.put(hostKey(deployment.hostname), JSON.stringify(hostRecord(settings, deployment.id, false)));
    if (deployment.target !== "production") return;
    const production = hostRecord(settings, deployment.id, true);
    await c.env.ROUTES.put(hostKey(`${project.name}.${domain}`), JSON.stringify(production));
    await pointDomains(c, project.id, production);
  };
  await writeHostnames(project);

  const readyAt = Date.now();
  if (deployment.target === "production") {
    await db.update(projects).set({ productionDeploymentId: deployment.id }).where(eq(projects.id, project.id));
  }
  await db.update(deployments).set({ status: "ready", readyAt }).where(eq(deployments.id, deployment.id));
  // Password protection may have been switched on while this ran. A change
  // made before this point did not see this deployment as ready and so did
  // not cover it; one made after it will. Check, so neither leaves it open.
  const settings = await db.query.projects.findFirst({ where: eq(projects.id, project.id) });
  if (settings && protectionDiffers(settings, project)) await writeHostnames(settings);
  await c.env.BUCKET.delete(pendingManifestKey(deployment.id));

  const productionDeploymentId = deployment.target === "production" ? deployment.id : project.productionDeploymentId;
  return c.json({
    deployment: present(c, { ...deployment, status: "ready", readyAt }, { name: project.name, productionDeploymentId }),
  });
});

deploymentRoutes.get("/:id", async (c) => {
  const db = c.get("db");
  const deployment = await db.query.deployments.findFirst({
    where: and(eq(deployments.id, c.req.param("id")), eq(deployments.teamId, c.get("principal").teamId)),
  });
  if (!deployment) throw new HttpError(404, "Deployment not found.");
  checkScope(c, deployment.projectId);
  const project = await db.query.projects.findFirst({ where: eq(projects.id, deployment.projectId) });
  if (!project) throw new HttpError(404, "Deployment not found.");
  return c.json({ deployment: present(c, deployment, project) });
});

// Point the project's production hostname at an existing deployment. This is
// both "promote a preview" and "roll back to an earlier deployment": no files
// move, only the hostname record changes.
// Remove one deployment. The one production serves cannot be removed:
// promote another first, so a site never goes dark by accident.
deploymentRoutes.delete("/:id", async (c) => {
  const db = c.get("db");
  const { teamId } = c.get("principal");
  const deployment = await db.query.deployments.findFirst({
    where: and(eq(deployments.id, c.req.param("id")), eq(deployments.teamId, teamId)),
  });
  if (!deployment) throw new HttpError(404, "Deployment not found.");
  checkScope(c, deployment.projectId);
  const project = await db.query.projects.findFirst({ where: eq(projects.id, deployment.projectId) });
  if (project?.productionDeploymentId === deployment.id) {
    throw new HttpError(409, "This is the production deployment. Promote another deployment first.");
  }
  // Stop serving, then delete the row (which needs the file list), then the file list.
  await c.env.ROUTES.delete(hostKey(deployment.hostname));
  await deleteDeploymentRow(c.env, deployment);
  await c.env.ROUTES.delete(manifestKey(deployment.id));
  await c.env.BUCKET.delete(pendingManifestKey(deployment.id));
  return c.json({ ok: true });
});

deploymentRoutes.post("/:id/promote", async (c) => {
  const domain = deployDomain(c);
  const db = c.get("db");
  const { teamId } = c.get("principal");
  const deployment = await db.query.deployments.findFirst({
    where: and(eq(deployments.id, c.req.param("id")), eq(deployments.teamId, teamId)),
  });
  if (!deployment) throw new HttpError(404, "Deployment not found.");
  checkScope(c, deployment.projectId);
  const project = await db.query.projects.findFirst({ where: eq(projects.id, deployment.projectId) });
  if (!project) throw new HttpError(404, "Deployment not found.");
  if (deployment.status !== "ready") {
    throw new HttpError(409, "Only a ready deployment can be promoted to production.");
  }

  const point = async (settings: typeof project) => {
    const record = hostRecord(settings, deployment.id, true);
    await c.env.ROUTES.put(hostKey(`${project.name}.${domain}`), JSON.stringify(record));
    await pointDomains(c, project.id, record);
  };
  await point(project);
  await db.update(projects).set({ productionDeploymentId: deployment.id }).where(eq(projects.id, project.id));
  // As in finalize: do not let a protection change made meanwhile be lost.
  const settings = await db.query.projects.findFirst({ where: eq(projects.id, project.id) });
  if (settings && protectionDiffers(settings, project)) await point(settings);
  return c.json({
    deployment: present(c, deployment, { name: project.name, productionDeploymentId: deployment.id }),
  });
});

// How long the project keeps its preview deployments. The hourly clean-up
// does the removing (see collectGarbage).
projectRoutes.put("/:name/retention", async (c) => {
  const project = await findProject(c);
  const body = (await c.req.json().catch(() => null)) as { previewDays?: unknown } | null;
  const days = body?.previewDays;
  if (days !== null && (typeof days !== "number" || !Number.isInteger(days) || days < 1 || days > MAX_RETENTION_DAYS)) {
    throw new HttpError(
      400,
      `previewDays must be a whole number from 1 to ${MAX_RETENTION_DAYS}, or null to keep previews.`,
    );
  }
  await c.get("db").update(projects).set({ previewRetentionDays: days }).where(eq(projects.id, project.id));
  return c.json({ retention: { previewDays: days } });
});

addEnvRoutes(projectRoutes, findProject);
addProtectionRoutes(projectRoutes, findProject);

export const blobRoutes = new Hono<AppEnv>();

// Step 2: upload one file, addressed by its hash. The server checks the hash
// itself and stores the blob under the caller's team only.
blobRoutes.put("/:sha256", async (c) => {
  const sha256 = c.req.param("sha256");
  if (!isSha256(sha256)) throw new HttpError(400, "The blob address must be a lowercase hex sha256.");
  const { teamId } = c.get("principal");

  const declared = Number(c.req.header("content-length"));
  if (!Number.isInteger(declared) || declared < 0) throw new HttpError(411, "Content-Length is required.");
  if (declared > MAX_FILE_SIZE_BYTES) throw new HttpError(413, "The file is too large.");

  const body = await c.req.arrayBuffer();
  if (body.byteLength > MAX_FILE_SIZE_BYTES) throw new HttpError(413, "The file is too large.");
  if ((await sha256Hex(body)) !== sha256) throw new HttpError(400, "The uploaded bytes do not match the sha256.");

  if (!(await storeBlob(c.env, c.get("db"), teamId, sha256, body))) {
    c.header("retry-after", "5");
    throw new HttpError(503, "This file is being cleaned up on the server. Try again in a few seconds.");
  }
  return c.json({ ok: true }, 201);
});
