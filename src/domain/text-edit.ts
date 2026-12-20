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
