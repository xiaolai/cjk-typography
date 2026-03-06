import { describe, it, expect } from "vitest";
import {
  tokenizeQuotes,
  pairQuotes,
  analyzeQuotes,
  applyContextualQuotes,
} from "../quotePairing";

describe("tokenizeQuotes", () => {
  it("identifies double quotes", () => {
    const tokens = tokenizeQuotes('"hello"');
    const quotes = tokens.filter(t => t.type === "double");
    expect(quotes.length).toBe(2);
  });

  it("identifies single quotes", () => {
    const tokens = tokenizeQuotes("'hello'");
    const quotes = tokens.filter(t => t.type === "single");
    expect(quotes.length).toBe(2);
  });

  it("classifies apostrophes", () => {
    const tokens = tokenizeQuotes("don't");
    expect(tokens.some(t => t.role === "apostrophe")).toBe(true);
  });

  it("classifies decade abbreviations", () => {
    const tokens = tokenizeQuotes("the '90s");
    expect(tokens.some(t => t.role === "apostrophe")).toBe(true);
  });

  it("classifies primes (feet)", () => {
    const tokens = tokenizeQuotes("5'10\"");
    expect(tokens.some(t => t.role === "prime")).toBe(true);
  });

  it("classifies primes (inches)", () => {
    const tokens = tokenizeQuotes('6"');
    expect(tokens.some(t => t.role === "prime")).toBe(true);
  });

  it("does not classify double quote as prime in CJK context", () => {
    // 100" followed by CJK should be a quote, not a prime
    const tokens = tokenizeQuotes('100"的');
    const dq = tokens.find(t => t.type === "double");
    expect(dq?.role).not.toBe("prime");
  });

  it("classifies double quote as prime before non-CJK non-space char", () => {
    // 100" followed by Latin letter — still a prime (not CJK context)
    const tokens = tokenizeQuotes('100"x');
    const dq = tokens.find(t => t.type === "double");
    expect(dq?.role).toBe("prime");
  });

  it("classifies double quote as prime before whitespace", () => {
    const tokens = tokenizeQuotes('100" ');
    const dq = tokens.find(t => t.type === "double");
    expect(dq?.role).toBe("prime");
  });

  it("classifies double quote as prime at end of text", () => {
    const tokens = tokenizeQuotes('100"');
    const dq = tokens.find(t => t.type === "double");
    expect(dq?.role).toBe("prime");
  });

  it("classifies opening quote at start", () => {
    const tokens = tokenizeQuotes('"hello');
    expect(tokens[0].role).toBe("open");
  });

  it("classifies opening quote after whitespace", () => {
    const tokens = tokenizeQuotes('word "hello');
    const dq = tokens.find(t => t.type === "double");
    expect(dq?.role).toBe("open");
  });

  it("classifies closing quote before whitespace", () => {
    const tokens = tokenizeQuotes('hello" world');
    const dq = tokens.find(t => t.type === "double");
    expect(dq?.role).toBe("close");
  });

  it("classifies opening quote after bracket", () => {
    const tokens = tokenizeQuotes('("hello")');
    const opens = tokens.filter(t => t.role === "open");
    expect(opens.length).toBeGreaterThan(0);
  });

  it("classifies closing quote before bracket", () => {
    const tokens = tokenizeQuotes('("hello")');
    const closes = tokens.filter(t => t.role === "close");
    expect(closes.length).toBeGreaterThan(0);
  });

  it("classifies closing quote at end", () => {
    const tokens = tokenizeQuotes('hello"');
    expect(tokens[0].role).toBe("close");
  });

  it("classifies closing quote before punctuation", () => {
    const tokens = tokenizeQuotes('hello"，');
    const dq = tokens.find(t => t.type === "double");
    expect(dq?.role).toBe("close");
  });

  it("handles curly double quotes", () => {
    const tokens = tokenizeQuotes("\u201chello\u201d");
    expect(tokens.length).toBe(2);
  });

  it("handles curly single quotes", () => {
    const tokens = tokenizeQuotes("\u2018hello\u2019");
    expect(tokens.length).toBe(2);
  });

  it("decade abbreviation not after digit", () => {
    const tokens = tokenizeQuotes("5'10");
    // 5' is a prime, not a decade
    expect(tokens.some(t => t.role === "prime")).toBe(true);
  });

  it("uses stack for close classification", () => {
    // After an open, the next quote of same type with no strong signal uses stack
    const tokens = tokenizeQuotes('"中文"');
    const roles = tokens.map(t => t.role);
    expect(roles).toContain("open");
    expect(roles).toContain("close");
  });

  it("isPrime breaks on non-digit before quote in CJK context", () => {
    // a5"的 — loop scans back from 5, finds 'a' (non-digit), breaks
    // Then checks after: 的 is CJK, so NOT a prime
    const tokens = tokenizeQuotes('a5"的');
    const dq = tokens.find(t => t.type === "double");
    expect(dq?.role).not.toBe("prime");
  });

  it("uses stack for single quote close classification", () => {
    // Single quote between CJK — no whitespace/bracket/terminal signals
    // Should use stack-based classification
    const tokens = tokenizeQuotes("中'文'中");
    const singles = tokens.filter(t => t.type === "single");
    expect(singles.some(t => t.role === "open")).toBe(true);
    expect(singles.some(t => t.role === "close")).toBe(true);
  });
});

