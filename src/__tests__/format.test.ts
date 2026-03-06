import { describe, it, expect } from "vitest";
import { format, formatSelection, defaultConfig, containsCJK } from "../index";
import { formatFile } from "../formatter";
import type { CJKFormattingConfig } from "../types";

describe("format", () => {
  it("adds spacing between CJK and Latin", () => {
    expect(format("学习Python很有趣")).toContain("学习 Python");
    expect(format("学习Python很有趣")).toContain("Python 很有趣");
  });

  it("converts ASCII punctuation to fullwidth in CJK context", () => {
    expect(format("你好,世界.")).toBe("你好，世界。");
  });

  it("preserves punctuation in pure Latin text", () => {
    expect(format("Hello, world.")).toBe("Hello, world.");
  });

  it("normalizes fullwidth alphanumerics in CJK context", () => {
    expect(format("测试１２３ＡＢＣ结果")).toContain("123ABC");
  });

  it("converts dashes to em-dashes in CJK context", () => {
    const result = format("你好--世界");
    expect(result).toContain("——");
  });

  it("preserves code blocks", () => {
    const input = "测试`code.test`很好";
    const result = format(input);
    expect(result).toContain("`code.test`");
  });

  it("preserves fenced code blocks", () => {
    const input = "# 标题\n\n```js\nconst x = 1;\n```\n\n正文内容.";
    const result = format(input);
    expect(result).toContain("```js\nconst x = 1;\n```");
    expect(result).toContain("正文内容。");
  });

  it("preserves URLs in links", () => {
    const input = "访问[链接](https://example.com)很方便.";
    const result = format(input);
    expect(result).toContain("https://example.com");
  });

  it("handles tables without breaking structure", () => {
    const input = "| 名称 | 值 |\n| --- | --- |\n| 测试item | 100 |";
    const result = format(input);
    expect(result).toContain("|");
    expect(result).toContain("---");
  });

  it("respects config toggles", () => {
    const config: CJKFormattingConfig = {
      ...defaultConfig,
      fullwidthPunctuation: false,
      cjkEnglishSpacing: false,
    };
    expect(format("学习Python,世界.", config)).toBe("学习Python,世界.");
  });

  it("collapses excessive newlines", () => {
    expect(format("段落一\n\n\n\n段落二")).toBe("段落一\n\n段落二");
  });

  it("removes trailing spaces", () => {
    expect(format("你好   \n世界")).toBe("你好\n世界");
  });
});

describe("formatSelection", () => {
  it("formats inline text without markdown structure", () => {
    expect(formatSelection("学习Python,很有趣.", defaultConfig)).toContain("学习 Python");
  });
});

describe("containsCJK", () => {
  it("detects Chinese characters", () => {
    expect(containsCJK("你好")).toBe(true);
  });

  it("detects Japanese characters", () => {
    expect(containsCJK("こんにちは")).toBe(true);
  });

  it("detects Korean characters", () => {
    expect(containsCJK("안녕하세요")).toBe(true);
  });

  it("returns false for pure Latin", () => {
    expect(containsCJK("Hello world")).toBe(false);
  });
});

describe("smart quotes", () => {
  it("converts straight quotes to curly in CJK context", () => {
    const config: CJKFormattingConfig = {
      ...defaultConfig,
      smartQuoteConversion: true,
      quoteStyle: "curly",
      contextualQuotes: false,
    };
    const result = format('他说"你好"', config);
    expect(result).toContain("\u201c");
    expect(result).toContain("\u201d");
  });

  it("converts to corner brackets when configured", () => {
    const config: CJKFormattingConfig = {
      ...defaultConfig,
      smartQuoteConversion: true,
      quoteStyle: "curly",
      cjkCornerQuotes: true,
    };
    const result = format('他说"你好"', config);
    expect(result).toContain("「");
    expect(result).toContain("」");
  });
});

describe("protected regions", () => {
  it("preserves inline math", () => {
    const result = format("公式$E=mc^2$很重要.");
    expect(result).toContain("$E=mc^2$");
  });

  it("preserves frontmatter", () => {
    const input = "---\ntitle: 测试\n---\n\n正文内容.";
    const result = format(input);
    expect(result).toContain("---\ntitle: 测试\n---");
  });

  it("preserves wiki links", () => {
    const result = format("参考[[链接目标]]很有用.");
    expect(result).toContain("[[链接目标]]");
  });
});

describe("formatFile", () => {
  it("is an alias for formatMarkdown", () => {
    const input = "学习Python,很有趣.";
    expect(formatFile(input, defaultConfig)).toBe(format(input));
  });
});

