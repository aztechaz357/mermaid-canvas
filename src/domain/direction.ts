import type { FlowGraph, Range } from './graph.ts';
import type { EditPlan } from './plan-edit.ts';
import { text } from './text.ts';

/** 見出しに書く向き。`TB` と `TD` は同じ向き */
export const DIRECTIONS = ['TB', 'TD', 'BT', 'LR', 'RL'] as const;
export type DirectionWord = (typeof DIRECTIONS)[number];

export type DirectionChange = { readonly kind: 'setDirection'; readonly direction: DirectionWord };

/** 見出しの向きを書いた場所。 */
export type DirectionPlace = {
  readonly word: DirectionWord;
  /** 向きの部分。省いてあれば、見出しの終わりの長さ 0 の範囲 */
  readonly range: Range;
};

/** 向きの代わりに書ける記号 */
const SIGNS: Readonly<Record<string, DirectionWord>> = { '>': 'LR', '<': 'RL', '^': 'BT', v: 'TB' };

// @trace SPEC-EDIT-022
/** `graph TD` のような見出しから、向きを読む。省くと `TB` になる。 */
export function directionPlace(source: string, header: Range): DirectionPlace | null {
  const { end } = header;
  const written = /^\S+\s+(\S+)$/.exec(source.slice(header.start, end))?.[1];
  if (written === undefined) return { word: 'TB', range: { start: end, end } };
  const word = DIRECTIONS.find((d) => d === written) ?? SIGNS[written];
  return word ? { word, range: { start: end - written.length, end } } : null;
}

// @trace SPEC-EDIT-022 SPEC-EDIT-023
/** 見出しの向きだけを書き換える。 */
export function planDirection(graph: FlowGraph, { direction }: DirectionChange): EditPlan {
  const place = graph.directionPlace;
  if (!place)
    return {
      ok: false,
      reason: text('The code has no flowchart header', 'フローチャートの見出しが本文にありません'),
    };
  if (place.word === direction) return { ok: true, edits: [] };
  const { range } = place;
  const insert = range.start === range.end ? ` ${direction}` : direction;
  return { ok: true, edits: [{ range, insert }] };
}
