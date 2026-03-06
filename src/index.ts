/**
 * cjk-typography — Configurable CJK text formatting library
 *
 * Features:
 * - CJK-Latin spacing (学习Python → 学习 Python)
 * - Fullwidth punctuation normalization
 * - Smart quote conversion (straight → curly/corner/guillemets)
 * - Em-dash conversion and spacing
 * - Markdown-aware: preserves code blocks, URLs, math, frontmatter
 * - Table-safe: formats cell content without breaking structure
 * - Letter spacing CSS for improved CJK readability
 *
 * @example Basic usage
 * ```ts
 * import { format, defaultConfig } from "cjk-typography";
 *
 * const result = format("学习Python,很有趣.");
 * // → "学习 Python，很有趣。"
 * ```
 *
 * @example Custom config
 * ```ts
 * import { format, defaultConfig } from "cjk-typography";
 *
 * const config = {
 *   ...defaultConfig,
 *   fullwidthPunctuation: false,  // keep ASCII punctuation
 *   cjkCornerQuotes: true,        // use 「」 for CJK quotes
 * };
 *
 * const result = format('他说"你好"', config);
 * // → "他说「你好」"
 * ```
 *
 * @example Markdown-aware formatting
 * ```ts
 * import { formatMarkdown, defaultConfig } from "cjk-typography";
 *
 * const md = `# 标题\n\n学习Python很有趣.\n\n\`code.here\``;
 * const result = formatMarkdown(md, defaultConfig);
 * // Code blocks and inline code are preserved
 * ```
 */

// Types
export type { CJKFormattingConfig, FormatOptions, QuoteStyle } from "./types";
export { defaultConfig } from "./types";

// Core formatting
export { formatMarkdown, formatSelection, formatFile } from "./formatter";

// Individual rules (for advanced usage)
export {
  containsCJK,
  addCJKEnglishSpacing,
  addCJKParenthesisSpacing,
  normalizeFullwidthPunctuation,
  normalizeFullwidthAlphanumeric,
  normalizeFullwidthParentheses,
  normalizeFullwidthBrackets,
  normalizeEllipsis,
  collapseNewlines,
  convertDashes,
  fixEmdashSpacing,
  convertStraightToSmartQuotes,
  convertToCJKCornerQuotes,
  convertNestedCornerQuotes,
  fixDoubleQuoteSpacing,
  fixSingleQuoteSpacing,
  fixCornerQuoteSpacing,
  fixDoubleCornerQuoteSpacing,
  fixCurrencySpacing,
  fixSlashSpacing,
  collapseSpaces,
  limitConsecutivePunctuation,
  removeTrailingSpaces,
  applyRules,
} from "./rules";

// Quote pairing (for advanced usage)
export {
  analyzeQuotes,
  applyContextualQuotes,
  tokenizeQuotes,
  pairQuotes,
} from "./quotePairing";
export type { QuotePair, QuoteToken, PairingResult, QuoteType, QuoteRole } from "./quotePairing";

// Latin span scanner (for advanced usage)
export { scanLatinSpans, isCJKLetter, isInTechnicalSubspan } from "./latinSpanScanner";
export type { LatinSpan, TechnicalSubspan, TechnicalSubspanType } from "./latinSpanScanner";

// Markdown parser (for advanced usage)
export { findProtectedRegions, extractFormattableSegments, reconstructText, isInsideRegion } from "./markdownParser";
export type { ProtectedRegion, TextSegment } from "./markdownParser";

// Convenience alias
import { formatMarkdown } from "./formatter";
import { defaultConfig } from "./types";
import type { CJKFormattingConfig, FormatOptions } from "./types";

/**
 * Format text with CJK typography rules using default or custom config.
 * This is the simplest entry point — markdown-aware, handles tables, protects code.
 *
 * @param text - The text to format
 * @param config - Configuration (defaults to `defaultConfig` with all rules enabled)
 * @param options - Additional options
 * @returns Formatted text
 */
export function format(
  text: string,
  config: CJKFormattingConfig = defaultConfig,
  options: FormatOptions = {}
): string {
  return formatMarkdown(text, config, options);
}