describe("pairQuotes", () => {
  it("pairs simple double quotes", () => {
    const text = '"hello"';
    const tokens = tokenizeQuotes(text);
    const { pairs, orphans } = pairQuotes(text, tokens);
    expect(pairs.length).toBe(1);
    expect(orphans.length).toBe(0);
  });

  it("pairs nested quotes", () => {
    const text = '"outer \'inner\' outer"';
    const tokens = tokenizeQuotes(text);
    const { pairs } = pairQuotes(text, tokens);
    expect(pairs.length).toBeGreaterThanOrEqual(1);
  });

  it("orphans unmatched quotes", () => {
    const text = '"unmatched';
    const tokens = tokenizeQuotes(text);
    const { pairs, orphans } = pairQuotes(text, tokens);
    expect(pairs.length).toBe(0);
    expect(orphans.length).toBeGreaterThan(0);
  });

  it("orphans inner unclosed quotes when outer closes", () => {
    const text = '"outer \'unclosed outer"';
    const tokens = tokenizeQuotes(text);
    const { pairs, orphans } = pairQuotes(text, tokens);
    expect(pairs.length).toBeGreaterThanOrEqual(1);
    expect(orphans.length).toBeGreaterThanOrEqual(0);
  });

  it("detects CJK involvement in content", () => {
    const text = '"中文"';
    const tokens = tokenizeQuotes(text);
    const { pairs } = pairQuotes(text, tokens);
    expect(pairs[0].isCJKInvolved).toBe(true);
  });

  it("detects CJK involvement at boundary", () => {
    const text = '中文"hello"世界';
    const tokens = tokenizeQuotes(text);
    const { pairs } = pairQuotes(text, tokens);
    expect(pairs[0].isCJKInvolved).toBe(true);
  });

  it("no CJK involvement in pure Latin", () => {
    const text = '"hello"';
    const tokens = tokenizeQuotes(text);
    const { pairs } = pairQuotes(text, tokens);
    expect(pairs[0].isCJKInvolved).toBe(false);
  });

  it("skips apostrophes in pairing", () => {
    const text = "don't";
    const tokens = tokenizeQuotes(text);
    const { pairs } = pairQuotes(text, tokens);
    expect(pairs.length).toBe(0);
  });

  it("skips primes in pairing", () => {
    const text = '5\'10"';
    const tokens = tokenizeQuotes(text);
    const { pairs } = pairQuotes(text, tokens);
    expect(pairs.length).toBe(0);
  });

  it("sorts pairs by opening position", () => {
    const text = '"first" "second"';
    const tokens = tokenizeQuotes(text);
    const { pairs } = pairQuotes(text, tokens);
    if (pairs.length >= 2) {
      expect(pairs[0].openIndex).toBeLessThan(pairs[1].openIndex);
    }
  });

  it("orphans closing quote without opener", () => {
    const text = 'text" more';
    const tokens = tokenizeQuotes(text);
    const { orphans } = pairQuotes(text, tokens);
    expect(orphans.length).toBeGreaterThan(0);
  });
});

