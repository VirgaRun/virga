/** Public URL of the source repository. */
export const REPO_URL = "https://github.com/VirgaRun/virga";

/**
 * Cloudflare's one-click "Deploy to Cloudflare" link. It points at the
 * `install` branch, a built and self-contained copy of the platform that a
 * workflow publishes on every merge: Cloudflare copies one directory into a
 * new repository and builds it there, which a directory of the monorepo does
 * not survive. Run against a live account on 2027-01-02.
 */
export const DEPLOY_BUTTON_URL = `https://deploy.workers.cloudflare.com/?url=${REPO_URL}/tree/install`;

export const DOCS_NAV = [
  { href: "/docs/", label: "Introduction" },
  { href: "/docs/self-hosting/", label: "Self-hosting" },
  { href: "/docs/agent-setup/", label: "Set up with an AI agent" },
  { href: "/docs/mcp/", label: "Use from an AI agent (MCP)" },
  { href: "/docs/cli/", label: "CLI" },
  { href: "/docs/frameworks/", label: "Frameworks" },
  { href: "/docs/password-protection/", label: "Password protection" },
  { href: "/docs/deploy-from-github/", label: "Deploy from GitHub" },
  { href: "/docs/migrate-from-vercel/", label: "Migrate from Vercel" },
  { href: "/docs/api/", label: "HTTP API" },
  { href: "/docs/architecture/", label: "Architecture" },
  { href: "/docs/roadmap/", label: "Roadmap" },
];
