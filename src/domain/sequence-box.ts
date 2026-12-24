import { CSS_COLORS } from './css-colors.ts';
import type { SequenceFrame, SequenceStatement } from './graph.ts';
import { encodeSequenceLabel, normalizeLabel } from './label.ts';
import { type Planned, wrapLines } from './sequence-frame.ts';
import { type Text, text } from './text.ts';
import { deleteStatement, eolOf, indentAt, type TextEdit } from './text-edit.ts';

type Statements = readonly SequenceStatement[];

/** 図に出ている題の `key`。ほかの枠の `key` は `/` で始まる */
export const TITLE_KEY = 'title';

/** 参加者の囲み（`box`）と、図の題についての操作。 */
export type BoxOperation =
  /** となり合った参加者を、新しい囲みに入れる */
  | {
      readonly kind: 'boxParticipants';
      readonly nodeIds: readonly string[];
      readonly title: string;
    }
  | { readonly kind: 'addTitle'; readonly title: string };

export const CROSSES_BOX = text(
  'A participant cannot be moved across the edge of a box here. Change it in the code, or remove the box first',
  '囲み（box）の境目をまたいでは動かせません。コードで変えるか、先に囲みを外してください',
);
export const ABOVE_BOX = text(
  'A message cannot be moved above the participants declared in a box',
  '囲み（box）の中の宣言より前には動かせません',
);

/** その文で参加者がはじめて現れたら、参加者の列ができるか。 */
export const introduces = (s: SequenceStatement) =>
  s.kind !== 'activation' && (s.kind !== 'moment' || /^create/i.test(s.rest));

const refersTo = (s: SequenceStatement, id: string) => s.refs.some((r) => r.id === id);
export const firstOf = (statements: Statements, id: string) =>
  statements.find((s) => introduces(s) && refersTo(s, id));
export const isBox = (s: SequenceStatement) => s.kind === 'block' && s.frame?.word === 'box';
export const isTitle = (s: SequenceStatement) => s.frame?.word === 'title';

/** 参加者を宣言している囲みの `key`。なければ `null` */
export function boxAround(statements: Statements, id: string): string | null {
  const keys = statements.filter(isBox).map((s) => s.key);
  return statements.find((s) => keys.includes(s.parent) && refersTo(s, id))?.parent ?? null;
}

const COLOR_FIRST = new RegExp(`^(?:(?:rgb|hsl)a?\\(|(?:${CSS_COLORS})(?![\\w-]))`, 'i');

/** 見出しの前に置く言葉。色の名前で始まる見出しは、そのままでは色と読まれる */
const boxPrefix = (label: string) => (COLOR_FIRST.test(label) ? 'transparent ' : '');

/** 囲みの見出しを、書かれている所にそのまま入れられる形にする。 */
export function encodeBoxLabel(source: string, frame: SequenceFrame, label: string): string {
  const encoded = encodeSequenceLabel(label);
  const before = source.slice(frame.header.start, frame.header.end);
  const isColored = frame.color !== undefined || /^box\s+transparent\b/i.test(before);
  return (isColored ? '' : boxPrefix(label)) + encoded;
}

/** 参加者の宣言を、ほかの枠に入っていないものから選ぶ。 */
const declarationOf = (statements: Statements, id: string) =>
  statements.find((s) => s.kind === 'participant' && s.parent === '' && refersTo(s, id));

/**
 * `at` 番目から `ids` の順に並ぶように、はじめの参加者が現れる所の前で宣言する。もとの宣言は消す。
 * `head` があれば、`ids` をその囲みに入れる。
 */
