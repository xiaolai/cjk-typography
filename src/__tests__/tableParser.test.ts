import { describe, it, expect } from "vitest";
import { splitTableCells } from "../tableParser";

describe("splitTableCells", () => {
  it("splits simple cells", () => {
    expect(splitTableCells("a|b|c")).toEqual(["a", "b", "c"]);
  });

  it("handles leading pipe", () => {
    expect(splitTableCells("|a|b|c|")).toEqual(["", "a", "b", "c", ""]);
  });

  it("handles empty cells", () => {
    expect(splitTableCells("||")).toEqual(["", "", ""]);
  });

  it("preserves cell content with spaces", () => {
    expect(splitTableCells(" hello | world ")).toEqual([" hello ", " world "]);
  });

  it("respects escaped pipes", () => {
    expect(splitTableCells("a\\|b|c")).toEqual(["a\\|b", "c"]);
  });

  it("respects backslash not before pipe", () => {
    expect(splitTableCells("a\\n|b")).toEqual(["a\\n", "b"]);
  });

  it("respects single-backtick code spans", () => {
    expect(splitTableCells("`a|b`|c")).toEqual(["`a|b`", "c"]);
  });

  it("respects double-backtick code spans", () => {
    expect(splitTableCells("``a|b``|c")).toEqual(["``a|b``", "c"]);
  });

  it("handles mismatched backtick lengths", () => {
    // `` opens code, single ` doesn't close it, so pipe inside is protected
    expect(splitTableCells("``a`|b``|c")).toEqual(["``a`|b``", "c"]);
  });

  it("handles single cell (no pipes)", () => {
    expect(splitTableCells("hello")).toEqual(["hello"]);
  });

  it("handles empty string", () => {
    expect(splitTableCells("")).toEqual([""]);
  });

  it("handles CJK content", () => {
    expect(splitTableCells("中文|日本語")).toEqual(["中文", "日本語"]);
  });

  it("handles consecutive escaped characters", () => {
    expect(splitTableCells("a\\\\|b")).toEqual(["a\\\\", "b"]);
  });

  it("handles escape at end", () => {
    expect(splitTableCells("a\\")).toEqual(["a\\"]);
  });

  it("handles code span at end without close", () => {
    // unclosed code span — pipe inside is still protected
    expect(splitTableCells("`a|b")).toEqual(["`a|b"]);
  });
});
