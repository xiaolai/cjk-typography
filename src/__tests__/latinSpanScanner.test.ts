import { describe, it, expect } from "vitest";
import { scanLatinSpans, isCJKLetter, isInTechnicalSubspan } from "../latinSpanScanner";

describe("isCJKLetter", () => {
  it("detects Han", () => expect(isCJKLetter("中")).toBe(true));
  it("detects Hiragana", () => expect(isCJKLetter("あ")).toBe(true));
  it("detects Katakana", () => expect(isCJKLetter("ア")).toBe(true));
  it("detects Bopomofo", () => expect(isCJKLetter("ㄅ")).toBe(true));
  it("rejects Latin", () => expect(isCJKLetter("a")).toBe(false));
  it("rejects digits", () => expect(isCJKLetter("1")).toBe(false));
  it("rejects punctuation", () => expect(isCJKLetter(",")).toBe(false));
  it("rejects Hangul (by design)", () => expect(isCJKLetter("한")).toBe(false));
});

describe("scanLatinSpans", () => {
  it("finds Latin spans between CJK", () => {
    const spans = scanLatinSpans("中文hello世界");
    expect(spans.length).toBe(1);
    expect(spans[0].text).toBe("hello");
  });

  it("finds multiple Latin spans", () => {
    const spans = scanLatinSpans("中文abc世界def日本");
    expect(spans.length).toBe(2);
  });

  it("includes punctuation in spans", () => {
    const spans = scanLatinSpans("中文v1.2.3世界");
    expect(spans[0].text).toContain("v1.2.3");
  });

  it("handles span at end of text", () => {
    const spans = scanLatinSpans("中文hello");
    expect(spans.length).toBe(1);
    expect(spans[0].text).toBe("hello");
  });

  it("handles span at start of text (no CJK before)", () => {
    const spans = scanLatinSpans("hello中文");
    expect(spans.length).toBe(1);
    expect(spans[0].text).toBe("hello");
  });

  it("discards whitespace-only spans", () => {
    const spans = scanLatinSpans("中文 世界");
    // The space between CJK is whitespace-only, should be discarded
    expect(spans.length).toBe(0);
  });

  it("newlines break spans", () => {
    const spans = scanLatinSpans("中文hello\nworld世界");
    expect(spans.length).toBe(2);
  });

  it("detects URL technical subspans", () => {
    const spans = scanLatinSpans("中文https://example.com世界");
    expect(spans[0].subspans.length).toBe(1);
    expect(spans[0].subspans[0].type).toBe("urlLike");
  });

  it("detects email technical subspans", () => {
    const spans = scanLatinSpans("中文user@example.com世界");
    expect(spans[0].subspans.some(s => s.type === "emailLike")).toBe(true);
  });

  it("detects version technical subspans", () => {
    const spans = scanLatinSpans("中文v1.2.3世界");
    expect(spans[0].subspans.some(s => s.type === "versionLike")).toBe(true);
  });

  it("detects multi-dot version", () => {
    const spans = scanLatinSpans("中文1.2.3.4世界");
    expect(spans[0].subspans.some(s => s.type === "versionLike")).toBe(true);
  });

  it("detects time technical subspans", () => {
    const spans = scanLatinSpans("中文12:30世界");
    expect(spans[0].subspans.some(s => s.type === "timeLike")).toBe(true);
  });

  it("detects time with seconds", () => {
    const spans = scanLatinSpans("中文12:30:00世界");
    expect(spans[0].subspans.some(s => s.type === "timeLike")).toBe(true);
  });

  it("detects thousands technical subspans", () => {
    const spans = scanLatinSpans("中文1,000,000世界");
    expect(spans[0].subspans.some(s => s.type === "thousandsLike")).toBe(true);
  });

  it("detects domain technical subspans", () => {
    const spans = scanLatinSpans("中文example.com世界");
    expect(spans[0].subspans.some(s => s.type === "domainLike")).toBe(true);
  });

  it("detects decimal technical subspans", () => {
    const spans = scanLatinSpans("中文3.14世界");
    expect(spans[0].subspans.some(s => s.type === "decimalLike")).toBe(true);
  });

  it("specific patterns take priority over general", () => {
    // URL should match before domain
    const spans = scanLatinSpans("中文https://example.com世界");
    expect(spans[0].subspans[0].type).toBe("urlLike");
  });

  it("no overlapping subspans", () => {
    const spans = scanLatinSpans("中文https://example.com/path世界");
    const subspans = spans[0].subspans;
    for (let i = 1; i < subspans.length; i++) {
      expect(subspans[i].start).toBeGreaterThanOrEqual(subspans[i - 1].end);
    }
  });

  it("discards whitespace-only trailing span", () => {
    const spans = scanLatinSpans("中文 ");
    expect(spans.length).toBe(0);
  });

  it("prevents overlapping subspans (URL blocks domain/decimal)", () => {
    // URL contains patterns that would also match domainLike and decimalLike
    const spans = scanLatinSpans("中文https://api.example.com/v1.2世界");
    const subs = spans[0].subspans;
    // URL is detected
    expect(subs.some(s => s.type === "urlLike")).toBe(true);
    // Domain inside URL is NOT separately detected (would overlap)
    const domainSubs = subs.filter(s => s.type === "domainLike");
    const urlSub = subs.find(s => s.type === "urlLike")!;
    for (const d of domainSubs) {
      // Any domain subspan must not overlap the URL subspan
      expect(d.start >= urlSub.end || d.end <= urlSub.start).toBe(true);
    }
  });

  it("handles surrogate pairs", () => {
    // CJK Extension B character (U+20000)
    const text = "\uD840\uDC00hello\uD840\uDC00";
    const spans = scanLatinSpans(text);
    expect(spans.length).toBe(1);
    expect(spans[0].text).toBe("hello");
  });
});

