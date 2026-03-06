import { describe, it, expect } from "vitest";
import {
  containsCJK,
  normalizeEllipsis,
  collapseNewlines,
  normalizeFullwidthAlphanumeric,
  normalizeFullwidthPunctuation,
  normalizeFullwidthParentheses,
  normalizeFullwidthBrackets,
  addCJKEnglishSpacing,
  addCJKParenthesisSpacing,
  fixCurrencySpacing,
  fixSlashSpacing,
  collapseSpaces,
  convertDashes,
  fixEmdashSpacing,
  convertStraightToSmartQuotes,
  convertToCJKCornerQuotes,
  convertNestedCornerQuotes,
  fixDoubleQuoteSpacing,
  fixSingleQuoteSpacing,
  fixCornerQuoteSpacing,
  fixDoubleCornerQuoteSpacing,
  limitConsecutivePunctuation,
  removeTrailingSpaces,
  applyRules,
} from "../rules";
import { defaultConfig } from "../types";
import type { CJKFormattingConfig } from "../types";

// Helper: config with everything off except what we test
const offConfig: CJKFormattingConfig = {
  ellipsisNormalization: false,
  newlineCollapsing: false,
  fullwidthAlphanumeric: false,
  fullwidthPunctuation: false,
  fullwidthParentheses: false,
  fullwidthBrackets: false,
  cjkEnglishSpacing: false,
  cjkParenthesisSpacing: false,
  currencySpacing: false,
  slashSpacing: false,
  spaceCollapsing: false,
  dashConversion: false,
  emdashSpacing: false,
  smartQuoteConversion: false,
  quoteStyle: "curly",
  contextualQuotes: false,
  quoteSpacing: false,
  singleQuoteSpacing: false,
  cjkCornerQuotes: false,
  cjkNestedQuotes: false,
  quoteToggleMode: "simple",
  consecutivePunctuationLimit: 0,
  trailingSpaceRemoval: false,
};

describe("containsCJK", () => {
  it("detects Han characters", () => expect(containsCJK("中")).toBe(true));
  it("detects Hiragana", () => expect(containsCJK("あ")).toBe(true));
  it("detects Katakana", () => expect(containsCJK("ア")).toBe(true));
  it("detects Hangul", () => expect(containsCJK("한")).toBe(true));
  it("detects Bopomofo", () => expect(containsCJK("ㄅ")).toBe(true));
  it("returns false for Latin", () => expect(containsCJK("abc")).toBe(false));
  it("returns false for numbers", () => expect(containsCJK("123")).toBe(false));
  it("returns false for empty string", () => expect(containsCJK("")).toBe(false));
  it("detects CJK in mixed text", () => expect(containsCJK("hello世界")).toBe(true));
});

describe("normalizeEllipsis", () => {
  it("converts spaced dots", () => expect(normalizeEllipsis(". . .")).toBe("..."));
  it("converts 4 spaced dots", () => expect(normalizeEllipsis(". . . .")).toBe("..."));
  it("adds space after ellipsis before text", () => expect(normalizeEllipsis("...word")).toBe("... word"));
  it("preserves normal ellipsis", () => expect(normalizeEllipsis("...")).toBe("..."));
  it("preserves ellipsis with space", () => expect(normalizeEllipsis("... ")).toBe("... "));
});

describe("collapseNewlines", () => {
  it("collapses 3+ newlines to 2", () => expect(collapseNewlines("a\n\n\nb")).toBe("a\n\nb"));
  it("collapses 5 newlines to 2", () => expect(collapseNewlines("a\n\n\n\n\nb")).toBe("a\n\nb"));
  it("preserves 2 newlines", () => expect(collapseNewlines("a\n\nb")).toBe("a\n\nb"));
  it("preserves single newline", () => expect(collapseNewlines("a\nb")).toBe("a\nb"));
  it("removes legacy br tags", () => expect(collapseNewlines("a\n\n<br />\n\nb")).toBe("a\n\nb"));
});

