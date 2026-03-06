# Architecture

This document describes the internal architecture of cjk-typography -- the module structure, data flow, and key design decisions.

## Module map

```
src/
├── index.ts              Public API, format() convenience function
├── types.ts              CJKFormattingConfig, FormatOptions, defaultConfig
├── formatter.ts          Pipeline orchestrator (markdown → segments → rules → reconstruct)
├── rules.ts              60+ formatting rules in 5 ordered groups
├── markdownParser.ts     Protected region scanner (code, URLs, math, etc.)
├── latinSpanScanner.ts   Latin span + technical subspan detection
├── quotePairing.ts       Stack-based quote pairing algorithm
├── tableParser.ts        Table cell splitting (respects escapes + code spans)
└── cjk-letter-spacing.css  CSS utility for CJK letter spacing
```

## Data flow

### Full pipeline (`formatMarkdown`)

```
formatMarkdown(text, config, options)
│
├─ findProtectedRegions(text)
│   → ProtectedRegion[] (code, URLs, math, frontmatter, etc.)
│
├─ detectTableBlocks(text, protectedRegions)
│   → TableBlock[] (header + delimiter + body)
│
├─ For non-table regions:
│   └─ formatMarkdownWithoutTables(text, config, options)
│       ├─ findProtectedRegions(text)
│       ├─ extractFormattableSegments(text, protectedRegions)
│       ├─ For each segment:
│       │   └─ applyRules(segment.text, config, options)
│       └─ reconstructText(originalText, formattedSegments, protectedRegions)
│
├─ For table regions:
│   └─ formatTableBlock(tableText, config, options)
│       ├─ Split into lines
│       ├─ Skip delimiter row
│       └─ For each cell in each row:
│           └─ formatMarkdownWithoutTables(cellContent, config, options)
│
└─ trimEnd() + strip trailing backslashes
```

### Rule application (`applyRules`)

```
applyRules(text, config, options)
│
├─ Group 1: Universal
│   └─ normalizeEllipsis (if enabled)
│
├─ if containsCJK(text):
│   │
│   ├─ Group 2: Fullwidth Normalization
│   │   ├─ normalizeFullwidthAlphanumeric
│   │   ├─ normalizeFullwidthPunctuation  ← uses latinSpanScanner
│   │   └─ normalizeFullwidthBrackets
│   │
│   ├─ Group 4: Dash & Quote (before spacing!)
│   │   ├─ convertDashes
│   │   ├─ fixEmdashSpacing
│   │   ├─ applyContextualQuotes or convertStraightToSmartQuotes
│   │   ├─ convertNestedCornerQuotes
│   │   └─ fixDoubleQuoteSpacing, fixSingleQuoteSpacing
│   │
│   ├─ Group 3: Spacing
│   │   ├─ addCJKEnglishSpacing
│   │   ├─ addCJKParenthesisSpacing
│   │   ├─ normalizeFullwidthParentheses
│   │   ├─ fixCurrencySpacing
│   │   └─ fixSlashSpacing
│   │
│   └─ Group 5: CJK Cleanup
│       └─ limitConsecutivePunctuation
│
├─ Group 5: Universal Cleanup
│   ├─ collapseSpaces
│   └─ removeTrailingSpaces
│
└─ Group 1: Universal (tail)
    └─ collapseNewlines
```

## Key design decisions

### 1. Protected regions first

Before any formatting, the markdown parser scans the entire text and identifies regions that must not be modified. This prevents corruption of code blocks, URLs, math expressions, and other structural markdown.

Protected regions are detected in a specific order -- fenced code blocks before inline code, images before links (to avoid protecting only the URL part of an image). Each region check skips positions already inside a previously detected region.

### 2. Segment-based formatting

Text is split into "formattable segments" (the gaps between protected regions). Each segment is formatted independently, then the full text is reconstructed by interleaving protected regions and formatted segments in their original order.

This approach means formatting rules never see code blocks or URLs -- they only operate on prose text.

### 3. Table cell-by-cell formatting

Tables require special handling because:
- The delimiter row (`| --- | --- |`) must never be modified
- Pipes (`|`) are structural and must be preserved
- Cell content should be formatted but cell padding should be kept
- Pipes inside inline code (`` `|` ``) must not be treated as delimiters

The formatter detects table blocks (header + delimiter + body), then formats each cell's content independently through the full `formatMarkdownWithoutTables` pipeline.

### 4. Rule ordering

