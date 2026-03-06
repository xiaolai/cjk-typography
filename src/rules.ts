/**
 * CJK Text Formatting Rules
 *
 * Individual formatting rules organized in 5 groups:
 *   1. Universal (ellipsis, newlines)
 *   2. Fullwidth normalization (alphanumeric, punctuation, brackets)
 *   3. Spacing (CJK-Latin gaps, parentheses, currency/units, slashes)
 *   4. Dash & quote conversion (em-dashes, smart quotes, corner brackets)
 *   5. Cleanup (consecutive punctuation limits, trailing spaces)
 */

import type { CJKFormattingConfig, QuoteStyle, FormatOptions } from "./types";
import { scanLatinSpans, isInTechnicalSubspan, isCJKLetter } from "./latinSpanScanner";
import { applyContextualQuotes } from "./quotePairing";

// Character ranges
const HAN_BASIC = "\u4e00-\u9fff";
const HAN_EXT_A = "\u3400-\u4dbf";
const BOPOMOFO = "\u3100-\u312f";
const BOPOMOFO_EXT = "\u31a0-\u31bf";
const HIRAGANA = "\u3040-\u309f";
const KATAKANA = "\u30a0-\u30ff";
const KATAKANA_EXT = "\u31f0-\u31ff";
const HANGUL = "\uac00-\ud7af";
const HANGUL_JAMO = "\u1100-\u11ff";
const HANGUL_COMPAT = "\u3130-\u318f";

const HAN = `${HAN_BASIC}${HAN_EXT_A}`;
const CJK_ALL = `${HAN}${BOPOMOFO}${BOPOMOFO_EXT}${HIRAGANA}${KATAKANA}${KATAKANA_EXT}${HANGUL}${HANGUL_JAMO}${HANGUL_COMPAT}`;
const CJK_NO_KOREAN = `${HAN}${BOPOMOFO}${BOPOMOFO_EXT}${HIRAGANA}${KATAKANA}${KATAKANA_EXT}`;

const CJK_TERMINAL_PUNCTUATION = "，。！？；：、";
const CJK_CLOSING_BRACKETS = "》」』】）〉";
const CJK_OPENING_BRACKETS = "《「『【（〈";

const CJK_CHARS_PATTERN = `[${HAN}${HIRAGANA}${KATAKANA}《》「」『』【】（）〈〉，。！？；：、]`;

const PUNCTUATION_MAP: Record<string, string> = {
  ",": "，",
  ".": "。",
  "!": "！",
  "?": "？",
  ";": "；",
  ":": "：",
};

function getLeftNeighbor(text: string, pos: number): string {
  for (let i = pos - 1; i >= 0; i--) {
    if (text[i] !== " " && text[i] !== "\t") {
      const ch = text[i];
      const code = ch.charCodeAt(0);
      if (code >= 0xdc00 && code <= 0xdfff && i - 1 >= 0) {
        const prev = text[i - 1];
        const prevCode = prev.charCodeAt(0);
        if (prevCode >= 0xd800 && prevCode <= 0xdbff) return prev + ch;
      }
      return ch;
    }
  }
  return "";
}

function getRightNeighbor(text: string, pos: number): string {
  for (let i = pos + 1; i < text.length; i++) {
    if (text[i] !== " " && text[i] !== "\t") {
      const ch = text[i];
      const code = ch.charCodeAt(0);
      if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
        const next = text[i + 1];
        const nextCode = next.charCodeAt(0);
        if (nextCode >= 0xdc00 && nextCode <= 0xdfff) return ch + next;
      }
      return ch;
    }
  }
  return "";
}

/** Check if text contains CJK characters */
export function containsCJK(text: string): boolean {
  return /\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Hangul}|\p{Script=Bopomofo}/u.test(text);
}

// Group 1: Universal

export function normalizeEllipsis(text: string): string {
  text = text.replace(/\s*\.\s+\.\s+\.(?:\s+\.)*/g, "...");
  text = text.replace(/\.\.\.\s*(?=\S)/g, "... ");
  return text;
}

export function collapseNewlines(text: string): string {
  text = text.replace(/(\n\n)(<br\s*\/?>\n\n)+/g, "\n\n");
  text = text.replace(/\n\n<br\s*\/?>\n\n/g, "\n\n");
  text = text.replace(/\n{3,}/g, "\n\n");
  return text;
}

// Group 2: Fullwidth Normalization