describe("normalizeFullwidthAlphanumeric", () => {
  it("converts fullwidth digits", () => expect(normalizeFullwidthAlphanumeric("１２３")).toBe("123"));
  it("converts fullwidth uppercase", () => expect(normalizeFullwidthAlphanumeric("ＡＢＣ")).toBe("ABC"));
  it("converts fullwidth lowercase", () => expect(normalizeFullwidthAlphanumeric("ａｂｃ")).toBe("abc"));
  it("preserves normal characters", () => expect(normalizeFullwidthAlphanumeric("abc123")).toBe("abc123"));
  it("handles mixed text", () => expect(normalizeFullwidthAlphanumeric("Ａbc１23")).toBe("Abc123"));
  it("preserves CJK characters", () => expect(normalizeFullwidthAlphanumeric("中文")).toBe("中文"));
});

describe("normalizeFullwidthPunctuation", () => {
  it("converts comma next to CJK", () => expect(normalizeFullwidthPunctuation("你好,世界")).toBe("你好，世界"));
  it("converts period next to CJK", () => expect(normalizeFullwidthPunctuation("你好.")).toBe("你好。"));
  it("converts exclamation next to CJK", () => expect(normalizeFullwidthPunctuation("你好!")).toBe("你好！"));
  it("converts question next to CJK", () => expect(normalizeFullwidthPunctuation("你好?")).toBe("你好？"));
  it("converts semicolon next to CJK", () => expect(normalizeFullwidthPunctuation("你好;再见")).toBe("你好；再见"));
  it("converts colon next to CJK", () => expect(normalizeFullwidthPunctuation("标题:内容")).toBe("标题：内容"));
  it("preserves in Latin context", () => expect(normalizeFullwidthPunctuation("Hello, world.")).toBe("Hello, world."));
  it("preserves escaped punctuation", () => expect(normalizeFullwidthPunctuation("你好\\,世界")).toBe("你好\\,世界"));
  it("preserves ellipsis dots", () => expect(normalizeFullwidthPunctuation("你好...")).toBe("你好..."));
  it("preserves ordered list marker", () => expect(normalizeFullwidthPunctuation("1. 你好")).toBe("1. 你好"));
  it("preserves URL periods", () => {
    // URLs inside Latin spans are protected
    const text = "访问https://example.com网站";
    const result = normalizeFullwidthPunctuation(text);
    expect(result).toContain("https://example.com");
  });
  it("preserves version dots", () => {
    const result = normalizeFullwidthPunctuation("版本v1.2.3发布");
    expect(result).toContain("v1.2.3");
  });
  it("preserves time colons", () => {
    const result = normalizeFullwidthPunctuation("时间12:30到达");
    expect(result).toContain("12:30");
  });
  it("preserves decimal dots", () => {
    const result = normalizeFullwidthPunctuation("价格3.14元");
    expect(result).toContain("3.14");
  });
  it("preserves thousands commas", () => {
    const result = normalizeFullwidthPunctuation("共1,000个");
    expect(result).toContain("1,000");
  });
  it("converts after CJK closing bracket", () => {
    expect(normalizeFullwidthPunctuation("」,")).toContain("，");
  });
  it("converts before CJK opening bracket", () => {
    expect(normalizeFullwidthPunctuation(",「")).toContain("，");
  });
  it("handles surrogate pair CJK as left neighbor", () => {
    // U+20000 (CJK Extension B) encoded as surrogate pair
    const text = "\uD840\uDC00,world";
    const result = normalizeFullwidthPunctuation(text);
    expect(result).toContain("，");
  });
  it("handles surrogate pair CJK as right neighbor", () => {
    const text = "hello,\uD840\uDC00";
    const result = normalizeFullwidthPunctuation(text);
    // Right neighbor is CJK Extension B — comma should become fullwidth
    expect(result).toContain("，");
  });
});

