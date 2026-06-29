import { describe, expect, it } from "vitest";
import { parseMarkdownHeadings, slugifyHeading } from "./headings";

describe("parseMarkdownHeadings", () => {
  it("extracts ATX headings with their level", () => {
    const headings = parseMarkdownHeadings("# Title\n\n## Section\n### Sub");

    expect(headings).toEqual([
      { level: 1, text: "Title", slug: "title" },
      { level: 2, text: "Section", slug: "section" },
      { level: 3, text: "Sub", slug: "sub" },
    ]);
  });

  it("ignores hashes inside fenced code blocks", () => {
    const headings = parseMarkdownHeadings(
      [
        "# Real heading",
        "```ts",
        "// # not a heading",
        "const x = 1;",
        "```",
        "## After code",
      ].join("\n"),
    );

    expect(headings.map((h) => h.text)).toEqual(["Real heading", "After code"]);
  });

  it("does not close a longer fence with a shorter one of the same char", () => {
    // A 3-backtick fence must not close a 4-backtick block (CommonMark).
    const headings = parseMarkdownHeadings(
      [
        "# Before",
        "````",
        "# Inside the long fence",
        "```",
        "still inside",
        "````",
        "## After",
      ].join("\n"),
    );

    expect(headings.map((h) => h.text)).toEqual(["Before", "After"]);
  });

  it("extracts setext headings", () => {
    const headings = parseMarkdownHeadings("Title One\n===\n\nTitle Two\n---");

    expect(headings).toEqual([
      { level: 1, text: "Title One", slug: "title-one" },
      { level: 2, text: "Title Two", slug: "title-two" },
    ]);
  });

  it("strips inline markdown from heading text", () => {
    const headings = parseMarkdownHeadings("# Hello *world* and `code`");
    expect(headings[0]?.text).toBe("Hello world and code");
  });

  it("returns an empty list for prose without headings", () => {
    expect(parseMarkdownHeadings("Just some text\nwithout headings.")).toEqual([]);
  });
});

describe("slugifyHeading", () => {
  it("lowercases, drops punctuation, and joins words with dashes", () => {
    expect(slugifyHeading("Hello, World!")).toBe("hello-world");
    expect(slugifyHeading("API & Routes")).toBe("api-routes");
  });

  it("falls back to a stable id for empty/punctuation-only text", () => {
    expect(slugifyHeading("!!!")).toBe("heading");
  });
});
