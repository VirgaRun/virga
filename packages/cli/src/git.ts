import type { GitMeta } from "@virga/config";

/**
 * Git details of the commit being deployed, when the CLI runs in GitHub
 * Actions. `VIRGA_GIT_SHA` overrides `GITHUB_SHA`, which on pull requests is a
 * temporary merge commit rather than the commit that was pushed.
 */
export function gitMetaFromEnv(env: Record<string, string | undefined>): GitMeta | undefined {
  if (env.GITHUB_ACTIONS !== "true") return undefined;
  const repo = env.GITHUB_REPOSITORY;
  const sha = env.VIRGA_GIT_SHA || env.GITHUB_SHA;
  const ref = env.GITHUB_HEAD_REF || env.GITHUB_REF_NAME;
  if (!repo || !sha || !ref) return undefined;
  return { repo, sha, ref };
}