describe("isInTechnicalSubspan", () => {
  it("returns true for position inside URL", () => {
    const spans = scanLatinSpans("中文https://example.com世界");
    const urlDot = spans[0].start + "https://example".length;
    expect(isInTechnicalSubspan(urlDot, spans)).toBe(true);
  });

  it("returns false for position outside subspans", () => {
    const spans = scanLatinSpans("中文hello世界");
    expect(isInTechnicalSubspan(spans[0].start, spans)).toBe(false);
  });

  it("returns false for position outside all spans", () => {
    const spans = scanLatinSpans("中文hello世界");
    expect(isInTechnicalSubspan(0, spans)).toBe(false);
  });

  it("returns false for position in span gap between subspans", () => {
    // URL creates a subspan, but check position of "abc" which is before the URL
    const spans = scanLatinSpans("中文abc https://x.com世界");
    // "abc https://x.com" is one span; "abc" part is not in any subspan
    const span = spans[0];
    // Position of "a" in the span — should be inside span but NOT in any subspan
    expect(isInTechnicalSubspan(span.start, spans)).toBe(false);
  });
});

describe("findTechnicalSubspans sort", () => {
  it("sorts subspans when later-priority pattern occurs before earlier-priority", () => {
    // decimalLike "3.14" at start, domainLike "abc.com" after
    // domainLike is checked first (higher priority) but occurs at later position
    // decimalLike is checked second but at earlier position → needs sorting
    const spans = scanLatinSpans("中文3.14 abc.com世界");
    const sub = spans[0].subspans;
    // Subspans should be sorted by start position
    for (let i = 1; i < sub.length; i++) {
      expect(sub[i].start).toBeGreaterThanOrEqual(sub[i - 1].start);
    }
    expect(sub.length).toBeGreaterThanOrEqual(2);
  });
});

describe("findTechnicalSubspans overlap: end inside used range", () => {
  it("handles pattern whose end falls inside an already-used range", () => {
    // "v3.14.1" — versionLike claims the whole thing, decimalLike "3.14" overlaps
    const spans = scanLatinSpans("中文v3.14.1世界");
    const sub = spans[0].subspans;
    expect(sub.some(s => s.type === "versionLike")).toBe(true);
    const version = sub.find(s => s.type === "versionLike")!;
    const decimals = sub.filter(s => s.type === "decimalLike");
    for (const d of decimals) {
      expect(d.start >= version.end || d.end <= version.start).toBe(true);
    }
  });

  it("blocks domain that starts before URL and ends inside it", () => {
    // urlLike claims "http://x.com" [4,16], domainLike "abc.http" [0,8]
    // abc.http starts before URL (0 < 4) and ends inside it (8 <= 16)
    const spans = scanLatinSpans("中文abc.http://x.com世界");
    const sub = spans[0].subspans;
    expect(sub.some(s => s.type === "urlLike")).toBe(true);
    // domainLike "abc.http" should be blocked by overlap with URL
    const url = sub.find(s => s.type === "urlLike")!;
    const domains = sub.filter(s => s.type === "domainLike");
    for (const d of domains) {
      // No domain should overlap with URL
      expect(d.start >= url.end || d.end <= url.start).toBe(true);
    }
  });
});
