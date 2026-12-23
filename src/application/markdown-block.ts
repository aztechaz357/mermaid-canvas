import type { Range } from '../domain/graph.ts';
import { applyEdits, type TextEdit } from '../domain/text-edit.ts';

/** Markdown の中の、mermaid のブロック。行は 0 から数える。 */
export type MermaidBlock = {
  /** ```mermaid の行 */
  readonly openLine: number;
  /** 閉じる ``` の行。閉じていなければ、文書の終わりの次の行 */
  readonly closeLine: number;
  /** 中の行から外す字下げの文字数。```mermaid の前にある文字の数 */
  readonly indent: number;
};

/** 本文の変化。`startLine` から `endLine` までの行を、`lines` 個の改行を含む文字に置き換えた */
export type LineChange = {
  readonly startLine: number;
  readonly endLine: number;
  readonly lines: number;
};

const OPEN = /^([ \t]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)?[ \t]*)(`{3,}|~{3,})[ \t]*([^\s`]*)/;
const CLOSE = /^[ \t]*(`{3,}|~{3,})[ \t]*$/;

const linesOf = (text: string) => {
  const lines = text.split('\n');
  // 最後の改行の後ろは、行に数えない
  if (text.endsWith('\n')) lines.pop();
  return lines;
};

// @trace SPEC-VSC-014
/** mermaid のブロックを、本文に現れた順に返す。ほかの言語のブロックの中は見ない。 */
export function mermaidBlocks(text: string): MermaidBlock[] {
  const lines = linesOf(text);
  const blocks: MermaidBlock[] = [];
  let open: { fence: string; line: number; indent: number; isMermaid: boolean } | null = null;
  lines.forEach((line, i) => {
    if (open) {
      const close = CLOSE.exec(line);
      const fence = close?.[1] ?? '';
      if (fence[0] !== open.fence[0] || fence.length < open.fence.length) return;
      if (open.isMermaid) blocks.push({ openLine: open.line, closeLine: i, indent: open.indent });
      open = null;
      return;
    }
    const found = OPEN.exec(line);
    if (!found) return;
    const [, before = '', fence = '', info = ''] = found;
    open = { fence, line: i, indent: before.length, isMermaid: info.toLowerCase() === 'mermaid' };
  });
  if (open !== null) {
    const { line, indent, isMermaid } = open;
    if (isMermaid) blocks.push({ openLine: line, closeLine: lines.length, indent });
  }
  return blocks;
}

/** その行を含むブロック。なければ `null`。 */
export function blockAt(text: string, line: number): MermaidBlock | null {
  return mermaidBlocks(text).find((b) => b.openLine <= line && line <= b.closeLine) ?? null;
}

/** 中の 1 行ごとの、外の本文での始まりと、外した字下げの文字数、中の本文での始まり。 */
function rowsOf(text: string, { openLine, closeLine, indent }: MermaidBlock) {
  const lines = linesOf(text);
  const starts: number[] = [];
  let at = 0;
  for (const line of lines) {
    starts.push(at);
    at += line.length + 1;
  }
  const stripped = (line: string) => Math.min(indent, /^[ \t]*/.exec(line)?.[0].length ?? 0);
  let inner = 0;
  const rows = lines.slice(openLine + 1, closeLine).map((line, i) => {
    const k = stripped(line);
    const row = { outer: starts[openLine + 1 + i] ?? 0, strip: k, inner, text: line.slice(k) };
    inner += row.text.length + 1;
    return row;
  });
  // 中の終わりは、閉じる行の字下げの後ろ。閉じていなければ文書の終わり
  const close = lines[closeLine];
  const end =
    close === undefined
      ? { outer: text.length, strip: 0, inner }
      : { outer: starts[closeLine] ?? text.length, strip: stripped(close), inner };
  return { rows, end };
}

// @trace SPEC-VSC-014
/** ブロックの中の本文。字下げを外し、どの行も改行で終える。 */
export function blockText(text: string, block: MermaidBlock): string {
  return rowsOf(text, block)
    .rows.map((row) => `${row.text}\n`)
    .join('');
}

/** 中の本文での位置を、外の本文での位置にする関数を作る。 */
function outerOffset(text: string, block: MermaidBlock) {
  const { rows, end } = rowsOf(text, block);
  return (offset: number) => {
    const row = rows.findLast((r) => r.inner <= offset) ?? end;
    const at = offset >= end.inner ? end : row;
    return at.outer + at.strip + (offset - at.inner);
  };
}

// @trace SPEC-VSC-018
/** ブロックの中の本文の範囲を、Markdown の本文の範囲にする。 */
export function outerRanges(text: string, block: MermaidBlock, ranges: readonly Range[]): Range[] {
  const outerOf = outerOffset(text, block);
  return ranges.map(({ start, end }) => ({ start: outerOf(start), end: outerOf(end) }));
}

// @trace SPEC-VSC-019
/** Markdown の本文での位置を、ブロックの中の本文での位置にする。中の行でなければ `null`。 */
export function innerOffset(text: string, block: MermaidBlock, offset: number): number | null {
  const row = rowsOf(text, block).rows.find(
    (r) => r.outer <= offset && offset <= r.outer + r.strip + r.text.length,
  );
  return row ? row.inner + Math.max(0, offset - row.outer - row.strip) : null;
}

// @trace SPEC-VSC-015 SPEC-VSC-017
/** ブロックの中の本文への書き換えを、Markdown の本文への書き換えにする。足す行には字下げを付ける。 */
export function outerEdits(
  text: string,
  block: MermaidBlock,
  edits: readonly TextEdit[],
): TextEdit[] {
  const { rows } = rowsOf(text, block);
  const pad = ' '.repeat(block.indent);
  const outerOf = outerOffset(text, block);
  // 最後の改行まで消すと、閉じる ``` が同じ行に付いてしまうので、改行を足す
  const inner = rows.map((r) => `${r.text}\n`).join('');
  const isOpenEnd = /[^\n]$/.test(applyEdits(inner, edits));
  const last = Math.max(...edits.map((e) => e.range.end));
  return edits.map(({ range, insert }): TextEdit => {
    const outer: Range = { start: outerOf(range.start), end: outerOf(range.end) };
    const closed = isOpenEnd && range.end === last ? `${insert}\n` : insert;
    return { range: outer, insert: closed.replaceAll('\n', `\n${pad}`) };
  });
}

// @trace SPEC-VSC-016
/**
 * 本文が変わった後の、同じ行の場所。変化は、後ろのものから順に並んでいること。
 * その行を含む変化なら、変化の始まりの行にする。
 */
export function trackLine(line: number, changes: readonly LineChange[]): number {
  return changes.reduce((now, { startLine, endLine, lines }) => {
    if (endLine < now) return now + lines - (endLine - startLine);
    if (startLine <= now) return Math.min(now, startLine);
    return now;
  }, line);
}
