import { appendLine } from './append-line.ts';
import type {
  ChainMention,
  ClassDetails,
  ClassStatement,
  EndMark,
  FlowEdge,
  FlowGraph,
  Relation,
} from './graph.ts';
import { encodeLabel, encodeRelationLabel, normalizeLabel } from './label.ts';
import { EMPTY_NOTE, hasNotes, MISSING_NOTE, planNoteLabel } from './note-edit.ts';
import type { EditPlan, GraphOperation } from './plan-edit.ts';
import { rewriteTargets } from './remove.ts';
import { type Text, text } from './text.ts';
import { deleteStatement, eolOf, indentAt, type TextEdit } from './text-edit.ts';

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });
const insertAt = (at: number, insert: string): EditPlan =>
  accept({ range: { start: at, end: at }, insert });

const EMPTY_LABEL = text('A label cannot be empty', 'ラベルを空にはできません');
const MISSING_LINE = text('The line is not in the code', '線が本文にありません');
const missingClass = (id: string) =>
  text(`Class ${id} is not in the code`, `クラス ${id} が本文にありません`);

/** クラス図だけの操作を、ほかの図でしたとき。 */
export const ONLY_RELATIONS = text(
  'Only class diagrams have kinds of lines to choose',
  '線の種類を選べるのは、クラス図だけです',
);

export type RelationType =
  'inheritance' | 'realization' | 'composition' | 'aggregation' | 'association' | 'dependency';

/** 引いた側から見た、線の種類ごとの書き方。 */
const RELATIONS: Readonly<Record<RelationType, Relation>> = {
  inheritance: { start: 'none', end: 'extension', dotted: false },
  realization: { start: 'none', end: 'extension', dotted: true },
  composition: { start: 'composition', end: 'none', dotted: false },
  aggregation: { start: 'aggregation', end: 'none', dotted: false },
  association: { start: 'none', end: 'dependency', dotted: false },
  dependency: { start: 'none', end: 'dependency', dotted: true },
};

const isWhole = (mark: EndMark) => mark === 'composition' || mark === 'aggregation';
const isTip = (mark: EndMark) => mark === 'extension' || mark === 'dependency';

export const reversed = ({ start, end, dotted }: Relation): Relation => ({
  start: end,
  end: start,
  dotted,
});

// @trace SPEC-CLASS-004
/** 今の線の向きを保ったまま、種類を変えた線。`Animal <|-- Dog` は、Dog から引いた線とみなす。 */
export function relationOf(type: RelationType, now: Relation | undefined): Relation {
  const relation = RELATIONS[type];
  return now && (isTip(now.start) || isWhole(now.end)) ? reversed(relation) : relation;
}

const START_SIGNS: Readonly<Record<EndMark, string>> = {
  none: '',
  extension: '<|',
  composition: '*',
  aggregation: 'o',
  dependency: '<',
  lollipop: '()',
};
const END_SIGNS: Readonly<Record<EndMark, string>> = {
  ...START_SIGNS,
  extension: '|>',
  dependency: '>',
};

/** 本文での名前。型引数は、はじめの 1 か所にあればよいので除く。 */
const nameIn = (source: string, { range }: ChainMention) =>
  source.slice(range.start, range.end).replace(/~.*$/, '');

/** その文に書かれた、クラスの名前。 */
export function mentionsIn(s: ClassStatement): readonly ChainMention[] {
  if (s.kind === 'class' || s.kind === 'member') return [s.mention];
  return s.kind === 'relation' ? [s.from, s.to] : [];
}

const mentionOf = ({ statements }: ClassDetails, id: string) =>
  statements.flatMap(mentionsIn).find((m) => m.id === id);

function append(source: string, graph: FlowGraph, statement: string): EditPlan {
  const edit = appendLine(source, graph, statement);
  return edit
    ? accept(edit)
    : refuse(text('The code has no classDiagram header', 'クラス図の見出しが本文にありません'));
}

