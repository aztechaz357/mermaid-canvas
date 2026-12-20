import type { LabelPlace, SequenceStatement } from './graph.ts';
import { encodeSequenceLabel, normalizeLabel } from './label.ts';
import { type Text, text } from './text.ts';
import { deleteStatement, eolOf, indentAt, type TextEdit, wholeLine } from './text-edit.ts';

type Statements = readonly SequenceStatement[];

/** 図から作れる枠。 */
export type WrapWord = 'alt' | 'opt' | 'loop';

/** シーケンス図の枠についての操作。 */
export type FrameOperation =
  /** 続いたメッセージを、新しい枠で囲む */
  | {
      readonly kind: 'wrapMessages';
      readonly edgeIds: readonly string[];
      readonly word: WrapWord;
      readonly title: string;
    }
  /** メッセージの前に、`else` などの区切りを入れる */
  | { readonly kind: 'splitFrame'; readonly edgeId: string; readonly title: string }
  /** 枠か区切りだけを外す。中身は残す */
  | { readonly kind: 'removeFrame'; readonly frameId: string }
  /** 枠か区切りの文字を変える。空なら消す */
  | { readonly kind: 'relabelFrame'; readonly frameId: string; readonly label: string };

/** 操作の後の文の並びと、そのための書き換え。 */
type Planned = { readonly statements: Statements; readonly edits: readonly TextEdit[] };

/** 区切りを入れられる枠と、区切りの言葉。 */
const DIVIDERS: Readonly<Record<string, string>> = {
  alt: 'else',
  par: 'and',
  par_over: 'and',
  critical: 'option',
};

const MISSING = text('The frame is not in the code', '枠が本文にありません');
const NEW_KEY = 'new';
const NOWHERE = { start: 0, end: 0 };

function newFrame(
  kind: 'block' | 'section',
  parent: string,
  word: string,
  title: string,
): SequenceStatement {
  const labelPlace: LabelPlace = { kind: 'absent', insertAt: 0 };
  const frame = { word, title: normalizeLabel(title), labelPlace, header: NOWHERE };
  const rest = word;
  return {
    ...{ kind, parent, rest, frame },
    ...{ range: NOWHERE, key: NEW_KEY, refs: [], edgeId: null, turns: [] },
  };
}

/** 枠の中にあるか。入れ子の内側も含む。 */
function isInside(statements: Statements, s: SequenceStatement, key: string): boolean {
  if (s.parent === key) return true;
  const parent = statements.find((p) => p.key !== null && p.key === s.parent);
  return parent ? isInside(statements, parent, key) : false;
}

/** メッセージが入っている枠と、そこに入れられる区切りの言葉。区切れなければ `null`。 */
export function dividerAt(statements: Statements, edgeId: string): string | null {
  const message = statements.find((s) => s.edgeId === edgeId);
  if (!message) return null;
  const around = statements.find((s) => s.key !== null && s.key === message.parent);
  const block =
    around?.kind === 'section' ? statements.find((s) => s.key === around.parent) : around;
  return (block?.kind === 'block' && DIVIDERS[block.frame?.word ?? '']) || null;
}

function wrap(
  source: string,
  statements: Statements,
  { edgeIds, word, title }: Extract<FrameOperation, { kind: 'wrapMessages' }>,
): Planned | Text {
  const chosen = statements.filter((s) => s.edgeId !== null && edgeIds.includes(s.edgeId));
  const [head] = chosen;
  if (!head || chosen.length !== edgeIds.length)
    return text('The message is not in the code', 'メッセージが本文にありません');
  // 入れ子の枠の中身を含めて選んだときは、いちばん外側の枠にそろえる
  const keys = [head.parent];
  for (let key = head.parent; key !== ''; ) {
    key = statements.find((s) => s.key === key)?.parent ?? '';
    keys.push(key);
  }
  const parent = keys.find((key) =>
    chosen.every((s) => isInside(statements, s, key) || key === ''),
  );
  const siblings = statements.filter((s) => s.parent === parent && s.kind !== 'section');
  const holds = (s: SequenceStatement) =>
    chosen.includes(s) ||
    (s.key !== null && chosen.some((c) => isInside(statements, c, s.key ?? '')));
  const first = siblings.findIndex(holds);
  const last = siblings.findLastIndex(holds);
  const inner = siblings.slice(first, last + 1);
  const [from, to] = [inner[0], inner.at(-1)];
  if (parent === undefined || !from || !to) return MISSING;
  const isAll = statements
    .filter((s) => s.kind === 'message' && s.range.start >= from.range.start)
    .filter((s) => s.range.end <= to.range.end)
    .every((s) => chosen.includes(s));
  if (!isAll)
    return text(
      'Select messages that follow one another, including every message of a frame between them',
      '続いたメッセージを選んでください。間に枠があれば、その中もすべて選びます',
    );

  const at = statements.indexOf(from);
  const moved = statements.map((s) => (inner.includes(s) ? { ...s, parent: NEW_KEY } : s));
  const label = encodeSequenceLabel(normalizeLabel(title));
  const line = eolOf(source) + indentAt(source, from.range.start);
  const body = source.slice(from.range.start, to.range.end);
  const breaks = [...body.matchAll(/\n(?=[ \t]*[^\s])/g)];
  return {
    statements: moved.toSpliced(at, 0, newFrame('block', parent, word, title)),
    edits: [
      {
        range: { start: from.range.start, end: from.range.start },
        insert: `${`${word} ${label}`.trimEnd()}${line}  `,
      },
      ...breaks.map(({ index }) => {
        const start = from.range.start + index + 1;
        return { range: { start, end: start }, insert: '  ' };
      }),
      { range: { start: to.range.end, end: to.range.end }, insert: `${line}end` },
    ],
  };
}

