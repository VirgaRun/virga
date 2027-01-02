import { describe, expect, it } from "vitest";
import { linkedConfig } from "./link";

describe("linkedConfig", () => {
  it("writes a new file with just the name", () => {
    expect(linkedConfig(null, "my-site")).toEqual({ text: '{\n  "name": "my-site"\n}\n', previous: null });
    expect(linkedConfig("  \n", "my-site")?.text).toBe('{\n  "name": "my-site"\n}\n');
  });

  it("keeps everything else in the file, and puts the name first", () => {
    const before = JSON.stringify({
      outputDirectory: "dist",
      cleanUrls: true,
      redirects: [{ source: "/a", destination: "/b" }],
    });
    const result = linkedConfig(before, "my-site");
    expect(JSON.parse(result?.text ?? "")).toEqual({ name: "my-site", ...JSON.parse(before) });
    expect(Object.keys(JSON.parse(result?.text ?? ""))[0]).toBe("name");
  });

  it("reports the name it replaces, and does nothing when the name is already right", () => {
    expect(linkedConfig('{"name":"old","outputDirectory":"out"}', "new")).toEqual({
      text: '{\n  "name": "new",\n  "outputDirectory": "out"\n}\n',
      previous: "old",
    });
    expect(linkedConfig('{"name":"same"}', "same")).toBeNull();
  });

  it("leaves a file it cannot read alone", () => {
    expect(() => linkedConfig("{ not json", "x")).toThrow(/left alone/);
    expect(() => linkedConfig("[1,2]", "x")).toThrow(/left alone/);
  });
});