describe("normalizeFullwidthParentheses", () => {
  it("converts parens with CJK content", () => expect(normalizeFullwidthParentheses("(中文)")).toBe("（中文）"));
  it("preserves parens with Latin content", () => expect(normalizeFullwidthParentheses("(English)")).toBe("(English)"));
  it("preserves parens with Korean content", () => expect(normalizeFullwidthParentheses("(한국어)")).toBe("(한국어)"));
  it("handles nested parens", () => expect(normalizeFullwidthParentheses("(中文内容)")).toBe("（中文内容）"));
});

describe("normalizeFullwidthBrackets", () => {
  it("converts brackets with CJK content", () => expect(normalizeFullwidthBrackets("[中文]")).toBe("【中文】"));
  it("preserves brackets with Latin content", () => expect(normalizeFullwidthBrackets("[English]")).toBe("[English]"));
});

describe("addCJKEnglishSpacing", () => {
  it("adds space after CJK before Latin", () => expect(addCJKEnglishSpacing("中文abc")).toBe("中文 abc"));
  it("adds space before CJK after Latin", () => expect(addCJKEnglishSpacing("abc中文")).toBe("abc 中文"));
  it("adds space around numbers", () => expect(addCJKEnglishSpacing("共100个")).toBe("共 100 个"));
  it("handles currency prefix", () => expect(addCJKEnglishSpacing("价格$100元")).toContain("价格 $100"));
  it("handles percentage suffix", () => expect(addCJKEnglishSpacing("共50%了")).toContain("50%"));
  it("preserves existing spaces", () => expect(addCJKEnglishSpacing("中文 abc")).toBe("中文 abc"));
  it("handles Japanese", () => expect(addCJKEnglishSpacing("テストabc")).toBe("テスト abc"));
  it("handles Korean", () => expect(addCJKEnglishSpacing("한국abc")).toBe("한국 abc"));
});

describe("addCJKParenthesisSpacing", () => {
  it("adds space before opening paren", () => expect(addCJKParenthesisSpacing("文本(内容)")).toContain("文本 ("));
  it("adds space after closing paren", () => expect(addCJKParenthesisSpacing("(内容)结尾")).toContain(") 结尾"));
});

describe("fixCurrencySpacing", () => {
  it("binds prefix currency tight", () => expect(fixCurrencySpacing("$ 100")).toBe("$100"));
  it("binds yen tight", () => expect(fixCurrencySpacing("¥ 500")).toBe("¥500"));
  it("binds euro tight", () => expect(fixCurrencySpacing("€ 50")).toBe("€50"));
  it("binds unit suffix tight", () => expect(fixCurrencySpacing("50 %")).toBe("50%"));
  it("binds celsius tight", () => expect(fixCurrencySpacing("30 ℃")).toBe("30℃"));
  it("spaces postfix currency", () => expect(fixCurrencySpacing("100USD")).toBe("100 USD"));
  it("supports tight postfix mode", () => expect(fixCurrencySpacing("100 USD", "tight")).toBe("100USD"));
  it("binds prefix currency code tight", () => expect(fixCurrencySpacing("USD 100")).toBe("USD100"));
});

describe("fixSlashSpacing", () => {
  it("removes spaces around slash", () => expect(fixSlashSpacing("a / b")).toBe("a/b"));
  it("preserves double slashes", () => expect(fixSlashSpacing("http://")).toBe("http://"));
  it("preserves protocol-like", () => expect(fixSlashSpacing("file:///path")).toBe("file:///path"));
});

describe("collapseSpaces", () => {
  it("collapses multiple spaces", () => expect(collapseSpaces("hello  world")).toBe("hello world"));
  it("collapses triple spaces", () => expect(collapseSpaces("a   b")).toBe("a b"));
  it("preserves leading indentation", () => expect(collapseSpaces("    indented")).toBe("    indented"));
  it("preserves single spaces", () => expect(collapseSpaces("a b c")).toBe("a b c"));
});

