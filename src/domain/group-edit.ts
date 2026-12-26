import { appendLine } from './append-line.ts';
import type { ChainMention, FlowGraph, Frame, FramePlace, Range } from './graph.ts';
import { encodeLabel, encodeStateLabel, normalizeLabel } from './label.ts';
import type { EditPlan, GraphOperation } from './plan-edit.ts';
import { rewriteTargets } from './remove.ts';
import { type Text, text } from './text.ts';
import { eolOf, indentAt, removeLines, type TextEdit, wholeLine } from './text-edit.ts';

/** サブグラフか入れ子の状態についての操作。 */
export type GroupOperation = Extract<
  GraphOperation,
  { kind: 'wrapNodes' | 'removeFrame' | 'relabelFrame' }
>;

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });
const isSame = (a: Range, b: Range) => a.start === b.start && a.end === b.end;

export const MISSING = text('The frame is not in the code', '枠が本文にありません');
const EMPTY_TITLE = text('A label cannot be empty', 'ラベルを空にはできません');
export const IN_CODE = text(
  'Change this frame in the code, because it is split with -- or written in two or more places',
  '-- で区切った枠や、2 か所以上に書いた枠は、コードで変えてください',
);

/** 閉じる行の前に、文を足す。 */
export function insertInside(
  source: string,
  { close, last }: FramePlace,
  lines: string[],
): TextEdit {
  const eol = eolOf(source);
  const isOwnLine = wholeLine(source, close) !== null;
  const outer = indentAt(source, close.start);
  const isLastOwnLine = last !== null && wholeLine(source, last) !== null;
  const inner = isLastOwnLine ? indentAt(source, last.start) : `${outer}  `;
  const at = isOwnLine ? close.start - outer.length : close.start;
  const written = lines.map((l) => (l === '' ? '' : inner + l)).join(eol) + eol;
  return {
    range: { start: at, end: at },
    insert: isOwnLine ? written : eol + written + outer,
  };
}

const headerOf = (graph: FlowGraph, id: string, title: string) =>
  graph.state
    ? `state "${encodeStateLabel(title)}" as ${id} {`
    : `subgraph ${id}[${encodeLabel(title, false)}]`;

function wrap(
  source: string,
  graph: FlowGraph,
  { nodeIds, frameId, title: written }: Extract<GraphOperation, { kind: 'wrapNodes' }>,
): EditPlan {
  const title = normalizeLabel(written);
  if (title === '') return refuse(EMPTY_TITLE);
  const nodes = nodeIds.map((id) => graph.nodes.find((n) => n.id === id));
  // 空の枠が図に出るのは、レーンだけ
  if ((nodes.length === 0 && !graph.swimlane) || nodes.includes(undefined))
    return refuse(text('What you are wrapping is not in the code', '囲むものが本文にありません'));
  if (nodes.some((n) => n?.shape === 'start' || n?.shape === 'end'))
    return refuse(
      text(
        'A start or end cannot be wrapped. Select only states',
        '開始と終了は囲めません。状態だけを選んでください',
      ),
    );
  const around = new Set(nodeIds.map((id) => graph.frames.find((f) => f.nodeIds.includes(id))));
  if (around.size > 1)
    return refuse(
      text('Select only items in the same frame', '同じ枠の中にあるものだけを選んでください'),
    );
  const [parent] = around;
  if (parent && !parent.place) return refuse(IN_CODE);
  const lines = [
    headerOf(graph, frameId, title),
    ...nodeIds.map((id) => `  ${id}`),
    graph.state ? '}' : 'end',
  ];
  if (parent?.place) return accept(insertInside(source, parent.place, lines));
  // 続きの行も、足す行と同じ字下げにそろえる
  const indent = graph.lastStatement ? indentAt(source, graph.lastStatement.start) : '  ';
  const edit = appendLine(source, graph, lines.join(eolOf(source) + indent));
  return edit ? accept(edit) : refuse(MISSING);
}

/** ノードを書いた 1 か所。`line` は、ID だけの行ならその範囲 */
type Place = {
  readonly id: string;
  readonly parent: string | null;
  readonly line: Range | null;
};

