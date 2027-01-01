import { describe, expect, it } from "vitest";
import { deploymentIdFrom } from "./ids";

describe("deploymentIdFrom", () => {
  it("reads an id from a bare id, a hostname or a URL", () => {
    expect(deploymentIdFrom("k3v9x0q2ab")).toBe("k3v9x0q2ab");
    expect(deploymentIdFrom("my-site--k3v9x0q2ab.example.com")).toBe("k3v9x0q2ab");
    expect(deploymentIdFrom("https://my-site--k3v9x0q2ab.example.com/docs/")).toBe("k3v9x0q2ab");
    expect(deploymentIdFrom("http://my-site--k3v9x0q2ab.localhost:8787")).toBe("k3v9x0q2ab");
  });

  it("rejects things that are not deployment ids", () => {
    expect(deploymentIdFrom("")).toBeNull();
    expect(deploymentIdFrom("../../etc")).toBeNull();
    expect(deploymentIdFrom("https://")).toBeNull();
    expect(deploymentIdFrom("Not An Id")).toBeNull();
  });
});
