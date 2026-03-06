/**
 * Latin Span Scanner
 *
 * Identifies Latin character runs within CJK text and detects technical
 * subspans (URLs, versions, decimals, times) that should be protected
 * from punctuation conversion.
 */

const CJK_LETTER_REGEX =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Bopomofo}]/u;

export type TechnicalSubspanType =
  | "urlLike"
  | "emailLike"
  | "domainLike"
  | "versionLike"
  | "decimalLike"
  | "timeLike"
  | "thousandsLike";

export interface TechnicalSubspan {
  start: number;
  end: number;
  type: TechnicalSubspanType;
  text: string;
}

export interface LatinSpan {
  start: number;
  end: number;
  text: string;
  subspans: TechnicalSubspan[];
}

const TECHNICAL_PATTERNS: Array<{
  type: TechnicalSubspanType;
  pattern: RegExp;
}> = [
  { type: "urlLike", pattern: /https?:\/\/[^\s]+/g },
  { type: "emailLike", pattern: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g },
  { type: "versionLike", pattern: /\b(?:v\d+(?:\.\d+)+|\d+(?:\.\d+){2,})\b/g },
  { type: "timeLike", pattern: /\b\d{1,2}:\d{2}(?::\d{2})?\b/g },
  { type: "thousandsLike", pattern: /\b\d{1,3}(?:,\d{3})+\b/g },
  { type: "domainLike", pattern: /\b[a-zA-Z][a-zA-Z0-9-]*\.[a-zA-Z0-9.-]+[a-zA-Z]\b/g },
  { type: "decimalLike", pattern: /\b\d+\.\d+\b/g },
];

export function isCJKLetter(char: string): boolean {
  return CJK_LETTER_REGEX.test(char);
}

function isLatinSpanChar(char: string): boolean {
  const code = char.charCodeAt(0);
  if (char === "\n") return false;
  if ((code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a)) return true;
  if (code >= 0x30 && code <= 0x39) return true;
  if (char === " " || char === "\t") return true;
  const allowedPunctuation = '.,!?;:\'"()[]{}<>/-_@#&=+*%$\\|~`^';
  if (allowedPunctuation.includes(char)) return true;
  return false;
}

function findTechnicalSubspans(spanText: string): TechnicalSubspan[] {
  const subspans: TechnicalSubspan[] = [];
  const usedRanges: Array<[number, number]> = [];

  for (const { type, pattern } of TECHNICAL_PATTERNS) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(spanText)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      const overlaps = usedRanges.some(
        ([usedStart, usedEnd]) =>
          (start >= usedStart && start < usedEnd) ||
          (end > usedStart && end <= usedEnd) ||
          (start <= usedStart && end >= usedEnd)
      );
      if (!overlaps) {
        subspans.push({ start, end, type, text: match[0] });
        usedRanges.push([start, end]);
      }
    }
  }

  subspans.sort((a, b) => a.start - b.start);
  return subspans;
}

export function scanLatinSpans(text: string): LatinSpan[] {
  const spans: LatinSpan[] = [];
  let spanStart = -1;
  let i = 0;

  while (i < text.length) {
    const char = text[i];
    let fullChar = char;
    if (char.charCodeAt(0) >= 0xd800 && char.charCodeAt(0) <= 0xdbff && i + 1 < text.length) {
      fullChar = char + text[i + 1];
    }

    const isCJK = isCJKLetter(fullChar);
    const isLatin = !isCJK && isLatinSpanChar(char);

    if (isLatin && spanStart === -1) {
      spanStart = i;
    } else if (!isLatin && spanStart !== -1) {
      const spanText = text.slice(spanStart, i);
      if (spanText.trim().length > 0) {
        spans.push({
          start: spanStart,
          end: i,
          text: spanText,
          subspans: findTechnicalSubspans(spanText),
        });
      }
      spanStart = -1;
    }

    i += fullChar.length === 2 ? 2 : 1;
  }

  if (spanStart !== -1) {
    const spanText = text.slice(spanStart);
    if (spanText.trim().length > 0) {
      spans.push({
        start: spanStart,
        end: text.length,
        text: spanText,
        subspans: findTechnicalSubspans(spanText),
      });
    }
  }

  return spans;
}

export function isInTechnicalSubspan(position: number, spans: LatinSpan[]): boolean {
  for (const span of spans) {
    if (position >= span.start && position < span.end) {
      const relativePos = position - span.start;
      for (const subspan of span.subspans) {
        if (relativePos >= subspan.start && relativePos < subspan.end) {
          return true;
        }
      }
    }
  }
  return false;
}