export function normalizeFullwidthAlphanumeric(text: string): string {
  let result = "";
  for (const char of text) {
    const code = char.charCodeAt(0);
    if (code >= 0xff10 && code <= 0xff19) result += String.fromCharCode(code - 0xfee0);
    else if (code >= 0xff21 && code <= 0xff3a) result += String.fromCharCode(code - 0xfee0);
    else if (code >= 0xff41 && code <= 0xff5a) result += String.fromCharCode(code - 0xfee0);
    else result += char;
  }
  return result;
}

function isOrderedListMarker(text: string, dotPos: number): boolean {
  let i = dotPos - 1;
  if (i < 0 || text[i] < "0" || text[i] > "9") return false;
  while (i >= 0 && text[i] >= "0" && text[i] <= "9") i--;
  while (i >= 0 && (text[i] === " " || text[i] === "\t")) i--;
  return i < 0 || text[i] === "\n";
}

function isPartOfEllipsis(text: string, pos: number): boolean {
  const before = pos > 0 ? text[pos - 1] : "";
  const after = pos < text.length - 1 ? text[pos + 1] : "";
  return before === "." || after === ".";
}

export function normalizeFullwidthPunctuation(text: string): string {
  const latinSpans = scanLatinSpans(text);
  const result: string[] = [];

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const fullwidth = PUNCTUATION_MAP[char];

    if (!fullwidth) { result.push(char); continue; }
    if (i > 0 && text[i - 1] === "\\") { result.push(char); continue; }
    if (char === "." && isPartOfEllipsis(text, i)) { result.push(char); continue; }
    if (char === "." && isOrderedListMarker(text, i)) { result.push(char); continue; }
    if (isInTechnicalSubspan(i, latinSpans)) { result.push(char); continue; }

    const leftNeighbor = getLeftNeighbor(text, i);
    const rightNeighbor = getRightNeighbor(text, i);

    const leftIsCJK = leftNeighbor && (
      isCJKLetter(leftNeighbor) ||
      CJK_CLOSING_BRACKETS.includes(leftNeighbor) ||
      CJK_TERMINAL_PUNCTUATION.includes(leftNeighbor)
    );
    const rightIsCJK = rightNeighbor && (
      isCJKLetter(rightNeighbor) ||
      CJK_OPENING_BRACKETS.includes(rightNeighbor)
    );

    result.push((leftIsCJK || rightIsCJK) ? fullwidth : char);
  }

  return result.join("");
}

export function normalizeFullwidthParentheses(text: string): string {
  return text.replace(new RegExp(`\\(([${CJK_NO_KOREAN}][^()]*)\\)`, "g"), "（$1）");
}

export function normalizeFullwidthBrackets(text: string): string {
  return text.replace(new RegExp(`\\[([${CJK_NO_KOREAN}][^\\[\\]]*)\\]`, "g"), "【$1】");
}

// Group 3: Spacing

export function addCJKEnglishSpacing(text: string): string {
  const alphanumPattern =
    "(?:[$¥€£₹][ ]?)?[A-Za-z0-9]+(?:[%‰℃℉]|°[CcFf]?|[ ]?(?:USD|CNY|EUR|GBP|RMB))?";
  text = text.replace(new RegExp(`([${CJK_ALL}])(${alphanumPattern})`, "g"), "$1 $2");
  text = text.replace(new RegExp(`(${alphanumPattern})([${CJK_ALL}])`, "g"), "$1 $2");
  return text;
}

export function addCJKParenthesisSpacing(text: string): string {
  text = text.replace(new RegExp(`([${CJK_ALL}])\\(`, "g"), "$1 (");
  text = text.replace(new RegExp(`\\)([${CJK_ALL}])`, "g"), ") $1");
  return text;
}

export function fixCurrencySpacing(text: string, postfixCurrency: "tight" | "spaced" = "spaced"): string {
  text = text.replace(/([$¥€£₹])\s+(\d)/g, "$1$2");
  text = text.replace(/(USD|CNY|EUR|GBP|RMB|JPY)\s+(\d)/g, "$1$2");
  text = text.replace(/(\d)\s+(%|‰|℃|℉|°[CcFf]?)(?=[\s,;.。，；、！？!?)\]」』】〉》)]|$)/g, "$1$2");
  if (postfixCurrency === "spaced") {
    text = text.replace(/(\d)(USD|CNY|EUR|GBP|RMB|JPY)\b/g, "$1 $2");
  } else {
    text = text.replace(/(\d)\s+(USD|CNY|EUR|GBP|RMB|JPY)\b/g, "$1$2");
  }
  return text;
}

export function fixSlashSpacing(text: string): string {
  return text.replace(/(?<![/:])\s*\/\s*(?!\/)/g, "/");
}

export function collapseSpaces(text: string): string {
  return text.replace(/(\S) {2,}/g, "$1 ");
}

