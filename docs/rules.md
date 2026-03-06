# Formatting Rules Reference

cjk-typography applies formatting rules in a specific order across 5 groups. Each rule is individually configurable and can be used standalone via named exports.

## Processing pipeline

```
Input text
    │
    ├─ Detect table blocks (format cells individually)
    ├─ Find protected regions (code, URLs, math, etc.)
    ├─ Extract formattable segments
    │
    ▼
For each segment:
    Group 1: Universal rules
    Group 2: Fullwidth normalization
    Group 4: Dash & quote conversion  ← before spacing
    Group 3: Spacing rules
    Group 5: Cleanup rules
    │
    ▼
Reconstruct text (protected regions untouched)
```

The ordering is deliberate -- normalization must happen before spacing rules, and dash/quote conversion must precede spacing to avoid double-spacing around newly inserted characters.

---

## Group 1: Universal

These rules apply to all text, whether or not it contains CJK characters.

### `ellipsisNormalization`

Normalizes spaced dot patterns to standard ellipsis.

| Input | Output |
|-------|--------|
| `. . .` | `...` |
| `. . . .` | `...` |
| `...word` | `... word` |

**Function:** `normalizeEllipsis(text)`

### `newlineCollapsing`

Collapses 3 or more consecutive newlines to exactly 2. Also removes legacy `<br />` empty paragraph patterns.

| Input | Output |
|-------|--------|
| `a\n\n\n\nb` | `a\n\nb` |
| `a\n\n<br />\n\nb` | `a\n\nb` |

**Function:** `collapseNewlines(text)`

---

## Group 2: Fullwidth Normalization

These rules normalize fullwidth characters. They only run when the text contains CJK characters.

### `fullwidthAlphanumeric`

Converts fullwidth ASCII alphanumerics to their half-width equivalents.

| Input | Output |
|-------|--------|
| `１２３` | `123` |
| `ＡＢＣ` | `ABC` |
| `ａｂｃ` | `abc` |

**Function:** `normalizeFullwidthAlphanumeric(text)`

### `fullwidthPunctuation`

Converts ASCII punctuation (`, . ! ? ; :`) to fullwidth equivalents when adjacent to CJK characters. This is context-sensitive -- punctuation in pure Latin text is left alone.

| Input | Output | Reason |
|-------|--------|--------|
| `你好,世界.` | `你好，世界。` | Adjacent to CJK |
| `Hello, world.` | `Hello, world.` | Pure Latin context |
| `don't` | `don't` | No CJK context |

**Protections:**
- Escaped punctuation (`\,`) is never converted
- Ellipsis dots (`...`) are preserved
- Ordered list markers (`1.`, `10.`) at line start are preserved
- Punctuation inside technical subspans (URLs, versions, times, decimals) is preserved

**Function:** `normalizeFullwidthPunctuation(text)`

### `fullwidthParentheses`

Converts half-width parentheses to fullwidth when the content starts with a CJK character. Korean (Hangul) is excluded since Korean typography typically uses half-width parentheses.

| Input | Output |
|-------|--------|
| `(中文内容)` | `（中文内容）` |
| `(English)` | `(English)` |
| `(한국어)` | `(한국어)` |

**Function:** `normalizeFullwidthParentheses(text)`

**Default:** `false`

### `fullwidthBrackets`

Converts half-width brackets to fullwidth when the content starts with a CJK character.

| Input | Output |
|-------|--------|
| `[中文]` | `【中文】` |
| `[English]` | `[English]` |

**Function:** `normalizeFullwidthBrackets(text)`

**Default:** `false`

---

## Group 3: Spacing

These rules manage whitespace around mixed CJK/Latin text. They only run when CJK characters are present.

### `cjkEnglishSpacing`

Adds a single space between CJK characters and Latin letters or numbers. This is the most commonly desired CJK typography rule.

| Input | Output |
|-------|--------|
| `学习Python` | `学习 Python` |
| `Python很有趣` | `Python 很有趣` |
| `共100个` | `共 100 个` |
| `价格$100` | `价格 $100` |

The pattern also recognizes currency prefixes (`$`, `¥`, `€`, `£`, `₹`) and unit suffixes (`%`, `℃`, `℉`, `°C`).

**Function:** `addCJKEnglishSpacing(text)`

### `cjkParenthesisSpacing`

Adds space between CJK characters and half-width parentheses.

