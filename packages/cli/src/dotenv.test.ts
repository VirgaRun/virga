import { parse } from "dotenv";
import { describe, expect, it } from "vitest";
import { DOTENV_HEADER, formatDotenv, quoteDotenvValue } from "./dotenv";

describe("the file env pull writes", () => {
  const values: Record<string, string> = {
    PLAIN: "abc123",
    URL: "https://example.com/path?a=1&b=2",
    EMPTY: "",
    SPACES: "  two words  ",
    HASH: "before # after",
    EQUALS: "a=b=c",
    DOUBLE: 'say "hi"',
    SINGLE: "it's",
    BOTH: `"it's"`,
    MULTILINE: "line one\nline two\n\nline four",
    PEM: "-----BEGIN KEY-----\nabc/def+ghi=\n-----END KEY-----\n",
    LITERAL_BACKSLASH_N: "C:\\new\\reports",
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the literal text is the point
    DOLLAR: "cost is $5 and ${NOT_A_VAR}",
    JSON: '{"a":[1,2,{"b":"c"}]}',
    UNICODE: "naïve ☂ 日本語",
    BACKTICK: "a `code` word",
  };

  it("is read back by dotenv exactly as stored", () => {
    const { text, skipped } = formatDotenv(Object.entries(values).map(([key, value]) => ({ key, value })));
    expect(skipped).toEqual([]);
    expect(text.startsWith(`${DOTENV_HEADER}\n`)).toBe(true);
    expect(parse(text)).toEqual(values);
  });

  it("leaves simple values unquoted", () => {
    expect(quoteDotenvValue("abc-123_./:@+,")).toBe("abc-123_./:@+,");
    expect(quoteDotenvValue("two words")).toBe('"two words"');
  });

  it("reports a value it cannot write rather than writing it wrong", () => {
    const { text, skipped } = formatDotenv([
      { key: "OK", value: "fine" },
      { key: "EVERY_QUOTE", value: `"'\`` },
      { key: "CARRIAGE_RETURN", value: "a\r\nb" },
    ]);
    expect(skipped).toEqual(["EVERY_QUOTE", "CARRIAGE_RETURN"]);
    expect(parse(text)).toEqual({ OK: "fine" });
  });
});
