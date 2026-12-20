import type { FlowGraph, Note } from './graph.ts';
import { normalizeLabel } from './label.ts';
import type { EditPlan } from './plan-edit.ts';
import { text } from './text.ts';

/** メモを足す操作。`after` は、シーケンス図で、すぐ下に足すメッセージ */
export type AddNote = {
  readonly kind: 'addNote';
  /** 付ける相手。クラス図の全体へのメモでは空 */
  readonly targets: readonly string[];
  readonly label: string;
  readonly after?: string;
};
export type NoteOperation =
  AddNote | { readonly kind: 'relabelNote'; readonly noteId: string; readonly label: string };

export const EMPTY_NOTE = text(
  'A note cannot be empty. Delete it instead',
  'メモを空にはできません。要らなければ削除してください',
);
export const MISSING_NOTE = text('The note is not in the code', 'メモが本文にありません');
export const NO_NOTES = text(
  'Flowcharts have no syntax for notes',
  'フローチャートには、メモを書けません',
);

/** 消すメモが、すべて本文にあるか。 */
export const hasNotes = ({ notes = [] }: FlowGraph, ids: readonly string[] = []) =>
  ids.every((id) => notes.some((n) => n.id === id));

/** 複数行で書いたメモは、行を分けたまま書く。空の行は Mermaid が除くので、`<br>` で書く。 */
function writeLines(
  label: string,
  lineBreak: string,
  encodeText: (line: string) => string,
): string {
  // `end note` で始まる行は、メモの終わりと読まれる
  const encode = (line: string) =>
    encodeText(line).replace(/^[eE](?=nd note)/i, (c) => `#${c.charCodeAt(0)};`);
  const lines = label.split('\n');
  return lines
    .map((line, i) => {
      if (i === lines.length - 1) return encode(line);
      return encode(line) + (lines[i + 1] === '' ? '<br>' : lineBreak);
    })
    .join('');
}

// @trace SPEC-NOTE-003 SPEC-NOTE-005
/** メモの文字だけを書き換える。 */
export function planNoteLabel(
  graph: FlowGraph,
  noteId: string,
  written: string,
  encode: (label: string) => string,
): EditPlan {
  const note: Note | undefined = graph.notes?.find((n) => n.id === noteId);
  if (!note) return { ok: false, reason: MISSING_NOTE };
  const { place } = note;
  if (place.kind === 'locked') return { ok: false, reason: place.reason };
  const label = normalizeLabel(written);
  if (label === '') return { ok: false, reason: EMPTY_NOTE };
  if (label === note.label) return { ok: true, edits: [] };
  const { range, before, after, lineBreak } = place;
  const encoded = lineBreak === undefined ? encode(label) : writeLines(label, lineBreak, encode);
  return { ok: true, edits: [{ range, insert: before + encoded + after }] };
}