| Input | Output |
|-------|--------|
| `文本(内容)结尾` | `文本 (内容) 结尾` |

**Function:** `addCJKParenthesisSpacing(text)`

**Default:** `false`

### `currencySpacing`

Fixes spacing around currency symbols and units:
- Prefix currencies bind tight: `$ 100` becomes `$100`
- Unit suffixes bind tight: `50 %` becomes `50%`
- Postfix currency codes are spaced: `100USD` becomes `100 USD`

| Input | Output |
|-------|--------|
| `$ 100` | `$100` |
| `50 %` | `50%` |
| `100USD` | `100 USD` |
| `¥ 500` | `¥500` |

**Function:** `fixCurrencySpacing(text, postfixCurrency?)`

### `slashSpacing`

Removes spaces around slashes. Preserves `//` (URLs, comments).

| Input | Output |
|-------|--------|
| `项目 / 文件` | `项目/文件` |
| `http://example` | `http://example` |

**Function:** `fixSlashSpacing(text)`

**Default:** `false`

### `spaceCollapsing`

Collapses multiple consecutive spaces to a single space. Preserves leading indentation.

| Input | Output |
|-------|--------|
| `hello  world` | `hello world` |
| `    indented` | `    indented` |

**Function:** `collapseSpaces(text)`

---

## Group 4: Dash & Quote

These rules handle dash and quotation mark conversion. They run before spacing rules.

### `dashConversion`

Converts two or more hyphens (`--`) to Chinese em-dash (`——`) when at least one side is a CJK character. Spaces are added around the em-dash (controlled by `emdashSpacing`).

| Input | Output |
|-------|--------|
| `你好--世界` | `你好 —— 世界` |
| `hello--world` | `hello--world` |
| `你好--world` | `你好 —— world` |

**Function:** `convertDashes(text)`

### `emdashSpacing`

Ensures consistent spacing around existing `——` characters. Skips spacing next to CJK brackets.

| Input | Output |
|-------|--------|
| `你好——世界` | `你好 —— 世界` |
| `」——「` | `」——「` |

**Function:** `fixEmdashSpacing(text)`

### `smartQuoteConversion`

Converts straight quotes (`"` and `'`) to smart quotes. The behavior depends on several sub-options:

**Quote styles (`quoteStyle`):**

| Style | Double | Single |
|-------|--------|--------|
| `"curly"` | `""` | `''` |
| `"corner"` | `「」` | `『』` |
| `"guillemets"` | `«»` | `‹›` |

**Modes (for curly/corner styles):**

| `cjkCornerQuotes` | `contextualQuotes` | Behavior |
|---|---|---|
| `true` | any | Corner brackets for CJK, straight for Latin |
| `false` | `true` | Curly for CJK context, straight for Latin |
| `false` | `false` | Curly everywhere |

**Quote pairing algorithm:** Uses a stack-based approach (not regex) that correctly handles:
- Nested quotes: `"outer 'inner' outer"`
- Apostrophes: `don't`, `it's`, `l'amour`
- Primes: `5'10"` (feet/inches)
- Decade abbreviations: `'90s`
- CJK context detection (checks content and boundary characters)

**Functions:** `applyContextualQuotes(text, mode)`, `convertStraightToSmartQuotes(text, style)`

### `quoteSpacing` / `singleQuoteSpacing`

Adds spacing before opening quotes and after closing quotes, except adjacent to CJK punctuation or brackets.

| Input | Output |
|-------|--------|
| `word\u201cquote\u201dword` | `word \u201cquote\u201d word` |
| `，\u201cquote\u201d，` | `，\u201cquote\u201d，` |

**Functions:** `fixDoubleQuoteSpacing(text)`, `fixSingleQuoteSpacing(text)`

**Default:** `false`

### `cjkCornerQuotes`

When combined with `smartQuoteConversion`, converts quotes in CJK context to corner brackets `「」` instead of curly quotes.

### `cjkNestedQuotes`

Converts curly single quotes inside corner brackets to double corner brackets.

| Input | Output |
|-------|--------|
| `「text \u2018nested\u2019 text」` | `「text『nested』text」` |

**Function:** `convertNestedCornerQuotes(text)`

**Default:** `false`

---

## Group 5: Cleanup

Final cleanup passes.

### `consecutivePunctuationLimit`

Limits repeated CJK punctuation marks (`！`, `？`, `。`).

