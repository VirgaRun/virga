/** Public URL of the source repository. */
export const REPO_URL = "https://github.com/VirgaRun/virga";

/**
 * Cloudflare's one-click "Deploy to Cloudflare" link. Left empty, which hides
 * the button, until the flow has been verified against a live account. When it
 * has: `https://deploy.workers.cloudflare.com/?url=${REPO_URL}/tree/main/apps/platform`
 */
export const DEPLOY_BUTTON_URL = "";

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