// Group 4: Dash & Quote

export function convertDashes(text: string): string {
  const cjkBothPattern = new RegExp(`(${CJK_CHARS_PATTERN})\\s*-{2,}\\s*(${CJK_CHARS_PATTERN})`, "g");
  const cjkLeftPattern = new RegExp(`(${CJK_CHARS_PATTERN})\\s*-{2,}\\s*([A-Za-z0-9])`, "g");
  const cjkRightPattern = new RegExp(`([A-Za-z0-9])\\s*-{2,}\\s*(${CJK_CHARS_PATTERN})`, "g");

  const replacer = (_: string, before: string, after: string) => {
    const leftSpace = CJK_CLOSING_BRACKETS.includes(before) ? "" : " ";
    const rightSpace = CJK_OPENING_BRACKETS.includes(after) ? "" : " ";
    return `${before}${leftSpace}——${rightSpace}${after}`;
  };

  text = text.replace(cjkBothPattern, replacer);
  text = text.replace(cjkLeftPattern, replacer);
  text = text.replace(cjkRightPattern, replacer);
  return text;
}

export function fixEmdashSpacing(text: string): string {
  return text.replace(/([^\s])\s*——\s*([^\s])/g, (_, before, after) => {
    const leftSpace = CJK_CLOSING_BRACKETS.includes(before) ? "" : " ";
    const rightSpace = CJK_OPENING_BRACKETS.includes(after) ? "" : " ";
    return `${before}${leftSpace}——${rightSpace}${after}`;
  });
}

function fixQuoteSpacing(text: string, openingQuote: string, closingQuote: string): string {
  const noSpaceBefore = CJK_CLOSING_BRACKETS + CJK_TERMINAL_PUNCTUATION;
  const noSpaceAfter = CJK_OPENING_BRACKETS + CJK_TERMINAL_PUNCTUATION;

  text = text.replace(
    new RegExp(`([A-Za-z0-9${CJK_ALL}${CJK_CLOSING_BRACKETS}${CJK_TERMINAL_PUNCTUATION}]|——)${openingQuote}`, "g"),
    (_, before) => noSpaceBefore.includes(before) ? `${before}${openingQuote}` : `${before} ${openingQuote}`
  );
  text = text.replace(
    new RegExp(`${closingQuote}([A-Za-z0-9${CJK_ALL}${CJK_OPENING_BRACKETS}${CJK_TERMINAL_PUNCTUATION}]|——)`, "g"),
    (_, after) => noSpaceAfter.includes(after) ? `${closingQuote}${after}` : `${closingQuote} ${after}`
  );
  return text;
}

export function fixDoubleQuoteSpacing(text: string): string {
  return fixQuoteSpacing(text, "\u201c", "\u201d");
}

export function fixSingleQuoteSpacing(text: string): string {
  return fixQuoteSpacing(text, "\u2018", "\u2019");
}

export function fixCornerQuoteSpacing(text: string): string {
  return fixQuoteSpacing(text, "「", "」");
}

export function fixDoubleCornerQuoteSpacing(text: string): string {
  return fixQuoteSpacing(text, "『", "』");
}

const QUOTE_STYLES: Record<QuoteStyle, {
  doubleOpen: string;
  doubleClose: string;
  singleOpen: string;
  singleClose: string;
}> = {
  curly: { doubleOpen: "\u201c", doubleClose: "\u201d", singleOpen: "\u2018", singleClose: "\u2019" },
  corner: { doubleOpen: "「", doubleClose: "」", singleOpen: "『", singleClose: "』" },
  guillemets: { doubleOpen: "«", doubleClose: "»", singleOpen: "‹", singleClose: "›" },
};