describe("table with surrounding text", () => {
  it("formats text before and after a table", () => {
    const input = "学习Python很有趣.\n\n| 名称 | 值 |\n| --- | --- |\n| 测试item | 100 |\n\n学习Python很有趣.";
    const result = format(input);
    // Text before table is formatted
    expect(result).toContain("学习 Python");
    // Table structure preserved
    expect(result).toContain("| --- | --- |");
    // Text after table is formatted
    const parts = result.split("| 100 |");
    expect(parts[1]).toContain("学习 Python");
  });

  it("formats text only before a table", () => {
    const input = "学习Python很有趣.\n\n| 名称 | 值 |\n| --- | --- |\n| cell | 1 |";
    const result = format(input);
    expect(result).toContain("学习 Python");
    expect(result).toContain("| --- | --- |");
  });

  it("formats text only after a table", () => {
    const input = "| 名称 | 值 |\n| --- | --- |\n| cell | 1 |\n\n学习Python很有趣.";
    const result = format(input);
    expect(result).toContain("学习 Python");
  });

  it("handles blockquote-prefixed tables", () => {
    const input = "> | 名称 | 值 |\n> | --- | --- |\n> | cell | 1 |";
    const result = format(input);
    expect(result).toContain("| --- | --- |");
  });

  it("stops table body at empty line", () => {
    const input = "| 名称 | 值 |\n| --- | --- |\n| cell | 1 |\n\n这是正文.";
    const result = format(input);
    expect(result).toContain("这是正文。");
  });

  it("stops table body when pipe missing", () => {
    const input = "| 名称 | 值 |\n| --- | --- |\n| cell | 1 |\nno pipe here,测试.";
    const result = format(input);
    expect(result).toContain("no pipe here");
  });

  it("stops table body at second delimiter row", () => {
    const input = "| a | b |\n| --- | --- |\n| c | d |\n| --- | --- |";
    const result = format(input);
    expect(result).toContain("| --- | --- |");
  });

  it("handles table body row inside code block", () => {
    const input = "```\n| a | b |\n```\n\n| 名称 | 值 |\n| --- | --- |\n| cell | 1 |";
    const result = format(input);
    // Code block preserved, table detected separately
    expect(result).toContain("```\n| a | b |\n```");
    expect(result).toContain("| --- | --- |");
  });

  it("stops table body at blockquote prefix change", () => {
    const input = "> | a | b |\n> | --- | --- |\n> | c | d |\n| e | f |";
    const result = format(input);
    expect(result).toContain("> | --- | --- |");
  });

  it("stops table body at blank content line", () => {
    const input = "| a | b |\n| --- | --- |\n| c | d |\n\n| e | f |";
    const result = format(input);
    expect(result).toContain("| --- | --- |");
  });
});

describe("table detection edge cases", () => {
  it("skips table when header has different blockquote prefix than delimiter", () => {
    // Header has no prefix, delimiter has > prefix — should not detect as table
    const input = "| a | b |\n> | --- | --- |\n> | c | d |";
    const result = format(input);
    // The pipe line is treated as regular text, not a table header
    expect(result).toContain("|");
  });

  it("skips table when header line is inside a code block", () => {
    // Header line is inside fenced code block
    const input = "```\n| a | b |\n```\n| --- | --- |\n| c | d |";
    const result = format(input);
    expect(result).toContain("```");
  });

  it("skips table when header line has no pipes", () => {
    // Line before delimiter has no pipe characters
    const input = "no pipes here\n| --- | --- |\n| c | d |";
    const result = format(input);
    expect(result).toContain("no pipes here");
  });

  it("skips delimiter row at first line (no header)", () => {
    // Delimiter is the very first line — no header before it
    const input = "| --- | --- |\n| a | b |";
    const result = format(input);
    expect(result).toContain("| --- | --- |");
  });

  it("skips table body row inside protected region", () => {
    // A scenario where body row is inside a code block
    // This is contrived: code block starts mid-table
    const input = "| a | b |\n| --- | --- |\n```\n| c | d |\n```";
    const result = format(input);
    expect(result).toContain("```");
  });
});

describe("technical subspan protection", () => {
  it("preserves periods in URLs", () => {
    const result = format("访问https://example.com很方便.");
    expect(result).toContain("https://example.com");
  });

  it("preserves periods in versions", () => {
    const result = format("版本v1.2.3已发布.");
    expect(result).not.toContain("。2");
  });

  it("preserves commas in thousands", () => {
    const result = format("总共1,000,000个.");
    expect(result).toContain("1,000,000");
  });
});