function split(
  source: string,
  statements: Statements,
  { edgeId, title }: Extract<FrameOperation, { kind: 'splitFrame' }>,
): Planned | Text {
  const at = statements.findIndex((s) => s.edgeId === edgeId);
  const message = statements[at];
  const word = dividerAt(statements, edgeId);
  const around = statements.find((s) => s.key !== null && s.key === message?.parent);
  if (!message || !word || !around)
    return text(
      'Select a message directly inside alt, par or critical',
      'alt、par、critical の枠のすぐ中にあるメッセージを選んでください',
    );
  if (!statements.slice(0, at).some((s) => s.parent === message.parent && s.kind === 'message'))
    return text(
      'There is no message before it in this part of the frame',
      'この区切りの中で、前にメッセージがありません',
    );
  const block = around.kind === 'section' ? around.parent : around.key;
  const indent = indentAt(source, around.range.start);
  const header = `${word} ${encodeSequenceLabel(normalizeLabel(title))}`.trimEnd();
  const own = indentAt(source, message.range.start);
  const { start } = message.range;
  const isOwnLine = wholeLine(source, message.range) !== null;
  const line = eolOf(source) + own;
  return {
    statements: statements
      .map((s, i) =>
        i >= at && s.parent === message.parent && s.kind !== 'section'
          ? { ...s, parent: NEW_KEY }
          : s,
      )
      .toSpliced(at, 0, newFrame('section', block ?? '', word, title)),
    edits: [
      isOwnLine
        ? {
            range: { start: start - own.length, end: start },
            insert: `${indent}${header}${line}`,
          }
        : { range: { start, end: start }, insert: `${header}${line}` },
    ],
  };
}

function remove(source: string, statements: Statements, frameId: string): Planned | Text {
  const at = statements.findIndex((s) => s.key === frameId);
  const target = statements[at];
  if (!target?.frame || !(target.kind === 'block' || target.kind === 'section')) return MISSING;
  const { header } = target.frame;
  if (target.kind === 'section') {
    const before = statements
      .slice(0, at)
      .findLast((s) => s.parent === target.parent && s.kind === 'section');
    const heir = before?.key ?? target.parent;
    return {
      statements: statements
        .filter((s) => s !== target)
        .map((s) => (s.parent === frameId ? { ...s, parent: heir } : s)),
      edits: [deleteStatement(source, header)],
    };
  }
  const sections = statements.filter((s) => s.parent === frameId && s.kind === 'section');
  const keys = [frameId, ...sections.map((s) => s.key)];
  const end = { start: target.range.end - 3, end: target.range.end };
  const lines = [header, ...sections.flatMap((s) => s.frame?.header ?? []), end];
  const deletions = lines.map((range) => deleteStatement(source, range));
  // 中身の字下げを、枠に合わせて戻す
  const inner = statements.find((s) => keys.includes(s.parent) && s.kind !== 'section');
  const depth = inner
    ? Math.max(
        0,
        indentAt(source, inner.range.start).length - indentAt(source, header.start).length,
      )
    : 0;
  const body = source.slice(header.end, end.start);
  const shifts = [...body.matchAll(/\n([ \t]*)(?=[^\s])/g)].flatMap(({ index, 1: space = '' }) => {
    const start = header.end + index + 1;
    const range = { start, end: start + Math.min(depth, space.length) };
    const isGone = deletions.some((d) => range.start < d.range.end && d.range.start < range.end);
    return isGone || range.end === range.start ? [] : [{ range, insert: '' }];
  });
  return {
    statements: statements
      .filter((s) => s !== target && !sections.includes(s))
      .map((s) => (keys.includes(s.parent) ? { ...s, parent: target.parent } : s)),
    edits: [...deletions, ...shifts],
  };
}

// @trace SPEC-SEQ-013 SPEC-SEQ-006
/** 枠についての操作を、文の並びと本文の書き換えにする。できなければ理由を返す。 */
export function planFrameEdit(
  source: string,
  statements: Statements,
  op: Exclude<FrameOperation, { kind: 'relabelFrame' }>,
): Planned | Text {
  if (op.kind === 'wrapMessages') return wrap(source, statements, op);
  if (op.kind === 'splitFrame') return split(source, statements, op);
  return remove(source, statements, op.frameId);
}