| Value | Input | Output |
|-------|-------|--------|
| `0` | `！！！` | `！！！` (no change) |
| `1` | `！！！` | `！` |
| `2` | `！！！` | `！！` |

**Function:** `limitConsecutivePunctuation(text, limit)`

**Default:** `0` (off)

### `trailingSpaceRemoval`

Removes trailing spaces at the end of each line. When `preserveTwoSpaceHardBreaks` is enabled, lines ending with 2+ spaces (markdown hard breaks) are preserved.

**Function:** `removeTrailingSpaces(text, options?)`

---

## Protected regions

The markdown parser identifies the following regions and excludes them from formatting:

| Region | Example | Protection |
|--------|---------|------------|
| Fenced code blocks | ` ```js ... ``` ` | Entire block |
| Inline code | `` `code` `` | Entire span |
| Indented code blocks | 4-space indent | Entire block |
| Link URLs | `[text](url)` | URL only (text is formatted) |
| Images | `![alt](url)` | Entire tag |
| Frontmatter | `---\n...\n---` | Entire block |
| HTML tags | `<div>`, `</p>` | Tag only |
| Wiki links | `[[target]]` | Entire link |
| Footnote definitions | `[^1]: ...` | Marker only |
| Footnote references | `[^1]` | Entire ref |
| Math blocks | `$$ ... $$` | Entire block |
| Inline math | `$ ... $` | Entire span |
| Thematic breaks | `---`, `***` | Entire line |

**Function:** `findProtectedRegions(text)`

---

## Technical subspan protection

Within CJK text, the Latin span scanner identifies runs of ASCII characters and protects "technical subspans" from punctuation conversion:

| Type | Example | What's protected |
|------|---------|-----------------|
| URL | `https://example.com` | Entire URL |
| Email | `user@example.com` | Entire address |
| Domain | `example.com` | Dots in domain |
| Version | `v1.2.3`, `1.2.3.4` | Dots between numbers |
| Decimal | `3.14` | Decimal point |
| Time | `12:30`, `1:30:00` | Colons |
| Thousands | `1,000,000` | Commas |

Pattern priority: More specific patterns (URLs, emails) match before general ones (decimals) to prevent partial matches.

**Functions:** `scanLatinSpans(text)`, `isInTechnicalSubspan(position, spans)`

---

## Table handling

Tables are detected and formatted cell-by-cell:

1. Table blocks are identified (header + delimiter + body rows)
2. The delimiter row (`| --- | --- |`) is never modified
3. Each cell's content is formatted independently
4. Cell padding (leading/trailing spaces) is preserved
5. Pipes inside inline code (`` `|` ``) are not treated as delimiters
6. Blockquote-prefixed tables are supported

---

## Unicode coverage

CJK character detection covers:

| Range | Characters |
|-------|-----------|
| CJK Unified Ideographs | U+4E00 -- U+9FFF |
| CJK Extension A | U+3400 -- U+4DBF |
| CJK Extensions B-G | U+20000 -- U+2CEAF (via Unicode properties) |
| CJK Compatibility | U+F900 -- U+FAFF |
| Hiragana | U+3040 -- U+309F |
| Katakana | U+30A0 -- U+30FF |
| Katakana Extensions | U+31F0 -- U+31FF |
| Hangul Syllables | U+AC00 -- U+D7AF |
| Hangul Jamo | U+1100 -- U+11FF |
| Hangul Compatibility | U+3130 -- U+318F |
| Bopomofo | U+3100 -- U+312F |
| Bopomofo Extended | U+31A0 -- U+31BF |

The `containsCJK()` function uses Unicode script property escapes (`\p{Script=Han}` etc.) for comprehensive detection including supplementary plane characters.

Surrogate pair handling is built into neighbor detection functions for correct behavior with Extension B-G characters.

---

## Using individual rules

Every rule function is exported and can be used independently:

```ts
import {
  addCJKEnglishSpacing,
  normalizeFullwidthPunctuation,
  convertDashes,
  containsCJK,
} from "cjk-typography";

// Use individual rules
let text = "学习Python,很有趣";
if (containsCJK(text)) {
  text = addCJKEnglishSpacing(text);
  text = normalizeFullwidthPunctuation(text);
}
```

Or use `applyRules()` to run the full rule pipeline on a single text segment (no markdown protection):

```ts
import { applyRules, defaultConfig } from "cjk-typography";

const result = applyRules("学习Python,很有趣.", defaultConfig);
```
