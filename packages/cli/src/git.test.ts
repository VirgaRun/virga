import { describe, expect, it } from "vitest";
import { gitMetaFromEnv } from "./git";

const base = {
  GITHUB_ACTIONS: "true",
  GITHUB_REPOSITORY: "acme/site",
  GITHUB_SHA: "merge",
  GITHUB_REF_NAME: "12/merge",
};

describe("gitMetaFromEnv", () => {
  it("is empty outside GitHub Actions", () => {
    expect(gitMetaFromEnv({})).toBeUndefined();
    expect(gitMetaFromEnv({ ...base, GITHUB_ACTIONS: undefined })).toBeUndefined();
  });

  it("reads a push", () => {
    expect(gitMetaFromEnv({ ...base, GITHUB_SHA: "abc", GITHUB_REF_NAME: "main" })).toEqual({
      repo: "acme/site",
      sha: "abc",
      ref: "main",
    });
  });

  it("prefers the pull request's own commit and branch", () => {
    expect(gitMetaFromEnv({ ...base, VIRGA_GIT_SHA: "head", GITHUB_HEAD_REF: "feat/x" })).toEqual({
      repo: "acme/site",
      sha: "head",
      ref: "feat/x",
    });
  });
});
