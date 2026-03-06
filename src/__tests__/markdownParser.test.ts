import { describe, it, expect } from "vitest";
import { findProtectedRegions, extractFormattableSegments, reconstructText } from "../markdownParser";

describe("findProtectedRegions", () => {
  it("detects frontmatter", () => {
    const regions = findProtectedRegions("---\ntitle: test\n---\ncontent");
    expect(regions.some(r => r.type === "frontmatter")).toBe(true);
  });

  it("ignores frontmatter not at start", () => {
    const regions = findProtectedRegions("text\n---\ntitle: test\n---");
    expect(regions.some(r => r.type === "frontmatter")).toBe(false);
  });

  it("detects fenced code blocks with backticks", () => {
    const regions = findProtectedRegions("```js\ncode\n```");
    expect(regions.some(r => r.type === "fenced_code")).toBe(true);
  });

  it("detects fenced code blocks with tildes", () => {
    const regions = findProtectedRegions("~~~\ncode\n~~~");
    expect(regions.some(r => r.type === "fenced_code")).toBe(true);
  });

  it("detects inline code", () => {
    const regions = findProtectedRegions("text `code` text");
    const inline = regions.find(r => r.type === "inline_code");
    expect(inline).toBeDefined();
    expect(inline!.start).toBe(5);
  });

  it("detects double-backtick inline code", () => {
    const regions = findProtectedRegions("text ``code ` here`` text");
    expect(regions.some(r => r.type === "inline_code")).toBe(true);
  });

  it("inline code inside fenced block is not double-detected", () => {
    const text = "```\n`inline`\n```";
    const regions = findProtectedRegions(text);
    const inlineRegions = regions.filter(r => r.type === "inline_code");
    expect(inlineRegions.length).toBe(0);
  });

  it("detects images", () => {
    const regions = findProtectedRegions("![alt](image.png)");
    expect(regions.some(r => r.type === "image")).toBe(true);
  });

  it("detects link URLs (not text)", () => {
    const text = "[显示文本](https://example.com)";
    const regions = findProtectedRegions(text);
    const linkUrl = regions.find(r => r.type === "link_url");
    expect(linkUrl).toBeDefined();
    // The display text is NOT protected
    const protected_text = text.slice(linkUrl!.start, linkUrl!.end);
    expect(protected_text).toContain("https://example.com");
  });

  it("detects HTML tags", () => {
    const regions = findProtectedRegions("text <div class='x'>content</div> text");
    const htmlTags = regions.filter(r => r.type === "html_tag");
    expect(htmlTags.length).toBe(2); // opening + closing
  });

  it("detects wiki links", () => {
    const regions = findProtectedRegions("text [[target]] text");
    expect(regions.some(r => r.type === "wiki_link")).toBe(true);
  });

  it("detects wiki links with display text", () => {
    const regions = findProtectedRegions("text [[target|display]] text");
    expect(regions.some(r => r.type === "wiki_link")).toBe(true);
  });

  it("detects footnote definitions", () => {
    const regions = findProtectedRegions("[^1]: footnote content");
    expect(regions.some(r => r.type === "footnote_def")).toBe(true);
  });

  it("detects footnote references", () => {
    const regions = findProtectedRegions("text[^1] more");
    expect(regions.some(r => r.type === "footnote_ref")).toBe(true);
  });

  it("detects math blocks", () => {
    const regions = findProtectedRegions("$$\nx^2\n$$");
    expect(regions.some(r => r.type === "math_block")).toBe(true);
  });

  it("detects inline math", () => {
    const regions = findProtectedRegions("text $E=mc^2$ text");
    expect(regions.some(r => r.type === "math_inline")).toBe(true);
  });

  it("does not detect $$ as inline math", () => {
    const regions = findProtectedRegions("$$x^2$$");
    const inlineMath = regions.filter(r => r.type === "math_inline");
    expect(inlineMath.length).toBe(0);
  });

  it("detects thematic breaks", () => {
    const regions = findProtectedRegions("text\n\n---\n\nmore");
    expect(regions.some(r => r.type === "thematic_break")).toBe(true);
  });

  it("detects asterisk thematic breaks", () => {
    const regions = findProtectedRegions("text\n\n***\n\nmore");
    expect(regions.some(r => r.type === "thematic_break")).toBe(true);
  });

  it("detects underscore thematic breaks", () => {
    const regions = findProtectedRegions("text\n\n___\n\nmore");
    expect(regions.some(r => r.type === "thematic_break")).toBe(true);
  });

  it("detects indented code blocks", () => {
    const text = "paragraph\n\n    code line 1\n    code line 2\n\nparagraph";
    const regions = findProtectedRegions(text);
    expect(regions.some(r => r.type === "indented_code")).toBe(true);
  });

  it("does not detect list continuation as indented code", () => {
    const text = "- list item\n    continuation";
    const regions = findProtectedRegions(text);
    expect(regions.some(r => r.type === "indented_code")).toBe(false);
  });

  it("handles indented code at end of file", () => {
    const text = "paragraph\n\n    code line";
    const regions = findProtectedRegions(text);
    expect(regions.some(r => r.type === "indented_code")).toBe(true);
  });

  it("does not detect image inside fenced code block", () => {
    const text = "```\n![alt](url)\n```";
    const regions = findProtectedRegions(text);
    expect(regions.some(r => r.type === "image")).toBe(false);
  });

  it("does not detect HTML tags inside fenced code block", () => {
    const text = "```\n<div>content</div>\n```";
    const regions = findProtectedRegions(text);
    expect(regions.some(r => r.type === "html_tag")).toBe(false);
  });

  it("does not detect wiki links inside fenced code block", () => {
    const text = "```\n[[target]]\n```";
    const regions = findProtectedRegions(text);
    expect(regions.some(r => r.type === "wiki_link")).toBe(false);
  });

  it("does not detect footnote defs inside fenced code block", () => {
    const text = "```\n[^1]: definition\n```";
    const regions = findProtectedRegions(text);
    expect(regions.some(r => r.type === "footnote_def")).toBe(false);
  });

  it("does not detect footnote refs inside inline code", () => {
    const text = "`[^1]` text";
    const regions = findProtectedRegions(text);
    expect(regions.some(r => r.type === "footnote_ref")).toBe(false);
  });

  it("does not detect math blocks inside fenced code block", () => {
    const text = "```\n$$x^2$$\n```";
    const regions = findProtectedRegions(text);
    expect(regions.some(r => r.type === "math_block")).toBe(false);
  });

  it("does not detect inline math inside fenced code block", () => {
    const text = "```\n$x^2$\n```";
    const regions = findProtectedRegions(text);
    expect(regions.some(r => r.type === "math_inline")).toBe(false);
  });

  it("does not detect link URL inside fenced code block", () => {
    const text = "```\n[text](url)\n```";
    const regions = findProtectedRegions(text);
    expect(regions.some(r => r.type === "link_url")).toBe(false);
  });

  it("sorts regions by start position", () => {
    const text = "`a` text `b`";
    const regions = findProtectedRegions(text);
    for (let i = 1; i < regions.length; i++) {
      expect(regions[i].start).toBeGreaterThanOrEqual(regions[i - 1].start);
    }
  });
});

