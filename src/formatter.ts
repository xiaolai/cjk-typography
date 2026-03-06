/**
 * Main CJK Text Formatter
 *
 * Formats markdown text while preserving code blocks, URLs, tables, and
 * other protected regions. Orchestrates the pipeline:
 * parse -> segment -> apply rules -> reconstruct.
 */

import type { CJKFormattingConfig, FormatOptions } from "./types";
import {
  findProtectedRegions,
  extractFormattableSegments,
  reconstructText,
  isInsideRegion,
  type TextSegment,
} from "./markdownParser";
import { applyRules } from "./rules";
import { splitTableCells } from "./tableParser";

interface TableBlock {
  start: number;
  end: number;
}

interface LineInfo {
  start: number;
  text: string;
  lineBreak: string;
}

function splitLines(text: string): LineInfo[] {
  const chunks = text.split(/(\r?\n)/);
  const lines: LineInfo[] = [];
  let offset = 0;

  for (let i = 0; i < chunks.length; i += 2) {
    const lineText = chunks[i]!;
    const lineBreak = chunks[i + 1] ?? "";
    lines.push({ start: offset, text: lineText, lineBreak });
    offset += lineText.length + lineBreak.length;
  }

  return lines;
}

function splitBlockquotePrefix(line: string): { prefix: string; content: string } {
  const match = line.match(/^(\s*(?:>\s*)*)/)!;
  const prefix = match[1];
  return { prefix, content: line.slice(prefix.length) };
}

function isTableDelimiterRow(content: string): boolean {
  return /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(content);
}

function hasPipeOutsideCode(content: string): boolean {
  return splitTableCells(content).length > 1;
}

function detectTableBlocks(text: string, protectedRegions: Array<{ start: number; end: number }>): TableBlock[] {
  const lines = splitLines(text);
  const blocks: TableBlock[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const { prefix, content } = splitBlockquotePrefix(line.text);

    if (isInsideRegion(line.start, protectedRegions)) { i += 1; continue; }
    if (!isTableDelimiterRow(content)) { i += 1; continue; }
    if (i === 0) { i += 1; continue; }

    const header = lines[i - 1];
    const headerSplit = splitBlockquotePrefix(header.text);
    if (headerSplit.prefix !== prefix) { i += 1; continue; }
    if (isInsideRegion(header.start, protectedRegions)) { i += 1; continue; }
    if (!hasPipeOutsideCode(headerSplit.content)) { i += 1; continue; }

    let endLine = i;
    let j = i + 1;
    while (j < lines.length) {
      const bodyLine = lines[j];
      const bodySplit = splitBlockquotePrefix(bodyLine.text);
      if (bodySplit.prefix !== prefix) break;
      if (bodySplit.content.trim().length === 0) break;
      if (isInsideRegion(bodyLine.start, protectedRegions)) break;
      if (!hasPipeOutsideCode(bodySplit.content)) break;
      if (isTableDelimiterRow(bodySplit.content)) break;
      endLine = j;
      j += 1;
    }

    const start = header.start;
    const endLineInfo = lines[endLine];
    const end = endLineInfo.start + endLineInfo.text.length + endLineInfo.lineBreak.length;
    blocks.push({ start, end });
    i = endLine + 1;
  }

  return blocks;
}

function formatMarkdownWithoutTables(
  text: string,
  config: CJKFormattingConfig,
  options: FormatOptions = {},
  precomputedRegions?: Array<{ start: number; end: number; type: string }>
): string {
  const protectedRegions = precomputedRegions ?? findProtectedRegions(text);
  const segments = extractFormattableSegments(text, protectedRegions);
  const formattedSegments: TextSegment[] = segments.map((segment) => ({
    ...segment,
    text: applyRules(segment.text, config, options),
  }));
  return reconstructText(text, formattedSegments, protectedRegions);
}

function formatTableBlock(
  tableText: string,
  config: CJKFormattingConfig,
  options: FormatOptions = {}
): string {
  const lines = splitLines(tableText);

  let delimiterIndex = -1;
  for (let i = 0; i < lines.length; i += 1) {
    const split = splitBlockquotePrefix(lines[i].text);
    if (isTableDelimiterRow(split.content)) { delimiterIndex = i; break; }
  }

  return lines
    .map((line, idx) => {
      if (idx === delimiterIndex) return line.text + line.lineBreak;

      const { prefix, content } = splitBlockquotePrefix(line.text);
      const cells = splitTableCells(content);
      if (cells.length <= 1) return line.text + line.lineBreak;

      const nextCells = cells.map((cell) => {
        const match = cell.match(/^(\s*)([\s\S]*?)(\s*)$/)!;
        const leading = match[1];
        const core = match[2];
        const trailing = match[3];
        const formatted = formatMarkdownWithoutTables(core, config, options);
        const safe = formatted.replace(/\r?\n/g, "");
        return `${leading}${safe}${trailing}`;
      });

      return `${prefix}${nextCells.join("|")}${line.lineBreak}`;
    })
    .join("");
}

/**
 * Format markdown text with CJK typography rules.
 * Preserves code blocks, URLs, frontmatter, and other protected regions.
 */
export function formatMarkdown(
  text: string,
  config: CJKFormattingConfig,
  options: FormatOptions = {}
): string {
  const protectedRegions = findProtectedRegions(text);
  const tableBlocks = detectTableBlocks(text, protectedRegions);

  let out: string;

  if (tableBlocks.length === 0) {
    out = formatMarkdownWithoutTables(text, config, options, protectedRegions);
  } else {
    out = "";
    let cursor = 0;
    for (const block of tableBlocks) {
      if (block.start > cursor) {
        out += formatMarkdownWithoutTables(text.slice(cursor, block.start), config, options);
      }
      out += formatTableBlock(text.slice(block.start, block.end), config, options);
      cursor = block.end;
    }
    if (cursor < text.length) {
      out += formatMarkdownWithoutTables(text.slice(cursor), config, options);
    }
  }

  return out.trimEnd().replace(/\\+$/, "");
}

/**
 * Format a selection of text (no markdown structure preservation).
 */
export function formatSelection(
  text: string,
  config: CJKFormattingConfig,
  options: FormatOptions = {}
): string {
  return applyRules(text, config, options);
}

/**
 * Format entire file content (alias for formatMarkdown).
 */
export function formatFile(
  content: string,
  config: CJKFormattingConfig,
  options: FormatOptions = {}
): string {
  return formatMarkdown(content, config, options);
}
