/**
 * Markdown Protected Region Scanner
 *
 * Identifies regions in markdown text that must be excluded from CJK
 * formatting: code blocks, URLs, math, wiki links, frontmatter, etc.
 */

export interface ProtectedRegion {
  start: number;
  end: number;
  type:
    | "fenced_code"
    | "inline_code"
    | "indented_code"
    | "link_url"
    | "image"
    | "frontmatter"
    | "html_tag"
    | "wiki_link"
    | "footnote_ref"
    | "footnote_def"
    | "math_block"
    | "math_inline"
    | "thematic_break";
}

export interface TextSegment {
  start: number;
  end: number;
  text: string;
}

export function isInsideRegion(pos: number, regions: ProtectedRegion[]): boolean {
  return regions.some((r) => pos >= r.start && pos < r.end);
}

export function findProtectedRegions(text: string): ProtectedRegion[] {
  const regions: ProtectedRegion[] = [];
  let match;

  // 1. Frontmatter
  const frontmatterMatch = text.match(/^---\r?\n[\s\S]*?\r?\n---/);
  if (frontmatterMatch) {
    regions.push({ start: 0, end: frontmatterMatch[0].length, type: "frontmatter" });
  }

  // 1b. Thematic breaks
  const thematicBreakRegex = /^[ \t]*([-*_])(?:[ \t]*\1){2,}[ \t]*$/gm;
  while ((match = thematicBreakRegex.exec(text)) !== null) {
    if (!isInsideRegion(match.index, regions)) {
      regions.push({ start: match.index, end: match.index + match[0].length, type: "thematic_break" });
    }
  }

  // 2. Fenced code blocks
  const fencedCodeRegex = /^(`{3,}|~{3,})([^\n]*)\n([\s\S]*?)^\1[ \t]*$/gm;
  while ((match = fencedCodeRegex.exec(text)) !== null) {
    regions.push({ start: match.index, end: match.index + match[0].length, type: "fenced_code" });
  }

  // 3. Inline code
  const inlineCodeRegex = /(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g;
  while ((match = inlineCodeRegex.exec(text)) !== null) {
    if (!isInsideRegion(match.index, regions)) {
      regions.push({ start: match.index, end: match.index + match[0].length, type: "inline_code" });
    }
  }

  // 4. Images
  const imageRegex = /!\[[^\]]*\]\([^)]+\)/g;
  while ((match = imageRegex.exec(text)) !== null) {
    if (!isInsideRegion(match.index, regions)) {
      regions.push({ start: match.index, end: match.index + match[0].length, type: "image" });
    }
  }

  // 5. Link URLs (protect URL part only)
  const linkRegex = /\[([^\]]*)\]\(([^)]+)\)/g;
  while ((match = linkRegex.exec(text)) !== null) {
    if (!isInsideRegion(match.index, regions)) {
      const urlStart = match.index + match[1].length + 3;
      const urlEnd = match.index + match[0].length - 1;
      regions.push({ start: urlStart, end: urlEnd, type: "link_url" });
    }
  }

  // 6. HTML tags
  const htmlTagRegex = /<[a-zA-Z][^>]*>|<\/[a-zA-Z][^>]*>/g;
  while ((match = htmlTagRegex.exec(text)) !== null) {
    if (!isInsideRegion(match.index, regions)) {
      regions.push({ start: match.index, end: match.index + match[0].length, type: "html_tag" });
    }
  }

  // 7. Wiki links
  const wikiLinkRegex = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g;
  while ((match = wikiLinkRegex.exec(text)) !== null) {
    if (!isInsideRegion(match.index, regions)) {
      regions.push({ start: match.index, end: match.index + match[0].length, type: "wiki_link" });
    }
  }

  // 8. Footnote definitions
  const footnoteDefRegex = /^\[\^[^\]]+\]:/gm;
  while ((match = footnoteDefRegex.exec(text)) !== null) {
    if (!isInsideRegion(match.index, regions)) {
      regions.push({ start: match.index, end: match.index + match[0].length, type: "footnote_def" });
    }
  }

  // 9. Footnote references
  const footnoteRefRegex = /\[\^[^\]]+\]/g;
  while ((match = footnoteRefRegex.exec(text)) !== null) {
    if (!isInsideRegion(match.index, regions)) {
      regions.push({ start: match.index, end: match.index + match[0].length, type: "footnote_ref" });
    }
  }

  // 10. Math blocks
  const mathBlockRegex = /\$\$[\s\S]*?\$\$/g;
  while ((match = mathBlockRegex.exec(text)) !== null) {
    if (!isInsideRegion(match.index, regions)) {
      regions.push({ start: match.index, end: match.index + match[0].length, type: "math_block" });
    }
  }

  // 11. Inline math
  const mathInlineRegex = /(?<!\$)\$(?!\$)([^$\n]+)\$(?!\$)/g;
  while ((match = mathInlineRegex.exec(text)) !== null) {
    if (!isInsideRegion(match.index, regions)) {
      regions.push({ start: match.index, end: match.index + match[0].length, type: "math_inline" });
    }
  }

  // 12. Indented code blocks
  const lines = text.split("\n");
  let pos = 0;
  let inIndentedBlock = false;
  let blockStart = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const isIndented = /^( {4}|\t)/.test(line) && line.trim().length > 0;
    const isBlankLine = line.trim().length === 0;

    if (isIndented && !isInsideRegion(pos, regions)) {
      if (!inIndentedBlock) {
        let prevNonBlank = i - 1;
        while (prevNonBlank >= 0 && lines[prevNonBlank].trim() === "") prevNonBlank--;
        const isListContinuation =
          prevNonBlank >= 0 && /^[\s]*(?:[-*+]|\d+\.)/.test(lines[prevNonBlank]);
        if (!isListContinuation) {
          inIndentedBlock = true;
          blockStart = pos;
        }
      }
    } else if (!isBlankLine && inIndentedBlock) {
      regions.push({ start: blockStart, end: pos, type: "indented_code" });
      inIndentedBlock = false;
    }

    pos += line.length + 1;
  }

  if (inIndentedBlock) {
    regions.push({ start: blockStart, end: text.length, type: "indented_code" });
  }

  regions.sort((a, b) => a.start - b.start);
  return regions;
}

export function extractFormattableSegments(
  text: string,
  protectedRegions: ProtectedRegion[]
): TextSegment[] {
  const segments: TextSegment[] = [];
  let currentPos = 0;

  for (const region of protectedRegions) {
    if (region.start > currentPos) {
      segments.push({ start: currentPos, end: region.start, text: text.slice(currentPos, region.start) });
    }
    currentPos = region.end;
  }

  if (currentPos < text.length) {
    segments.push({ start: currentPos, end: text.length, text: text.slice(currentPos) });
  }

  return segments;
}

export function reconstructText(
  originalText: string,
  formattedSegments: TextSegment[],
  protectedRegions: ProtectedRegion[]
): string {
  const parts: { start: number; text: string }[] = [];

  for (const region of protectedRegions) {
    parts.push({ start: region.start, text: originalText.slice(region.start, region.end) });
  }
  for (const segment of formattedSegments) {
    parts.push({ start: segment.start, text: segment.text });
  }

  parts.sort((a, b) => a.start - b.start);
  return parts.map((p) => p.text).join("");
}