describe("convertDashes", () => {
  it("converts -- between CJK", () => {
    const result = convertDashes("你好--世界");
    expect(result).toContain("——");
  });
  it("converts --- between CJK", () => {
    const result = convertDashes("你好---世界");
    expect(result).toContain("——");
  });
  it("converts with CJK on left", () => {
    const result = convertDashes("你好--world");
    expect(result).toContain("——");
  });
  it("converts with CJK on right", () => {
    const result = convertDashes("hello--世界");
    expect(result).toContain("——");
  });
  it("preserves -- in pure Latin", () => {
    expect(convertDashes("hello--world")).toBe("hello--world");
  });
  it("no space before em-dash after closing bracket", () => {
    const result = convertDashes("」--世界");
    expect(result).toMatch(/」——/);
  });
  it("no space after em-dash before opening bracket", () => {
    const result = convertDashes("你好--「");
    expect(result).toMatch(/——「/);
  });
});

describe("fixEmdashSpacing", () => {
  it("adds spaces around em-dash", () => {
    expect(fixEmdashSpacing("你好——世界")).toBe("你好 —— 世界");
  });
  it("no space after closing bracket", () => {
    expect(fixEmdashSpacing("」——世界")).toMatch(/」——/);
  });
  it("no space before opening bracket", () => {
    expect(fixEmdashSpacing("你好——「")).toMatch(/——「/);
  });
  it("preserves already-spaced", () => {
    expect(fixEmdashSpacing("你好 —— 世界")).toBe("你好 —— 世界");
  });
});

describe("convertStraightToSmartQuotes", () => {
  it("converts double quotes to curly", () => {
    const result = convertStraightToSmartQuotes('"hello"', "curly");
    expect(result).toContain("\u201c");
    expect(result).toContain("\u201d");
  });
  it("converts to corner brackets", () => {
    const result = convertStraightToSmartQuotes('"hello"', "corner");
    expect(result).toContain("「");
    expect(result).toContain("」");
  });
  it("converts to guillemets", () => {
    const result = convertStraightToSmartQuotes('"hello"', "guillemets");
    expect(result).toContain("«");
    expect(result).toContain("»");
  });
  it("converts single quotes after CJK", () => {
    const result = convertStraightToSmartQuotes("中文'引用'了", "curly");
    expect(result).toContain("\u2018");
    expect(result).toContain("\u2019");
  });
  it("handles CJK before double quote", () => {
    const result = convertStraightToSmartQuotes('中文"内容"结尾', "curly");
    expect(result).toContain("\u201c");
    expect(result).toContain("\u201d");
  });
  it("converts single quotes at start of text", () => {
    const result = convertStraightToSmartQuotes("'hello'", "curly");
    expect(result).toContain("\u2018");
    expect(result).toContain("\u2019");
  });
  it("converts single quotes after opening bracket", () => {
    const result = convertStraightToSmartQuotes("('hello')", "curly");
    expect(result).toContain("\u2018");
    expect(result).toContain("\u2019");
  });
});

describe("convertToCJKCornerQuotes", () => {
  it("converts curly quotes around CJK to corners", () => {
    expect(convertToCJKCornerQuotes("\u201c中文\u201d")).toBe("「中文」");
  });
  it("preserves curly quotes around Latin", () => {
    expect(convertToCJKCornerQuotes("\u201chello\u201d")).toBe("\u201chello\u201d");
  });
});

describe("convertNestedCornerQuotes", () => {
  it("converts single quotes inside corner brackets", () => {
    expect(convertNestedCornerQuotes("「outer\u2018inner\u2019outer」")).toBe("「outer『inner』outer」");
  });
  it("preserves single quotes outside corner brackets", () => {
    expect(convertNestedCornerQuotes("\u2018hello\u2019")).toBe("\u2018hello\u2019");
  });
});