export function declareAt(
  source: string,
  statements: Statements,
  order: readonly string[],
  at: number,
  ids: readonly string[],
  head?: string,
): { readonly anchor: SequenceStatement; readonly edits: readonly TextEdit[] } | null {
  const outermost = (s: SequenceStatement): SequenceStatement => {
    const parent = statements.find((p) => p.key !== null && p.key === s.parent);
    return parent ? outermost(parent) : s;
  };
  const first = firstOf(statements, order[at] ?? '');
  if (!first) return null;
  const anchor = outermost(first);
  // 同じ文で先に現れる参加者は、並びを保つために一緒に宣言する
  const lead = order
    .slice(0, at)
    .filter((id) => (firstOf(statements, id)?.range.start ?? 0) >= anchor.range.start);
  const declare = (id: string) => {
    const own = declarationOf(statements, id);
    return own ? source.slice(own.range.start, own.range.end) : `participant ${id}`;
  };
  const lines = [
    ...lead.map(declare),
    ...(head === undefined
      ? ids.map(declare)
      : [head, ...ids.map((id) => `  ${declare(id)}`), 'end']),
  ];
  const moved = [...lead, ...ids].flatMap((id) => declarationOf(statements, id) ?? []);
  const line = eolOf(source) + indentAt(source, anchor.range.start);
  const { start } = anchor.range;
  return {
    anchor,
    edits: [
      moved.includes(anchor)
        ? { range: anchor.range, insert: lines.join(line) }
        : { range: { start, end: start }, insert: lines.join(line) + line },
      ...moved.filter((s) => s !== anchor).map((s) => deleteStatement(source, s.range)),
    ],
  };
}

function newBox(title: string): SequenceStatement {
  const place = { start: 0, end: 0 };
  return {
    ...{ kind: 'block', range: place, parent: '', key: 'new', refs: [], edgeId: null },
    ...{ rest: 'box', turns: [] },
    frame: {
      word: 'box',
      title: normalizeLabel(title),
      labelPlace: { kind: 'absent', insertAt: 0 },
      header: place,
    },
  };
}

// @trace SPEC-SEQ-019 SPEC-SEQ-020
/** となり合った参加者を囲む。続いた宣言ならその場で囲み、そうでなければ囲みの中で宣言する。 */
export function planBox(
  source: string,
  statements: Statements,
  order: readonly string[],
  { nodeIds, title }: Extract<BoxOperation, { kind: 'boxParticipants' }>,
): Planned | Text {
  const at = nodeIds.map((id) => order.indexOf(id)).sort((a, b) => a - b);
  const [low = -1] = at;
  if (low < 0) return text('The participant is not in the code', '参加者が本文にありません');
  if (at.some((place, i) => place !== low + i))
    return text('Select participants next to each other', 'となり合った参加者を選んでください');
  if (nodeIds.some((id) => boxAround(statements, id) !== null))
    return text(
      'A selected participant is already in a box',
      'すでに囲み（box）に入っている参加者がいます',
    );
  const ids = order.slice(low, low + at.length);
  const firsts = ids.flatMap((id) => firstOf(statements, id) ?? []);
  if (firsts.some((s) => s.kind === 'moment'))
    return text(
      'Participants that appear partway (create) cannot be put in a box',
      '途中で現れる参加者（create）は、囲めません',
    );
  const label = normalizeLabel(title);
  const head = `box ${boxPrefix(label)}${encodeSequenceLabel(label)}`.trimEnd();
  const [from, to] = [firsts[0], firsts.at(-1)];
  if (!from || !to) return text('The participant is not in the code', '参加者が本文にありません');
  const start = statements.indexOf(from);
  const isTidy = firsts.every(
    (s, i) => s.kind === 'participant' && s.parent === '' && statements[start + i] === s,
  );
  if (isTidy) {
    return {
      statements: statements.toSpliced(start, 0, newBox(title)),
      edits: wrapLines(source, from.range, to.range, head),
    };
  }
  const declared = declareAt(source, statements, order, low, ids, head);
  if (!declared) return text('The participant is not in the code', '参加者が本文にありません');
  return {
    statements: statements.toSpliced(statements.indexOf(declared.anchor), 0, newBox(title)),
    edits: declared.edits,
  };
}

// @trace SPEC-SEQ-018
/** 題の文をすべて消す。残すと、前に書いた題が出てくる。 */
export const removeTitles = (source: string, statements: Statements): TextEdit[] =>
  statements.filter(isTitle).map((s) => deleteStatement(source, s.range));
