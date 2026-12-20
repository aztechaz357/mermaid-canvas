import type { FlowGraph } from '../domain/graph.ts';
import { centerOf } from './geometry.ts';
import type { NoteBox } from './layout-engine.ts';
import { type TextLine, textLines } from './text-lines.ts';

// Mermaid 13 の標準の配色と同じもの
export const NOTE_FILL = '#fff5ad';
export const NOTE_STROKE = '#facc15';
export const NOTE_INK = '#28253d';

const FONT = 14;

/** 文字のまわりの余白。図の種類ごとに、Mermaid と同じ広さにする。 */
export function notePadding({ state, classes }: FlowGraph): number {
  if (state) return 15;
  return classes ? 6 : 10;
}

/** 状態遷移図のメモは、Mermaid がこの幅で折り返す。 */
export const STATE_NOTE_WIDTH = 200;
/** シーケンス図で `wrap:` と書いたメモを折り返す幅。 */
export const WRAP_WIDTH = 150;

export type NoteLook = {
  /** 相手につなぐ点線の、線と間の長さ */
  readonly dash: number;
  readonly borderWidth: number;
  /** クラス図のメモは、左にそろえる */
  readonly align: 'start' | 'middle';
};

export function noteLook({ classes, sequence }: FlowGraph): NoteLook {
  return {
    dash: classes ? 2 : 5,
    borderWidth: sequence ? 1 : 2,
    align: classes ? 'start' : 'middle',
  };
}

/** メモの文字の、各行の場所。 */
export function noteLines({ box, text }: NoteBox, { align }: NoteLook): TextLine[] {
  const center = centerOf(box);
  return textLines(text, align === 'start' ? { ...center, x: box.x + 6 } : center, FONT);
}

/** 行の終わりに来てもよい切れ目で分けた、文字のまとまり。日本語は 1 文字ずつ分ける。 */
const PIECES = /\s+|[^\s\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]+|./gsu;
/** 行のはじめに置かない文字。 */
const NO_START = /^[、。，．・：；？！ー）」』】〕］｝,.!?)\]}]/u;

/** 幅に収まるように折り返す。1 つのまとまりが幅を超えるときだけ、その途中で切る。 */
export function wrapLines(text: string, limit: number, widthOf: (s: string) => number): string {
  const wrapLine = (line: string): string[] => {
    const lines: string[] = [];
    let now = '';
    const push = (piece: string) => {
      const next = now + piece;
      if (now === '' || widthOf(next.trimEnd()) <= limit || NO_START.test(piece)) now = next;
      else {
        lines.push(now.trimEnd());
        now = piece.trimStart();
      }
    };
    for (const piece of line.match(PIECES) ?? []) {
      if (widthOf(piece) <= limit) push(piece);
      else for (const letter of piece) push(letter);
    }
    return [...lines, now.trimEnd()];
  };
  return text.split('\n').flatMap(wrapLine).join('\n');
}