Groups 4 (dash/quote) runs before Group 3 (spacing) because:
- Dash conversion (`--` to `——`) changes character positions
- Quote conversion changes character types
- Spacing rules need to see the final characters to insert spaces correctly

If spacing ran first, newly converted em-dashes or smart quotes would lack proper spacing.

### 5. Context-sensitive punctuation

The `normalizeFullwidthPunctuation` rule doesn't blindly convert all ASCII punctuation. It checks neighbors:
- Left neighbor is CJK? Convert.
- Right neighbor is CJK? Convert.
- Both neighbors are Latin? Keep as-is.

This means `Hello, world.` stays unchanged even in a document that contains CJK text elsewhere.

### 6. Technical subspan protection

The Latin span scanner (`latinSpanScanner.ts`) identifies runs of ASCII characters between CJK text and marks "technical subspans" within them:

```
"版本v1.2.3已发布"
      ↑     ↑
  latinSpan: "v1.2.3"
  subspan:   versionLike at [0,6]
```

When `normalizeFullwidthPunctuation` encounters a period inside this version string, `isInTechnicalSubspan()` returns `true` and the period is preserved.

Pattern priority matters -- URLs are matched before domains, versions before decimals. Once a range is claimed by a pattern, later patterns cannot overlap it.

### 7. Stack-based quote pairing

The quote pairing algorithm in `quotePairing.ts` uses a stack (not regex) to match opening and closing quotes. This correctly handles:

```
"outer 'inner' outer"
↑open         ↑close
       ↑open ↑close
```

Before pairing, the tokenizer filters out:
- **Apostrophes**: letter + `'` + letter (`don't`, `it's`)
- **Primes**: digit + `'` or digit + `"` (`5'10"`)
- **Decades**: non-digit + `'` + two digits (`'90s`)

CJK involvement is determined by checking:
1. Does the quoted content contain CJK characters?
2. Is the character before the opening quote CJK?
3. Is the character after the closing quote CJK?

If any of these are true, the pair is flagged as CJK-involved and may receive different quote glyphs.

### 8. `containsCJK` gates most rules

The `containsCJK()` function uses Unicode script property escapes for comprehensive detection:

```ts
/\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Hangul}|\p{Script=Bopomofo}/u
```

If a text segment contains no CJK characters, Groups 2-4 and CJK-specific cleanup are skipped entirely. Only universal rules (ellipsis, space collapsing, newline collapsing, trailing spaces) apply to pure Latin text.

### 9. Korean exclusion for bracket conversion

Fullwidth parentheses and brackets conversion excludes Korean (Hangul) because Korean typography conventions typically use half-width parentheses. The character class `CJK_NO_KOREAN` is used for these rules while `CJK_ALL` (including Hangul) is used for spacing rules.

### 10. Surrogate pair awareness

Functions that inspect character neighbors (`getLeftNeighbor`, `getRightNeighbor`) handle UTF-16 surrogate pairs correctly. CJK Extension B-G characters (U+20000+) are encoded as surrogate pairs in JavaScript strings -- the neighbor functions detect and combine these pairs before checking if a character is CJK.

## File responsibilities

### `formatter.ts`

The pipeline orchestrator. Knows about markdown structure (tables, protected regions) but delegates actual formatting to `rules.ts`. This separation means `rules.ts` never needs to worry about markdown syntax.

### `rules.ts`

Pure text transformation functions. Each rule is a standalone function that takes text and returns modified text. `applyRules()` chains them together based on config. No markdown awareness -- that's the formatter's job.

### `markdownParser.ts`

Identifies 13 types of protected regions using regex patterns. Detection order matters -- fenced code first, then inline code, then images before links. Returns an array of `{ start, end, type }` ranges that the formatter uses to extract formattable segments.

### `latinSpanScanner.ts`

Identifies ASCII character runs between CJK text and finds technical subspans (URLs, versions, decimals, times, thousands) within them. Used by `normalizeFullwidthPunctuation` to avoid converting periods in `v1.2.3` or commas in `1,000,000`.

### `quotePairing.ts`

Stack-based quote tokenization and pairing. Distinguishes quotes from apostrophes, primes, and decades. Determines CJK involvement for each quote pair. Used by `applyContextualQuotes()` for smart quote conversion.

### `tableParser.ts`

Splits table rows on pipe characters, respecting backslash escapes and inline code spans. Used by the formatter to process table cells individually.

### `types.ts`

Type definitions and the default configuration object. No logic -- just data.