export function convertStraightToSmartQuotes(text: string, style: QuoteStyle): string {
  const quotes = QUOTE_STYLES[style];
  const CJK_CHAR = /[\u4e00-\u9fff\u3400-\u4dbf\u3040-\u309f\u30a0-\u30ff\uac00-\ud7af]/;
  let cjkQuoteCount = 0;

  text = text.replace(/"/g, (_, offset) => {
    const before = offset > 0 ? text[offset - 1] : "";
    const after = offset < text.length - 1 ? text[offset + 1] : "";
    if (offset === 0 || /[\s([{「『《【〈]/.test(before)) return quotes.doubleOpen;
    if (CJK_CHAR.test(before)) {
      cjkQuoteCount++;
      if (!/[\s\w]/.test(after) && !CJK_CHAR.test(after)) return quotes.doubleClose;
      return cjkQuoteCount % 2 === 1 ? quotes.doubleOpen : quotes.doubleClose;
    }
    return quotes.doubleClose;
  });

  text = text.replace(
    /(^|[\s([{「『《【〈])'([^']*?)'/g,
    (_, before, content) => `${before}${quotes.singleOpen}${content}${quotes.singleClose}`
  );
  text = text.replace(
    new RegExp(`([${CJK_ALL}])'([^']*?)'`, "g"),
    (_, before, content) => `${before}${quotes.singleOpen}${content}${quotes.singleClose}`
  );

  return text;
}

export function convertToCJKCornerQuotes(text: string): string {
  return text.replace(/\u201c([^\u201d]*[\u4e00-\u9fff][^\u201d]*)\u201d/g, "「$1」");
}

export function convertNestedCornerQuotes(text: string): string {
  return text.replace(/「([^」]*)」/g, (_, content) => {
    const converted = content.replace(/\u2018([^\u2019]*)\u2019/g, "『$1』");
    return `「${converted}」`;
  });
}

// Group 5: Cleanup

export function limitConsecutivePunctuation(text: string, limit: number): string {
  if (limit === 0) return text;
  const marks = ["！", "？", "。"];
  for (const mark of marks) {
    const escaped = mark.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const threshold = limit + 1;
    text = text.replace(new RegExp(`${escaped}{${threshold},}`, "g"), mark.repeat(limit));
  }
  return text;
}

export function removeTrailingSpaces(text: string, options: FormatOptions = {}): string {
  if (!options.preserveTwoSpaceHardBreaks) return text.replace(/ +$/gm, "");

  const lines = text.split("\n");
  const processed = lines.map((line) => {
    let lineEnding = "";
    let content = line;
    if (content.endsWith("\r")) { lineEnding = "\r"; content = content.slice(0, -1); }
    const trailingMatch = content.match(/ +$/);
    if (!trailingMatch) return content + lineEnding;
    const trailingSpaces = trailingMatch[0];
    const before = content.slice(0, -trailingSpaces.length);
    if (trailingSpaces.length >= 2 && before.trim().length > 0) return content + lineEnding;
    return before + lineEnding;
  });
  return processed.join("\n");
}

// Main entry point

export function applyRules(
  text: string,
  config: CJKFormattingConfig,
  options: FormatOptions = {}
): string {
  // Group 1: Universal
  if (config.ellipsisNormalization) text = normalizeEllipsis(text);

  if (containsCJK(text)) {
    // Group 2: Fullwidth Normalization
    if (config.fullwidthAlphanumeric) text = normalizeFullwidthAlphanumeric(text);
    if (config.fullwidthPunctuation) text = normalizeFullwidthPunctuation(text);
    if (config.fullwidthBrackets) text = normalizeFullwidthBrackets(text);

    // Group 4: Dash & Quote (before spacing)
    if (config.dashConversion) text = convertDashes(text);
    if (config.emdashSpacing) text = fixEmdashSpacing(text);

    if (config.smartQuoteConversion) {
      if (config.quoteStyle === "curly" || config.quoteStyle === "corner") {
        let mode: "off" | "curly-everywhere" | "contextual" | "corner-for-cjk";
        if (config.cjkCornerQuotes) mode = "corner-for-cjk";
        else if (config.contextualQuotes) mode = "contextual";
        else mode = "curly-everywhere";
        text = applyContextualQuotes(text, mode);
      } else {
        text = convertStraightToSmartQuotes(text, config.quoteStyle);
      }
    }

    if (config.cjkNestedQuotes) text = convertNestedCornerQuotes(text);
    if (config.quoteSpacing) text = fixDoubleQuoteSpacing(text);
    if (config.singleQuoteSpacing) text = fixSingleQuoteSpacing(text);

    // Group 3: Spacing
    if (config.cjkEnglishSpacing) text = addCJKEnglishSpacing(text);
    if (config.cjkParenthesisSpacing) text = addCJKParenthesisSpacing(text);
    if (config.fullwidthParentheses) text = normalizeFullwidthParentheses(text);
    if (config.currencySpacing) text = fixCurrencySpacing(text);
    if (config.slashSpacing) text = fixSlashSpacing(text);

    // Group 5: CJK-specific cleanup
    if (config.consecutivePunctuationLimit > 0) {
      text = limitConsecutivePunctuation(text, config.consecutivePunctuationLimit);
    }
  }

  // Group 5: Universal cleanup
  if (config.spaceCollapsing) text = collapseSpaces(text);
  if (config.trailingSpaceRemoval) text = removeTrailingSpaces(text, options);

  // Group 1: Universal (newline collapsing)
  if (config.newlineCollapsing) text = collapseNewlines(text);

  return text;
}
