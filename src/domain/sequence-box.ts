import { lineEndAt } from './append-line.ts';
import { CSS_COLORS } from './css-colors.ts';
import type { FlowGraph, SequenceBox, SequenceFrame, SequenceStatement } from './graph.ts';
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
  'This participant cannot be placed there without breaking a box. Change it in the code, or remove the box first',
  '囲み（box）を壊さずに、そこへは動かせません。コードで変えるか、先に囲みを外してください',
);
const CREATED = text(
  'Participants that appear partway (create) cannot be moved into, out of or past a box. Change it in the code',
  '途中で現れる参加者（create）は、囲みに出し入れできません。コードで変えてください',
);
const USED_ABOVE = text(
  'A participant used above a box cannot be moved into it. Change it in the code',
  '囲み（box）より前で使われている参加者は、中に入れられません。コードで変えてください',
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

/** 参加者が入っている囲みの `key`。なければ `null` */
export const boxHolding = (boxes: readonly SequenceBox[], id: string): string | null =>
  boxes.find((b) => b.members.includes(id))?.key ?? null;

// @trace SPEC-SEQ-023
/** 1 つ左（-1）か右（1）へ動かした先。囲みの境目では、並びを変えずに、まず出入りだけをする。 */
export function stepParticipant(
  { nodes, sequence }: FlowGraph,
  id: string,
  by: -1 | 1,
): { readonly to: number; readonly boxKey: string | null } {
  const at = nodes.findIndex((n) => n.id === id);
  const boxes = sequence?.boxes ?? [];
  const now = boxHolding(boxes, id);
  const neighbor = nodes[at + by];
  const next = neighbor ? boxHolding(boxes, neighbor.id) : null;
  if (now === next) return { to: at + by, boxKey: now };
  return { to: at, boxKey: now === null ? next : null };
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

/** その文が入っている、いちばん外側の枠。枠の中でなければ、その文。 */
function outermost(statements: Statements, s: SequenceStatement): SequenceStatement {
  const parent = statements.find((p) => p.key !== null && p.key === s.parent);
  return parent ? outermost(statements, parent) : s;
}

/** 参加者の宣言を、ほかの枠に入っていないものから選ぶ。 */
const declarationOf = (statements: Statements, id: string) =>
  statements.find((s) => s.kind === 'participant' && s.parent === '' && refersTo(s, id));

function declarationLine(source: string, statements: Statements, id: string): string {
  const own = declarationOf(statements, id);
  return own ? source.slice(own.range.start, own.range.end) : `participant ${id}`;
}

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
  const first = firstOf(statements, order[at] ?? '');
  if (!first) return null;
  const anchor = outermost(statements, first);
  // 同じ文で先に現れる参加者は、並びを保つために一緒に宣言する
  const lead = order
    .slice(0, at)
    .filter((id) => (firstOf(statements, id)?.range.start ?? 0) >= anchor.range.start);
  const declare = (id: string) => declarationLine(source, statements, id);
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

// @trace SPEC-SEQ-023
/**
 * 参加者の宣言を、`order` の並びになる所へ移す。`boxKey` の囲みの中か、`null` なら外に置く。
 * ほかの宣言と囲みは、できるだけ動かさない。
 */
export function planBoxMove(
  source: string,
  statements: Statements,
  order: readonly string[],
  id: string,
  boxKey: string | null,
): TextEdit[] | Text {
  const own = statements.filter((s) => s.kind === 'participant' && refersTo(s, id));
  const isCreated = (other: string) => firstOf(statements, other)?.kind === 'moment';
  if (isCreated(id)) return CREATED;
  // 何度も宣言していれば、Mermaid は、名前を付けた最後のものを使う。なければ、はじめのもの
  const kept =
    own.findLast(({ range }) => /\sas\s|@\{/i.test(source.slice(range.start, range.end))) ?? own[0];
  const line = kept ? source.slice(kept.range.start, kept.range.end) : `participant ${id}`;
  const rest = statements.filter((s) => !own.includes(s));
  /** 宣言を消した後で、はじめて現れる文を囲む、いちばん外側の文 */
  const firstPlace = (other: string | undefined) => {
    const first = other === undefined ? undefined : firstOf(rest, other);
    return first && outermost(statements, first);
  };
  const removals = own.map((s) => deleteStatement(source, s.range));
  const at = order.indexOf(id);
  const used = firstPlace(id);
  const lineAfter = (s: SequenceStatement, lines: readonly string[]) => {
    const separator = eolOf(source) + indentAt(source, s.range.start);
    const end = lineEndAt(source, s.range.end);
    return { range: { start: end, end }, insert: lines.map((l) => separator + l).join('') };
  };
  const lineBefore = (s: SequenceStatement, lines: readonly string[]) => {
    const { start } = s.range;
    const separator = eolOf(source) + indentAt(source, start);
    return { range: { start, end: start }, insert: lines.map((l) => l + separator).join('') };
  };
  /** `before` の行の後ろに足しても、`next` より前になるか */
  const fits = (before: SequenceStatement, next: SequenceStatement | undefined) =>
    !next || lineEndAt(source, before.range.end) <= next.range.start;

  if (boxKey !== null) {
    const box = statements.find((s) => s.key === boxKey);
    if (!box) return CROSSES_BOX;
    if (used && used.range.start < box.range.start) return USED_ABOVE;
    const declared = (ids: readonly string[]) =>
      ids.flatMap(
        (other) =>
          rest.find((s) => s.kind === 'participant' && s.parent === boxKey && refersTo(s, other)) ??
          [],
      );
    const before = declared(order.slice(0, at)).at(-1);
    const [next] = declared(order.slice(at + 1));
    const isBeside = (s: SequenceStatement | undefined, other: string | undefined) =>
      !!s && other !== undefined && refersTo(s, other);
    if (!isBeside(before, order[at - 1]) && !isBeside(next, order[at + 1])) return CROSSES_BOX;
    /** その場所で宣言すると、ほかの参加者が現れる順と合わせて `order` の並びになるか */
    const isInOrder = ({ range }: TextEdit) =>
      order.every((other, i) => {
        const first = i === at ? undefined : firstOf(rest, other);
        return !first || first.range.start < range.start === i < at;
      });
    const places = [
      ...(before && fits(before, next) ? [lineAfter(before, [line])] : []),
      ...(next ? [lineBefore(next, [line])] : []),
    ];
    const place = places.find(isInOrder);
    return place ? [...removals, place] : CROSSES_BOX;
  }

  const isDeclaration = (s: SequenceStatement) => s.kind === 'participant' || isBox(s);
  const earliest = (places: readonly (SequenceStatement | undefined)[]) =>
    places.flatMap((s) => s ?? []).toSorted((a, b) => a.range.start - b.range.start)[0];
  /** `next` の前に置く。`next` より後で現れる参加者は、並びを保つために、先に宣言する */
  const placeBefore = (next: SequenceStatement | undefined) => {
    const lead = order.slice(0, at).filter((other) => {
      const first = firstPlace(other);
      return next !== undefined && first !== undefined && first.range.start >= next.range.start;
    });
    if (lead.some(isCreated)) return CREATED;
    if (lead.some((other) => boxAround(statements, other) !== null)) return CROSSES_BOX;
    const moved = lead.flatMap((other) => declarationOf(statements, other) ?? []);
    const lines = [...lead.map((other) => declarationLine(source, statements, other)), line];
    const deletions = [...removals, ...moved.map((s) => deleteStatement(source, s.range))];
    // 前の宣言か囲みのすぐ後ろに置き、次の文の上のコメントを離さない
    const before = lead.length === 0 ? firstPlace(order[at - 1]) : undefined;
    const edits =
      before && ((isDeclaration(before) && fits(before, next)) || !next)
        ? [...deletions, lineAfter(before, lines)]
        : next && [...deletions, lineBefore(next, lines)];
    return edits ? { edits, moved } : CROSSES_BOX;
  };
  const next = earliest([firstPlace(order[at + 1]), used]);
  // メッセージの間で宣言しなくて済むなら、はじめのメッセージの前で宣言する
  const talk = earliest(order.map(firstPlace).filter((s) => s && !isDeclaration(s)));
  const early = placeBefore(earliest([next, talk]));
  if ('edits' in early && early.moved.length === 0) return early.edits;
  const planned = placeBefore(next);
  return 'edits' in planned ? planned.edits : planned;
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