function rename(
  source: string,
  graph: FlowGraph,
  details: ClassDetails,
  id: string,
  written: string,
): EditPlan {
  const node = graph.nodes.find((n) => n.id === id);
  if (!node) return refuse(missingClass(id));
  const place = node.labelPlace;
  if (place.kind === 'locked') return refuse(place.reason);
  const label = normalizeLabel(written);
  if (label === '') return refuse(EMPTY_LABEL);
  if (label === node.label) return accept();
  const encoded = `[${encodeLabel(label, true)}]`;
  if (place.kind === 'written') return accept({ range: place.range, insert: encoded });
  if (details.statements.some((s) => s.kind === 'class' && s.mention.id === id))
    return insertAt(place.insertAt, encoded);
  // 線や `A : +x` にしか現れないクラスには、宣言を足す
  const mention = mentionOf(details, id);
  return mention
    ? append(source, graph, `class ${nameIn(source, mention)}${encoded}`)
    : refuse(missingClass(id));
}

function relabel(edge: FlowEdge, written: string): EditPlan {
  const place = edge.labelPlace;
  if (place.kind === 'locked') return refuse(place.reason);
  const label = normalizeLabel(written);
  if (label === edge.label) return accept();
  const insert = label === '' ? '' : ` : ${encodeRelationLabel(label)}`;
  return place.kind === 'absent'
    ? insertAt(place.insertAt, insert)
    : accept({ range: place.range, insert });
}

function connect(
  source: string,
  graph: FlowGraph,
  details: ClassDetails,
  from: string,
  to: string,
): EditPlan {
  if (from === to)
    return refuse(text('A node cannot be connected to itself', '自分自身にはつなげません'));
  const names: string[] = [];
  for (const id of [from, to]) {
    const node = graph.nodes.find((n) => n.id === id);
    const mention = mentionOf(details, id);
    if (node && node.shape !== 'class')
      return refuse(
        text(
          'Connect an interface written with () in the code',
          '() で書いたインターフェースは、コードでつないでください',
        ),
      );
    if (!node || !mention) return refuse(missingClass(id));
    names.push(nameIn(source, mention));
  }
  return append(source, graph, names.join(' --> '));
}

