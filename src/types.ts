/**
 * Quote style for smart quote conversion.
 * - "curly": "" '' (typographic quotes)
 * - "corner": 「」『』 (CJK corner brackets)
 * - "guillemets": «» ‹› (French-style quotes)
 */
export type QuoteStyle = "curly" | "corner" | "guillemets";

/**
 * Full configuration for CJK text formatting.
 * Every option defaults to `true` (or a sensible default) via `defaultConfig`.
 */
export interface CJKFormattingConfig {
  // Group 1: Universal
  /** Normalize ". . ." to "..." */
  ellipsisNormalization: boolean;
  /** Collapse 3+ consecutive newlines to 2 */
  newlineCollapsing: boolean;

  // Group 2: Fullwidth Normalization
  /** Convert fullwidth alphanumerics (１２３ → 123, Ａ → A) */
  fullwidthAlphanumeric: boolean;
  /** Convert ASCII punctuation to fullwidth when adjacent to CJK */
  fullwidthPunctuation: boolean;
  /** Convert () to （） when content is CJK */
  fullwidthParentheses: boolean;
  /** Convert [] to 【】 when content is CJK */
  fullwidthBrackets: boolean;

  // Group 3: Spacing
  /** Add space between CJK and Latin/numbers */
  cjkEnglishSpacing: boolean;
  /** Add space between CJK and half-width parentheses */
  cjkParenthesisSpacing: boolean;
  /** Fix currency symbol spacing ($100, 50%) */
  currencySpacing: boolean;
  /** Remove spaces around slashes (preserves URLs) */
  slashSpacing: boolean;
  /** Collapse multiple spaces to single */
  spaceCollapsing: boolean;

  // Group 4: Dash & Quote
  /** Convert -- to —— when adjacent to CJK */
  dashConversion: boolean;
  /** Add spaces around em-dashes */
  emdashSpacing: boolean;
  /** Enable smart quote conversion */
  smartQuoteConversion: boolean;
  /** Target quote style */
  quoteStyle: QuoteStyle;
  /** Contextual quotes: curly for CJK, straight for Latin */
  contextualQuotes: boolean;
  /** Add spacing around double quotes */
  quoteSpacing: boolean;
  /** Add spacing around single quotes */
  singleQuoteSpacing: boolean;
  /** Use corner brackets 「」 for CJK quotes */
  cjkCornerQuotes: boolean;
  /** Use nested corner brackets 『』 inside 「」 */
  cjkNestedQuotes: boolean;
  /** Toggle mode: "simple" (2-state) or "full-cycle" (4-state) */
  quoteToggleMode: "simple" | "full-cycle";

  // Group 5: Cleanup
  /** Limit consecutive punctuation (0=off, 1=single, 2=double) */
  consecutivePunctuationLimit: number;
  /** Remove trailing spaces at end of lines */
  trailingSpaceRemoval: boolean;
}

/** Options for formatting functions */
export interface FormatOptions {
  /** Preserve two-space hard breaks at end of lines (markdown convention) */
  preserveTwoSpaceHardBreaks?: boolean;
}

/**
 * Default configuration with all formatting rules enabled.
 */
export const defaultConfig: CJKFormattingConfig = {
  // Group 1: Universal
  ellipsisNormalization: true,
  newlineCollapsing: true,
  // Group 2: Fullwidth Normalization
  fullwidthAlphanumeric: true,
  fullwidthPunctuation: true,
  fullwidthParentheses: false,
  fullwidthBrackets: false,
  // Group 3: Spacing
  cjkEnglishSpacing: true,
  cjkParenthesisSpacing: false,
  currencySpacing: true,
  slashSpacing: false,
  spaceCollapsing: true,
  // Group 4: Dash & Quote
  dashConversion: true,
  emdashSpacing: true,
  smartQuoteConversion: true,
  quoteStyle: "curly",
  contextualQuotes: true,
  quoteSpacing: false,
  singleQuoteSpacing: false,
  cjkCornerQuotes: false,
  cjkNestedQuotes: false,
  quoteToggleMode: "simple",
  // Group 5: Cleanup
  consecutivePunctuationLimit: 0,
  trailingSpaceRemoval: true,
};