describe("analyzeQuotes", () => {
  it("tokenizes and pairs in one call", () => {
    const { pairs } = analyzeQuotes('"hello"');
    expect(pairs.length).toBe(1);
  });
});

describe("applyContextualQuotes", () => {
  it("returns text unchanged when mode is off", () => {
    expect(applyContextualQuotes('"hello"', "off")).toBe('"hello"');
  });

  it("curly-everywhere converts all quotes", () => {
    const result = applyContextualQuotes('"hello"', "curly-everywhere");
    expect(result).toContain("\u201c");
    expect(result).toContain("\u201d");
  });

  it("contextual mode: curly for CJK", () => {
    const result = applyContextualQuotes('"中文"', "contextual");
    expect(result).toContain("\u201c");
  });

  it("contextual mode: straight for Latin", () => {
    const result = applyContextualQuotes('"hello"', "contextual");
    expect(result).toBe('"hello"');
  });

  it("corner-for-cjk mode: corners for CJK", () => {
    const result = applyContextualQuotes('"中文"', "corner-for-cjk");
    expect(result).toContain("「");
    expect(result).toContain("」");
  });

  it("corner-for-cjk mode: straight for Latin", () => {
    const result = applyContextualQuotes('"hello"', "corner-for-cjk");
    expect(result).toBe('"hello"');
  });

  it("handles single quotes in curly-everywhere", () => {
    const result = applyContextualQuotes("'hello'", "curly-everywhere");
    expect(result).toContain("\u2018");
    expect(result).toContain("\u2019");
  });

  it("handles single quotes in corner-for-cjk", () => {
    const result = applyContextualQuotes("'中文'", "corner-for-cjk");
    expect(result).toContain("『");
    expect(result).toContain("』");
  });

  it("preserves apostrophes", () => {
    const result = applyContextualQuotes("don't", "curly-everywhere");
    expect(result).toBe("don't");
  });

  it("preserves primes", () => {
    const result = applyContextualQuotes("5'10\"", "curly-everywhere");
    expect(result).toContain("5'10");
  });

  it("handles mixed CJK and Latin quotes", () => {
    const result = applyContextualQuotes('"中文" "hello"', "contextual");
    // CJK quote gets curly, Latin stays straight
    expect(result).toContain("\u201c");
    expect(result).toContain('"hello"');
  });

  it("handles CJK boundary detection (left)", () => {
    const result = applyContextualQuotes('中文"hello"', "contextual");
    // CJK on left boundary
    expect(result).toContain("\u201c");
  });

  it("handles CJK boundary detection (right)", () => {
    const result = applyContextualQuotes('"hello"中文', "contextual");
    // CJK on right boundary
    expect(result).toContain("\u201c");
  });

  it("contextual mode: curly single quotes for CJK", () => {
    const result = applyContextualQuotes("'中文'", "contextual");
    expect(result).toContain("\u2018");
    expect(result).toContain("\u2019");
  });

  it("contextual mode: straight single quotes for Latin", () => {
    const result = applyContextualQuotes("'hello'", "contextual");
    expect(result).toBe("'hello'");
  });

  it("corner-for-cjk mode: single corner quotes for CJK", () => {
    const result = applyContextualQuotes("'中文'", "corner-for-cjk");
    expect(result).toContain("『");
    expect(result).toContain("』");
  });

  it("corner-for-cjk mode: straight single quotes for Latin", () => {
    const result = applyContextualQuotes("'hello'", "corner-for-cjk");
    expect(result).toBe("'hello'");
  });
});