function setRelation(source: string, edge: FlowEdge, { start, end, dotted }: Relation): EditPlan {
  const now = edge.relation;
  if (!now || now.start === 'lollipop' || now.end === 'lollipop') {
    return refuse(
      text(
        'Change the line of an interface written with () in the code',
        '() で書いたインターフェースの線は、コードで変えてください',
      ),
    );
  }
  if (now.start === start && now.end === end && now.dotted === dotted) return accept();
  const { arrowRange: range } = edge;
  const sign = START_SIGNS[start] + (dotted ? '..' : '--') + END_SIGNS[end];
  // `Ao--B` のように、となりの名前の一部と読まれるのを防ぐ
  const before = start === 'aggregation' && !/[\s"]/.test(source[range.start - 1] ?? '');
  const after = end === 'aggregation' && !/[\s"]/.test(source[range.end] ?? '');
  return accept({ range, insert: (before ? ' ' : '') + sign + (after ? ' ' : '') });
}

/** 操作で消える文。中がすべて消える namespace も消す。空のままでは誤りになる。 */
function goneStatements(
  statements: readonly ClassStatement[],
  nodes: ReadonlySet<string>,
  edges: ReadonlySet<string>,
  notes: ReadonlySet<string>,
): Set<ClassStatement> {
  const gone = new Set<ClassStatement>();
  const isGone = (s: ClassStatement): boolean => {
    switch (s.kind) {
      case 'class':
      case 'member':
        return nodes.has(s.mention.id);
      case 'about':
        return (s.target !== null && nodes.has(s.target)) || (!!s.note && notes.has(s.note.id));
      case 'relation':
        return edges.has(s.edgeId) || nodes.has(s.from.id) || nodes.has(s.to.id);
      case 'namespace':
        return statements.every((inner) => inner.parent !== s.key || gone.has(inner));
      case 'reference':
        return false;
    }
  };
  // 中の文は namespace より後に並ぶので、後ろから見る
  for (const s of statements.toReversed()) if (isGone(s)) gone.add(s);
  return gone;
}

function remove(
  source: string,
  graph: FlowGraph,
  { statements }: ClassDetails,
  op: Extract<GraphOperation, { kind: 'remove' }>,
): EditPlan {
  const nodes = new Set(op.nodeIds);
  const missing = op.nodeIds.find((id) => !graph.nodes.some((n) => n.id === id));
  if (missing !== undefined) return refuse(missingClass(missing));
  if (op.edgeIds.some((id) => !graph.edges.some((e) => e.id === id))) return refuse(MISSING_LINE);

  if (!hasNotes(graph, op.noteIds)) return refuse(MISSING_NOTE);

  const gone = goneStatements(statements, nodes, new Set(op.edgeIds), new Set(op.noteIds));
  const goneKeys = new Set([...gone].flatMap((s) => (s.kind === 'namespace' ? [s.key] : [])));
  const classes = new Set(graph.nodes.filter((n) => n.shape === 'class').map((n) => n.id));
  const placed = new Set(
    statements.flatMap((s) => (gone.has(s) ? [] : mentionsIn(s).map((m) => m.id))),
  );
  const edits = statements.flatMap((s): TextEdit[] => {
    // 外側の namespace ごと消える
    if (s.parent !== null && goneKeys.has(s.parent)) return [];
    if (s.kind === 'reference')
      return rewriteTargets(source, s, (id) => (nodes.has(id) ? null : id));
    if (!gone.has(s)) return [];
    // 消す線にしか現れないクラスは、宣言にして残す
    const left = mentionsIn(s).filter(({ id }) => {
      if (nodes.has(id) || placed.has(id) || !classes.has(id)) return false;
      placed.add(id);
      return true;
    });
    if (left.length === 0) return [deleteStatement(source, s.range)];
    const separator = eolOf(source) + indentAt(source, s.range.start);
    const declared = left.map(({ range }) => `class ${source.slice(range.start, range.end)}`);
    return [{ range: s.range, insert: declared.join(separator) }];
  });
  return accept(...edits);
}

function addClass(
  source: string,
  graph: FlowGraph,
  { nodeId, label: written, shape }: Extract<GraphOperation, { kind: 'addNode' }>,
): EditPlan {
  if (shape !== 'class')
    return refuse(
      text('This shape cannot be added to a class diagram', 'クラス図には、この形を足せません'),
    );
  const label = normalizeLabel(written);
  if (label === '') return refuse(EMPTY_LABEL);
  if (graph.nodes.some((n) => n.id === nodeId))
    return refuse(text(`The ID ${nodeId} is already used`, `ID ${nodeId} は、もう使われています`));
  return append(source, graph, `class ${nodeId}[${encodeLabel(label, true)}]`);
}

// @trace SPEC-CLASS-003 SPEC-CLASS-004 SPEC-CLASS-005 SPEC-CLASS-006
/** クラス図での操作を、本文の書き換えに変える。 */
export function planClassEdit(
  source: string,
  graph: FlowGraph,
  details: ClassDetails,
  op: GraphOperation,
): EditPlan {
  switch (op.kind) {
    case 'renameLabel':
      return rename(source, graph, details, op.nodeId, op.label);
    case 'relabelEdge': {
      const edge = graph.edges.find((e) => e.id === op.edgeId);
      return edge ? relabel(edge, op.label) : refuse(MISSING_LINE);
    }
    case 'setRelation': {
      const edge = graph.edges.find((e) => e.id === op.edgeId);
      return edge ? setRelation(source, edge, op.relation) : refuse(MISSING_LINE);
    }
    case 'addNode':
      return addClass(source, graph, op);
    case 'addNote': {
      const label = normalizeLabel(op.label);
      if (label === '') return refuse(EMPTY_NOTE);
      const written = encodeLabel(label, true);
      const [target] = op.targets;
      if (target === undefined) return append(source, graph, `note ${written}`);
      const mention = mentionOf(details, target);
      return mention && graph.nodes.some((n) => n.id === target && n.shape === 'class')
        ? append(source, graph, `note for ${nameIn(source, mention)} ${written}`)
        : refuse(missingClass(target));
    }
    case 'relabelNote':
      return planNoteLabel(graph, op.noteId, op.label, (label) => encodeLabel(label, true));
    case 'connect':
      return connect(source, graph, details, op.from, op.to);
    case 'remove':
      return remove(source, graph, details, op);
    case 'moveNode':
      return refuse(
        text(
          'Classes cannot be moved, because Mermaid has no syntax for positions in class diagrams',
          'クラス図には位置の書き方がないので、動かせません',
        ),
      );
    case 'resetPositions':
      return accept();
    case 'wrapNodes':
    case 'wrapMessages':
    case 'splitFrame':
    case 'removeFrame':
    case 'relabelFrame':
    case 'setActivation':
    case 'moveMessage':
    case 'moveParticipant':
      return refuse(
        text(
          'Only sequence diagrams can be reordered',
          '順番を変えられるのは、シーケンス図だけです',
        ),
      );
  }
}
