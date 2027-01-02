import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

// All timestamps are Unix milliseconds.

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  githubId: integer("github_id").unique(),
  login: text("login").notNull(),
  name: text("name"),
  avatarUrl: text("avatar_url"),
  createdAt: integer("created_at").notNull(),
});

export const sessions = sqliteTable(
  "sessions",
  {
    /** SHA-256 of the session cookie value; the raw value is never stored. */
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const teams = sqliteTable("teams", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const teamMembers = sqliteTable(
  "team_members",
  {
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["owner", "member"] }).notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.teamId, t.userId] }), index("team_members_user_idx").on(t.userId)],
);

export const apiTokens = sqliteTable(
  "api_tokens",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    /** SHA-256 of the token; the raw token is shown once and never stored. */
    tokenHash: text("token_hash").notNull().unique(),
    createdAt: integer("created_at").notNull(),
    lastUsedAt: integer("last_used_at"),
    /** Set for short-lived tokens; the token stops working after this time. */
    expiresAt: integer("expires_at"),
    /** Set for tokens that may only deploy to one project. */
    scopeProjectId: text("scope_project_id").references(() => projects.id, { onDelete: "cascade" }),
    /** The repository a scoped token was issued to, as verified by GitHub. */
    scopeRepo: text("scope_repo"),
    /** Set when a scoped token may create preview deployments only. */
    scopePreviewOnly: integer("scope_preview_only", { mode: "boolean" }),
  },
  (t) => [index("api_tokens_team_idx").on(t.teamId)],
);

export const projects = sqliteTable(
  "projects",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    /** Also the DNS label of the project, so unique across all teams. */
    name: text("name").notNull().unique(),
    productionDeploymentId: text("production_deployment_id"),
    /** Password protection: null (off), "previews" or "all". */
    protectionMode: text("protection_mode"),
    /** The stored password as JSON (salt, derived key, work factor). Never the password. */
    protection: text("protection"),
    /** Remove preview deployments older than this many days. Null keeps them for good. */
    previewRetentionDays: integer("preview_retention_days"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [index("projects_team_idx").on(t.teamId)],
);

/** A project's environment variables, one row per name and target. */
export const envVars = sqliteTable(
  "env_vars",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    target: text("target", { enum: ["production", "preview", "development"] }).notNull(),
    /** Encrypted with the server's VIRGA_ENV_KEY; never the plain value. */
    value: text("value").notNull(),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [uniqueIndex("env_vars_slot_idx").on(t.projectId, t.key, t.target)],
);

/** GitHub repositories whose workflows may deploy to a project without a stored token. */
export const projectRepositories = sqliteTable(
  "project_repositories",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    /** Lowercase `owner/name`. */
    repo: text("repo").notNull(),
    /**
     * GitHub's permanent id of the repository, recorded the first time one of
     * its workflows deploys. A name can be re-registered by someone else; the
     * id cannot, so later tokens must carry the same id.
     */
    repoId: text("repo_id"),
    /** If set, only this branch may deploy to production; other branches get previews. */
    productionBranch: text("production_branch"),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.repo] })],
);

/** Extra hostnames, owned by the site's owner, that serve a project's production deployment. */
export const domains = sqliteTable(
  "domains",
  {
    /** Lowercase hostname. Unique across the whole install. */
    hostname: text("hostname").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [index("domains_project_idx").on(t.projectId)],
);

export const deployments = sqliteTable(
  "deployments",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    target: text("target", { enum: ["preview", "production"] }).notNull(),
    status: text("status", { enum: ["uploading", "ready", "failed"] }).notNull(),
    /** The deployment's own immutable hostname. */
    hostname: text("hostname").notNull(),
    fileCount: integer("file_count").notNull(),
    totalSize: integer("total_size").notNull(),
    createdAt: integer("created_at").notNull(),
    readyAt: integer("ready_at"),
    /** Set when the deploy ran from a Git checkout, e.g. in GitHub Actions. */
    gitRepo: text("git_repo"),
    gitSha: text("git_sha"),
    gitRef: text("git_ref"),
    /** Whether this deployment is included in its files' `refs` counts. */
    blobsCounted: integer("blobs_counted", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [
    index("deployments_project_idx").on(t.projectId, t.createdAt),
    uniqueIndex("deployments_hostname_idx").on(t.hostname),
  ],
);

/**
 * Files stored in R2, content-addressed per team. A row exists only once the
 * bytes are in R2 at `blobs/<teamId>/<sha256>` and their hash was verified.
 * Blobs are never shared across teams: a team must upload the bytes itself,
 * so knowing a hash is not enough to read another team's file.
 */
export const blobs = sqliteTable(
  "blobs",
  {
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    sha256: text("sha256").notNull(),
    size: integer("size").notNull(),
    createdAt: integer("created_at").notNull(),
    /** How many counted deployments contain this file. */
    refs: integer("refs").notNull().default(0),
    /** When the count last fell to zero, or the file was last uploaded or listed unused. */
    unreferencedAt: integer("unreferenced_at"),
  },
  (t) => [primaryKey({ columns: [t.teamId, t.sha256] })],
);

/**
 * A file that has been removed from `blobs` and is being, or was just,
 * deleted from storage. While one is fresh the same file may not be uploaded.
 */
export const blobTombstones = sqliteTable(
  "blob_tombstones",
  {
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    sha256: text("sha256").notNull(),
    createdAt: integer("created_at").notNull(),
    /** When the object was deleted from storage; null until then. */
    r2DeletedAt: integer("r2_deleted_at"),
  },
  (t) => [primaryKey({ columns: [t.teamId, t.sha256] })],
);
