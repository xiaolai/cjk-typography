# cjk-typography

Configurable CJK typography formatter for Chinese, Japanese, and Korean text. Handles spacing, punctuation, quotes, and letter-spacing -- zero dependencies, works in Node.js and browsers.

## What it does

```
学习Python,很有趣.    →    学习 Python，很有趣。
```

- Adds spaces between CJK and Latin characters
- Converts ASCII punctuation to fullwidth in CJK context
- Converts straight quotes to smart quotes (curly, corner brackets, or guillemets)
- Converts `--` to em-dashes `——` with proper spacing
- Normalizes fullwidth alphanumerics (`１２３` to `123`)
- Cleans up trailing spaces, excessive newlines, and consecutive punctuation
- **Markdown-aware** -- preserves code blocks, URLs, math, frontmatter, and tables
- **CSS letter-spacing** utility for improved CJK readability

## Install

```bash
npm install cjk-typography
# or
pnpm add cjk-typography
```

## Quick start

```ts
import { format } from "cjk-typography";

format("学习Python,很有趣.");
// → "学习 Python，很有趣。"

format('他说"你好世界"');
// → "他说\u201c你好世界\u201d"
```

## Custom configuration

```ts
import { format, defaultConfig } from "cjk-typography";

const config = {
  ...defaultConfig,
  fullwidthPunctuation: false,   // keep ASCII punctuation as-is
  cjkCornerQuotes: true,         // use 「」 for CJK quotes
  cjkEnglishSpacing: true,       // add spaces around Latin text
};

format('他说"你好"', config);
// → "他说「你好」"
```

## Markdown-aware formatting

When formatting markdown, code blocks, inline code, URLs, math expressions, frontmatter, wiki links, footnotes, and HTML tags are automatically preserved:

```ts
import { formatMarkdown, defaultConfig } from "cjk-typography";

const md = `
# 学习Python

这是一段\`code.example\`代码.

\`\`\`js
const x = 1; // untouched
\`\`\`

访问[链接](https://example.com)很方便.
`;

formatMarkdown(md, defaultConfig);
// Code blocks, inline code, and URLs are preserved.
// CJK text outside protected regions is formatted.
```

Tables are formatted cell-by-cell without breaking alignment or structure.

## CSS letter spacing

Import the CSS file to add configurable letter-spacing to CJK text:

```ts
import "cjk-typography/css";
```

```html
<span class="cjk-spacing">中文文本会有更好的可读性</span>
```

Control the amount with a CSS variable:

```css
:root {
  --cjk-letter-spacing: 0.05em; /* default */
}
```

Letter spacing is automatically disabled inside `<pre>` and `<code>` elements.

## API

### `format(text, config?, options?)`

The simplest entry point. Markdown-aware, handles tables, protects code.

```ts
format("学习Python,很有趣.")
// → "学习 Python，很有趣。"
```

### `formatMarkdown(text, config, options?)`

Same as `format()` but requires an explicit config.

### `formatSelection(text, config, options?)`

Format a text selection without markdown structure preservation. Use this for inline/partial text.

### `formatFile(text, config, options?)`

Alias for `formatMarkdown()`.

### `containsCJK(text)`

Returns `true` if the text contains any CJK characters (Han, Hiragana, Katakana, Hangul, Bopomofo).

### `defaultConfig`

The default configuration object. Spread it and override individual options:

```ts
const myConfig = { ...defaultConfig, fullwidthPunctuation: false };
```

### Individual rules

Every formatting rule is exported for advanced usage:

```ts
import { addCJKEnglishSpacing, normalizeFullwidthPunctuation } from "cjk-typography";

addCJKEnglishSpacing("学习Python")  // → "学习 Python"
```

See [docs/rules.md](docs/rules.md) for the complete rule reference.

## Configuration reference

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `ellipsisNormalization` | `boolean` | `true` | Normalize `. . .` to `...` |
| `newlineCollapsing` | `boolean` | `true` | Collapse 3+ newlines to 2 |
| `fullwidthAlphanumeric` | `boolean` | `true` | Convert `１２３` to `123` |
| `fullwidthPunctuation` | `boolean` | `true` | Convert `,` to `，` in CJK context |
| `fullwidthParentheses` | `boolean` | `false` | Convert `()` to `（）` for CJK content |
| `fullwidthBrackets` | `boolean` | `false` | Convert `[]` to `【】` for CJK content |
| `cjkEnglishSpacing` | `boolean` | `true` | Add space between CJK and Latin |
| `cjkParenthesisSpacing` | `boolean` | `false` | Add space between CJK and `()` |
| `currencySpacing` | `boolean` | `true` | Fix currency/unit spacing |
| `slashSpacing` | `boolean` | `false` | Remove spaces around `/` |
| `spaceCollapsing` | `boolean` | `true` | Collapse multiple spaces to one |
| `dashConversion` | `boolean` | `true` | Convert `--` to `——` in CJK context |
| `emdashSpacing` | `boolean` | `true` | Add spaces around `——` |
| `smartQuoteConversion` | `boolean` | `true` | Convert straight quotes to smart quotes |
| `quoteStyle` | `QuoteStyle` | `"curly"` | Target style: `"curly"`, `"corner"`, `"guillemets"` |
| `contextualQuotes` | `boolean` | `true` | Curly for CJK context, straight for Latin |
| `quoteSpacing` | `boolean` | `false` | Add spacing around double quotes |
| `singleQuoteSpacing` | `boolean` | `false` | Add spacing around single quotes |
| `cjkCornerQuotes` | `boolean` | `false` | Use `「」` for CJK-context quotes |
| `cjkNestedQuotes` | `boolean` | `false` | Use `『』` inside `「」` |
| `quoteToggleMode` | `string` | `"simple"` | `"simple"` (2-state) or `"full-cycle"` (4-state) |
| `consecutivePunctuationLimit` | `number` | `0` | Limit repeated punctuation (0=off) |
| `trailingSpaceRemoval` | `boolean` | `true` | Remove trailing spaces per line |

## Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `preserveTwoSpaceHardBreaks` | `boolean` | `false` | Keep two-space line endings (markdown hard breaks) |

## License

MIT
