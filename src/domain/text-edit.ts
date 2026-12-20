import type { Range } from './graph.ts';

/** 本文の 1 か所の書き換え。 */
export type TextEdit = { readonly range: Range; readonly insert: string };

/** 書き換えを本文に適用する。範囲は重ならないこと。 */
export function applyEdits(source: string, edits: readonly TextEdit[]): string {
  return [...edits]
    .sort((a, b) => b.range.start - a.range.start)
    .reduce(
      (s, { range, insert }) => s.slice(0, range.start) + insert + s.slice(range.end),
      source,
    );
}

/** 本文で使われている改行コード。 */
export const eolOf = (source: string) => (source.includes('\r\n') ? '\r\n' : '\n');

/** その位置の行の字下げ。 */
export function indentAt(source: string, at: number): string {
  const lineStart = source.lastIndexOf('\n', at - 1) + 1;
  return /^[ \t]*/.exec(source.slice(lineStart, at))?.[0] ?? '';
}

/** その文だけが書かれた行なら、前の改行から行末までの範囲。 */
export function wholeLine(source: string, statement: Range): Range | null {
  const before = /\r?\n[ \t]*$/.exec(source.slice(0, statement.start));
  const after = /^[ \t]*;?[ \t]*(?=\r?\n|$)/.exec(source.slice(statement.end));
  return before && after ? { start: before.index, end: statement.end + after[0].length } : null;
}

/** 文を消す。その行にほかの文がなければ、行ごと消す。 */
export function deleteStatement(source: string, statement: Range): TextEdit {
  const line = wholeLine(source, statement);
  if (line) return { range: line, insert: '' };
  const separator = /^[ \t]*;[ \t]*/.exec(source.slice(statement.end))?.[0] ?? '';
  return { range: { start: statement.start, end: statement.end + separator.length }, insert: '' };
}