function placesOf(graph: FlowGraph): Place[] {
  const place = (m: ChainMention, range: Range, parent: string | null): Place => ({
    id: m.id,
    parent,
    line: isSame(m.idRange, range) ? range : null,
  });
  return [
    ...graph.statements.flatMap((s) =>
      s.kind === 'chain' ? s.groups.flat().map((m) => place(m, s.range, s.parent)) : [],
    ),
    ...(graph.state?.statements ?? []).flatMap((s) => {
      if (s.kind === 'state') return [place(s.mention, s.range, s.parent)];
      return s.kind === 'transition' ? [s.from, s.to].map((m) => place(m, s.range, s.parent)) : [];
    }),
  ];
}

/** 枠に入れるためだけに書かれていて、枠を外すと要らなくなる行。 */
function looseLines(graph: FlowGraph, frame: Frame): Range[] {
  let places = placesOf(graph);
  return places.flatMap((p) => {
    const { line } = p;
    if (!line || p.parent !== frame.id) return [];
    const rest = places.filter((o) => o !== p);
    const isWritten = rest.some(
      (o) => o.id === p.id && (o.parent === frame.parent || o.parent === frame.id),
    );
    if (!isWritten) return [];
    places = rest;
    return [line];
  });
}

function unwrap(source: string, graph: FlowGraph, frame: Frame, place: FramePlace): EditPlan {
  const { id } = frame;
  const statements = graph.state?.statements ?? [];
  if (
    graph.edges.some((e) => e.from === id || e.to === id) ||
    (!graph.state && placesOf(graph).some((p) => p.id === id))
  )
    return refuse(
      text(
        'This frame is used by an arrow or another frame. Delete the arrow first',
        'この枠は、矢印やほかの枠から使われています。先に矢印を消してください',
      ),
    );
  if (statements.some((s) => s.kind === 'note' && s.target === id))
    return refuse(
      text(
        'This frame has a note. Delete the note first',
        'この枠にはメモが付いています。先にメモを消してください',
      ),
    );
  // 枠の文字や色だけを書いた文も、残すと同じ名前のノードができてしまう
  const own = statements.flatMap((s) =>
    s.kind === 'state' && s.mention.id === id ? [s.range] : [],
  );
  const references = [...graph.statements, ...statements].flatMap((s) =>
    s.kind === 'reference' ? rewriteTargets(source, s, (t) => (t === id ? null : t)) : [],
  );
  const { header, close, directions, last } = place;
  const depth =
    last && wholeLine(source, last)
      ? Math.max(0, indentAt(source, last.start).length - indentAt(source, header.start).length)
      : 0;
  const lines = [header, ...directions, ...own, ...looseLines(graph, frame), close];
  const edits = removeLines(source, lines, { start: header.end, end: close.start }, depth);
  // 消す行と重なる書き換えは、行ごと消す方に任せる
  const shifts = edits.filter(
    (e) =>
      !references.some((r) => r.range.start < e.range.end && e.range.start < r.range.end) ||
      lines.some((l) => e.range.start <= l.start && l.end <= e.range.end),
  );
  return accept(...shifts, ...references);
}

// @trace SPEC-GROUP-002 SPEC-GROUP-003 SPEC-GROUP-004 SPEC-GROUP-005
/** 枠についての操作を、本文の書き換えに変える。 */
export function planGroupEdit(source: string, graph: FlowGraph, op: GroupOperation): EditPlan {
  if (op.kind === 'wrapNodes') return wrap(source, graph, op);
  const frame = graph.frames.find((f) => f.id === op.frameId);
  if (!frame) return refuse(MISSING);
  if (!frame.place) return refuse(IN_CODE);
  if (op.kind === 'removeFrame') return unwrap(source, graph, frame, frame.place);

  const { title } = frame.place;
  if (title.kind === 'locked') return refuse(title.reason);
  const label = normalizeLabel(op.label);
  if (label === '') return refuse(EMPTY_TITLE);
  if (label === frame.title) return accept();
  const isQuoted = source[title.range.start] === '"';
  const encoded = graph.state ? encodeStateLabel(label) : encodeLabel(label, isQuoted);
  return accept({ range: title.range, insert: title.before + encoded + title.after });
}

// @trace SPEC-GROUP-001
/** 枠の中に 1 行足す。 */
export function addInside(
  source: string,
  graph: FlowGraph,
  frameId: string,
  line: string,
): EditPlan {
  const frame = graph.frames.find((f) => f.id === frameId);
  if (!frame) return refuse(MISSING);
  return frame.place ? accept(insertInside(source, frame.place, [line])) : refuse(IN_CODE);
}