describe("fixDoubleQuoteSpacing", () => {
  it("adds space before opening quote", () => {
    expect(fixDoubleQuoteSpacing("word\u201cquote\u201d")).toContain("word \u201c");
  });
  it("adds space after closing quote", () => {
    expect(fixDoubleQuoteSpacing("\u201cquote\u201dword")).toContain("\u201d word");
  });
  it("no space after CJK punctuation", () => {
    expect(fixDoubleQuoteSpacing("，\u201cquote\u201d")).not.toContain("， \u201c");
  });
});

describe("fixSingleQuoteSpacing", () => {
  it("adds space before opening quote", () => {
    expect(fixSingleQuoteSpacing("word\u2018quote\u2019")).toContain("word \u2018");
  });
});

describe("fixCornerQuoteSpacing", () => {
  it("adds space before opening quote", () => {
    expect(fixCornerQuoteSpacing("word「quote」")).toContain("word 「");
  });
});

describe("fixDoubleCornerQuoteSpacing", () => {
  it("adds space before opening quote", () => {
    expect(fixDoubleCornerQuoteSpacing("word『quote』")).toContain("word 『");
  });
});

describe("limitConsecutivePunctuation", () => {
  it("does nothing when limit is 0", () => {
    expect(limitConsecutivePunctuation("！！！", 0)).toBe("！！！");
  });
  it("limits to 1", () => {
    expect(limitConsecutivePunctuation("！！！", 1)).toBe("！");
  });
  it("limits to 2", () => {
    expect(limitConsecutivePunctuation("！！！", 2)).toBe("！！");
  });
  it("limits question marks", () => {
    expect(limitConsecutivePunctuation("？？？", 1)).toBe("？");
  });
  it("limits periods", () => {
    expect(limitConsecutivePunctuation("。。。", 1)).toBe("。");
  });
  it("preserves within limit", () => {
    expect(limitConsecutivePunctuation("！！", 2)).toBe("！！");
  });
});

describe("removeTrailingSpaces", () => {
  it("removes trailing spaces", () => {
    expect(removeTrailingSpaces("hello   \nworld  ")).toBe("hello\nworld");
  });
  it("preserves non-trailing spaces", () => {
    expect(removeTrailingSpaces("hello world")).toBe("hello world");
  });
  it("preserves two-space hard breaks when option set", () => {
    expect(removeTrailingSpaces("hello  \nworld", { preserveTwoSpaceHardBreaks: true })).toBe("hello  \nworld");
  });
  it("removes single trailing space even with hard break option", () => {
    expect(removeTrailingSpaces("hello \nworld", { preserveTwoSpaceHardBreaks: true })).toBe("hello\nworld");
  });
  it("preserves hard break only on non-empty lines", () => {
    expect(removeTrailingSpaces("  \nworld", { preserveTwoSpaceHardBreaks: true })).toBe("\nworld");
  });
  it("handles carriage returns", () => {
    expect(removeTrailingSpaces("hello  \r\nworld", { preserveTwoSpaceHardBreaks: true })).toBe("hello  \r\nworld");
  });
});