describe("extractFormattableSegments", () => {
  it("returns full text when no protected regions", () => {
    const segments = extractFormattableSegments("hello world", []);
    expect(segments.length).toBe(1);
    expect(segments[0].text).toBe("hello world");
  });

  it("extracts gaps between protected regions", () => {
    const text = "before `code` after";
    const regions = findProtectedRegions(text);
    const segments = extractFormattableSegments(text, regions);
    expect(segments.some(s => s.text === "before ")).toBe(true);
    expect(segments.some(s => s.text === " after")).toBe(true);
  });

  it("handles text after last region", () => {
    const text = "`code` trailing";
    const regions = findProtectedRegions(text);
    const segments = extractFormattableSegments(text, regions);
    expect(segments.some(s => s.text === " trailing")).toBe(true);
  });
});

describe("reconstructText", () => {
  it("reassembles text correctly", () => {
    const original = "before `code` after";
    const regions = findProtectedRegions(original);
    const segments = extractFormattableSegments(original, regions);
    // Modify a segment
    const modified = segments.map(s => ({
      ...s,
      text: s.text.toUpperCase(),
    }));
    const result = reconstructText(original, modified, regions);
    expect(result).toContain("BEFORE ");
    expect(result).toContain("`code`");
    expect(result).toContain(" AFTER");
  });

  it("handles empty text", () => {
    expect(reconstructText("", [], [])).toBe("");
  });
});