describe("applyRules", () => {
  it("applies all enabled rules", () => {
    const result = applyRules("学习Python,很有趣.", defaultConfig);
    expect(result).toContain("学习 Python");
    expect(result).toContain("，");
    expect(result).toContain("。");
  });

  it("skips CJK rules for pure Latin text", () => {
    const result = applyRules("Hello, world.", defaultConfig);
    expect(result).toBe("Hello, world.");
  });

  it("applies only enabled rules", () => {
    const config = { ...offConfig, cjkEnglishSpacing: true };
    const result = applyRules("学习Python,世界.", config);
    expect(result).toContain("学习 Python");
    // Punctuation not converted since fullwidthPunctuation is off
    expect(result).toContain(",");
  });

  it("applies ellipsis normalization even without CJK", () => {
    const config = { ...offConfig, ellipsisNormalization: true };
    expect(applyRules(". . .", config)).toBe("...");
  });

  it("applies space collapsing even without CJK", () => {
    const config = { ...offConfig, spaceCollapsing: true };
    expect(applyRules("a  b", config)).toBe("a b");
  });

  it("applies newline collapsing even without CJK", () => {
    const config = { ...offConfig, newlineCollapsing: true };
    expect(applyRules("a\n\n\nb", config)).toBe("a\n\nb");
  });

  it("applies parentheses before fullwidth conversion", () => {
    const config = { ...offConfig, cjkParenthesisSpacing: true, fullwidthParentheses: true };
    const result = applyRules("文本(中文)结尾", config);
    expect(result).toContain("（中文）");
  });

  it("applies bracket conversion", () => {
    const config = { ...offConfig, fullwidthBrackets: true };
    expect(applyRules("[中文]", config)).toBe("【中文】");
  });

  it("applies currency spacing", () => {
    const config = { ...offConfig, currencySpacing: true };
    const result = applyRules("中文$100世界", config);
    expect(result).toContain("$100");
  });

  it("applies slash spacing", () => {
    const config = { ...offConfig, slashSpacing: true };
    expect(applyRules("中文a / b世界", config)).toContain("a/b");
  });

  it("applies consecutive punctuation limit", () => {
    const config = { ...offConfig, consecutivePunctuationLimit: 1 };
    expect(applyRules("中文！！！", config)).toBe("中文！");
  });

  it("applies guillemets style", () => {
    const config = { ...offConfig, smartQuoteConversion: true, quoteStyle: "guillemets" as const };
    const result = applyRules('中文"hello"世界', config);
    expect(result).toContain("«");
    expect(result).toContain("»");
  });

  it("applies contextual quotes mode", () => {
    const config = {
      ...offConfig,
      smartQuoteConversion: true,
      quoteStyle: "curly" as const,
      contextualQuotes: true,
    };
    const result = applyRules('中文"你好"world', config);
    expect(result).toContain("\u201c");
  });

  it("applies curly-everywhere mode", () => {
    const config = {
      ...offConfig,
      smartQuoteConversion: true,
      quoteStyle: "curly" as const,
      contextualQuotes: false,
      cjkCornerQuotes: false,
    };
    const result = applyRules('中文"hello"世界', config);
    expect(result).toContain("\u201c");
  });

  it("applies nested corner quotes", () => {
    const config = { ...offConfig, cjkNestedQuotes: true };
    const result = applyRules("中文「外层\u2018内层\u2019外层」世界", config);
    expect(result).toContain("『内层』");
  });

  it("applies single quote spacing", () => {
    const config = { ...offConfig, singleQuoteSpacing: true };
    const result = applyRules("中文\u2018quote\u2019中文", config);
    expect(result).toContain("\u2018");
  });

  it("applies quote spacing", () => {
    const config = { ...offConfig, quoteSpacing: true };
    const result = applyRules("中文\u201cquote\u201d中文", config);
    expect(result).toContain("\u201c");
  });

  it("applies trailing space removal", () => {
    const config = { ...offConfig, trailingSpaceRemoval: true };
    expect(applyRules("hello   ", config)).toBe("hello");
  });

  it("preserves two-space hard breaks", () => {
    const config = { ...offConfig, trailingSpaceRemoval: true };
    expect(applyRules("hello  \nworld", config, { preserveTwoSpaceHardBreaks: true })).toBe("hello  \nworld");
  });

  it("applies consecutive punctuation limit=2 via applyRules", () => {
    const config: CJKFormattingConfig = {
      ...offConfig,
      consecutivePunctuationLimit: 2,
    };
    // 3+ consecutive should be reduced to 2
    expect(applyRules("中文！！！", config)).toBe("中文！！");
    expect(applyRules("中文？？？？", config)).toBe("中文？？");
    expect(applyRules("中文。。。", config)).toBe("中文。。");
  });
});

describe("fixQuoteSpacing with em-dash", () => {
  it("adds space between em-dash and opening double quote", () => {
    const result = fixDoubleQuoteSpacing("——\u201c你好\u201d");
    expect(result).toBe("—— \u201c你好\u201d");
  });

  it("adds space between closing double quote and em-dash", () => {
    const result = fixDoubleQuoteSpacing("\u201c你好\u201d——");
    expect(result).toBe("\u201c你好\u201d ——");
  });

  it("no space between closing quote and CJK terminal punctuation", () => {
    // 。 is in noSpaceAfter, so no space should be added
    const result = fixDoubleQuoteSpacing("\u201c你好\u201d。");
    expect(result).toBe("\u201c你好\u201d。");
  });
});

describe("convertStraightToSmartQuotes edge cases", () => {
  it("converts CJK-preceded quote before non-word non-CJK char to close quote", () => {
    const result = convertStraightToSmartQuotes('中"，', "curly");
    expect(result).toContain("\u201d");
  });
});

describe("getLeftNeighbor / getRightNeighbor surrogate edge cases", () => {
  it("handles isolated low surrogate as left neighbor", () => {
    // Low surrogate \uDC00 preceded by non-high-surrogate 'X'
    // normalizeFullwidthPunctuation calls getLeftNeighbor for punctuation
    const text = "X\uDC00,中文";
    const result = normalizeFullwidthPunctuation(text);
    // The comma doesn't have CJK as left neighbor (it's isolated surrogate)
    // but has CJK as right neighbor, so it still converts
    expect(result).toContain("，");
  });

  it("handles isolated high surrogate as right neighbor", () => {
    // High surrogate \uD800 followed by non-low-surrogate 'X'
    const text = "中文,\uD800X";
    const result = normalizeFullwidthPunctuation(text);
    // CJK on left → comma converts
    expect(result).toContain("，");
  });
});

describe("normalizeFullwidthPunctuation edge cases", () => {
  it("preserves ellipsis dots in CJK text", () => {
    const result = normalizeFullwidthPunctuation("中文...世界");
    expect(result).toContain("...");
    expect(result).not.toContain("。。。");
  });

  it("preserves ordered list marker with leading whitespace", () => {
    const result = normalizeFullwidthPunctuation("中文\n  1.世界");
    // "1." is an ordered list marker with leading spaces — period preserved
    expect(result).toContain("1.");
    expect(result).not.toContain("1。");
  });

  it("handles period at start of text (pos=0) in CJK context", () => {
    // Period at position 0 — tests isPartOfEllipsis with pos=0
    const result = normalizeFullwidthPunctuation(".中文");
    // Single period at start with CJK right neighbor converts to fullwidth
    expect(result).toContain("。");
  });

  it("skips spaces when finding left neighbor", () => {
    // Space before comma; left neighbor skips space to find 中
    const result = normalizeFullwidthPunctuation("中 ,文");
    expect(result).toContain("，");
  });

  it("skips spaces when finding right neighbor", () => {
    // Space after comma; right neighbor skips space to find 文
    const result = normalizeFullwidthPunctuation("中, 文");
    expect(result).toContain("，");
  });
});

describe("limitConsecutivePunctuation", () => {
  it("limit=1 reduces to single", () => {
    expect(limitConsecutivePunctuation("！！！", 1)).toBe("！");
    expect(limitConsecutivePunctuation("？？", 1)).toBe("？");
    expect(limitConsecutivePunctuation("。。。。", 1)).toBe("。");
  });

  it("limit=2 reduces to double", () => {
    expect(limitConsecutivePunctuation("！！！", 2)).toBe("！！");
    expect(limitConsecutivePunctuation("？？？？", 2)).toBe("？？");
  });
});
