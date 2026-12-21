import { appendLine } from './append-line.ts';
import type {
  Cardinality,
  ChainMention,
  EndMark,
  ErDetails,
  ErStatement,
  FlowEdge,
  FlowGraph,
  Relation,
} from './graph.ts';
import { encodeLabel, normalizeLabel } from './label.ts';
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
const missingEntity = (id: string) =>
  text(`Entity ${id} is not in the code`, `エンティティ ${id} が本文にありません`);

/** 新しくつなぐ線。1 対 0 以上 */
export const NEW_LINE: Relation = { start: 'onlyOne', end: 'zeroOrMore', dotted: false };

const START_SIGNS: Readonly<Record<Cardinality, string>> = {
  onlyOne: '||',
  zeroOrOne: '|o',
  zeroOrMore: '}o',
  oneOrMore: '}|',
};
const END_SIGNS: Readonly<Record<Cardinality, string>> = {
  onlyOne: '||',
  zeroOrOne: 'o|',
  zeroOrMore: 'o{',
  oneOrMore: '|{',
};

const isCardinality = (mark: EndMark): mark is Cardinality => mark in START_SIGNS;

// @trace SPEC-ER-004
/** 両端の数と、実線か点線かを、記号で書いた線。 */
export function erLine({ start, end, dotted }: Relation): string | null {
  if (!isCardinality(start) || !isCardinality(end)) return null;
  return START_SIGNS[start] + (dotted ? '..' : '--') + END_SIGNS[end];
}

/** その文に書かれた、エンティティの名前。 */
export function mentionsInEr(s: ErStatement): readonly ChainMention[] {
  if (s.kind === 'entity') return [s.mention];
  return s.kind === 'relationship' ? [s.from, s.to] : [];
}

const mentionOf = ({ statements }: ErDetails, id: string) =>
  statements.flatMap(mentionsInEr).find((m) => m.id === id);

/** 本文での名前。`"a b"` のように、引用符で囲んであることがある */
const nameIn = (source: string, { range }: ChainMention) => source.slice(range.start, range.end);

function append(source: string, graph: FlowGraph, statement: string): EditPlan {
  const edit = appendLine(source, graph, statement);
  return edit
    ? accept(edit)
    : refuse(text('The code has no erDiagram header', 'ER 図の見出しが本文にありません'));
}

/** 表示名。ER 図の表示名には、% と \ をそのままでは書けない */
const aliasOf = (label: string) =>
  encodeLabel(label, true).replaceAll('%', '#37;').replaceAll('\\', '#92;');

/** 引用符なしでは、文の始まりや線の書き方と読まれる言葉 */
const KEYWORDS = new Set([
  ...['end', 'subgraph', 'style', 'class', 'classdef', 'direction', 'acctitle', 'accdescr'],
  ...['title', 'u', 'to', 'only', 'one', 'zero', 'or', 'more', 'many', 'optionally'],
]);

/** 線の文字。英数字だけの言葉なら引用符なしで、ほかは引用符で囲む。 */
const lineLabel = (label: string) =>
  /^[A-Za-z0-9_]+$/.test(label) && !KEYWORDS.has(label.toLowerCase())
    ? label
    : encodeLabel(label, true);

function rename(
  source: string,
  graph: FlowGraph,
  details: ErDetails,
  id: string,
  written: string,
): EditPlan {
  const node = graph.nodes.find((n) => n.id === id);
  if (!node) return refuse(missingEntity(id));
  const place = node.labelPlace;
  if (place.kind === 'locked') return refuse(place.reason);
  const label = normalizeLabel(written);
  if (label === '') return refuse(EMPTY_LABEL);
  if (label === node.label) return accept();
  const encoded = aliasOf(label);
  if (place.kind === 'written') return accept({ range: place.range, insert: encoded });
  if (place.insertAt >= 0) return insertAt(place.insertAt, `[${encoded}]`);
  // 線にしか現れないエンティティには、表示名を付けた行を足す
  const mention = mentionOf(details, id);
  return mention
    ? append(source, graph, `${nameIn(source, mention)}[${encoded}]`)
    : refuse(missingEntity(id));
}

function relabel(edge: FlowEdge, written: string): EditPlan {
  const place = edge.labelPlace;
  if (place.kind === 'locked') return refuse(place.reason);
  if (place.kind === 'absent') return refuse(MISSING_LINE);
  const label = normalizeLabel(written);
  if (label === edge.label) return accept();
  return accept({ range: place.range, insert: label === '' ? '""' : lineLabel(label) });
}

function connect(
  source: string,
  graph: FlowGraph,
  details: ErDetails,
  from: string,
  to: string,
): EditPlan {
  if (from === to)
    return refuse(text('A node cannot be connected to itself', '自分自身にはつなげません'));
  const names: string[] = [];
  for (const id of [from, to]) {
    const mention = mentionOf(details, id);
    if (!graph.nodes.some((n) => n.id === id) || !mention) return refuse(missingEntity(id));
    names.push(nameIn(source, mention));
  }
  return append(source, graph, `${names[0]} ${erLine(NEW_LINE)} ${names[1]} : ""`);
}

function setRelation(edge: FlowEdge, relation: Relation): EditPlan {
  const now = edge.relation;
  const line = erLine(relation);
  if (!now || line === null)
    return refuse(text('Choose how many at each end', '両端の数を選んでください'));
  if (now.start === relation.start && now.end === relation.end && now.dotted === relation.dotted)
    return accept();
  return accept({ range: edge.arrowRange, insert: line });
}

function addEntity(
  source: string,
  graph: FlowGraph,
  { nodeId, label: written, shape }: Extract<GraphOperation, { kind: 'addNode' }>,
): EditPlan {
  if (shape !== 'entity')
    return refuse(
      text('This shape cannot be added to an ER diagram', 'ER 図には、この形を足せません'),
    );
  const label = normalizeLabel(written);
  if (label === '') return refuse(EMPTY_LABEL);
  if (graph.nodes.some((n) => n.id === nodeId) || graph.frames.some((f) => f.id === nodeId))
    return refuse(text(`The ID ${nodeId} is already used`, `ID ${nodeId} は、もう使われています`));
  return append(source, graph, `${nodeId}[${aliasOf(label)}]`);
}

/** 操作で消える文。中がすべて消える subgraph も消す。 */
function goneStatements(
  statements: readonly ErStatement[],
  nodes: ReadonlySet<string>,
  edges: ReadonlySet<string>,
): Set<ErStatement> {
  const gone = new Set<ErStatement>();
  /** すべての文が消える subgraph の名前 */
  const goneNames = new Set<string>();
  const subgraphs = statements.filter((s) => s.kind === 'subgraph');
  const isGone = (s: ErStatement): boolean => {
    switch (s.kind) {
      case 'entity':
        return nodes.has(s.mention.id);
      case 'relationship':
        return (
          (s.edgeId !== null && edges.has(s.edgeId)) ||
          [s.from.id, s.to.id].some((id) => nodes.has(id) || goneNames.has(id))
        );
      case 'subgraph':
        return statements.every((inner) => inner.parent !== s.key || gone.has(inner));
      case 'reference':
        return false;
    }
  };
  // 中の文は subgraph より後に並ぶので、後ろから見る。subgraph への線は、もう一度見る
  for (const s of statements.toReversed()) {
    if (!isGone(s)) continue;
    gone.add(s);
    if (s.kind !== 'subgraph') continue;
    const { name } = s;
    if (subgraphs.every((g) => g.kind !== 'subgraph' || g.name !== name || gone.has(g)))
      goneNames.add(name);
  }
  for (const s of statements) if (isGone(s)) gone.add(s);
  return gone;
}

function remove(
  source: string,
  graph: FlowGraph,
  { statements }: ErDetails,
  op: Extract<GraphOperation, { kind: 'remove' }>,
): EditPlan {
  const nodes = new Set(op.nodeIds);
  const missing = op.nodeIds.find((id) => !graph.nodes.some((n) => n.id === id));
  if (missing !== undefined) return refuse(missingEntity(missing));
  if (op.edgeIds.some((id) => !graph.edges.some((e) => e.id === id))) return refuse(MISSING_LINE);
  if ((op.noteIds ?? []).length > 0 || (op.memberIds ?? []).length > 0)
    return refuse(text('ER diagrams have no notes', 'ER 図にはメモがありません'));

  const gone = goneStatements(statements, nodes, new Set(op.edgeIds));
  const goneKeys = new Set([...gone].flatMap((s) => (s.kind === 'subgraph' ? [s.key] : [])));
  const entities = new Set(graph.nodes.map((n) => n.id));
  // 色の指定は、それより前に現れたエンティティにだけ効く。指定より前の名前は残す
  const targetsOf = (s: ErStatement) =>
    s.kind === 'reference' ? source.slice(s.targets.start, s.targets.end).split(/\s*,\s*/) : [];
  const isNeededEarly = (id: string) => {
    const first = statements.findIndex((s) => mentionsInEr(s).some((m) => m.id === id));
    const written = statements[first];
    if (!written || !gone.has(written)) return false;
    const kept = statements.findIndex(
      (s, i) => i > first && !gone.has(s) && mentionsInEr(s).some((m) => m.id === id),
    );
    const styled = statements.findIndex((s, i) => i > first && targetsOf(s).includes(id));
    return styled >= 0 && (kept < 0 || styled < kept);
  };
  const placed = new Set(
    statements.flatMap((s) =>
      gone.has(s) ? [] : mentionsInEr(s).flatMap((m) => (isNeededEarly(m.id) ? [] : [m.id])),
    ),
  );
  const edits = statements.flatMap((s): TextEdit[] => {
    // 外側の subgraph ごと消える
    if (s.parent !== null && goneKeys.has(s.parent)) return [];
    if (s.kind === 'reference')
      return rewriteTargets(source, s, (id) => (nodes.has(id) ? null : id));
    if (!gone.has(s)) return [];
    // 消す線にしか現れないエンティティは、名前だけの行にして残す
    const left = mentionsInEr(s).filter(({ id }) => {
      if (nodes.has(id) || placed.has(id) || !entities.has(id)) return false;
      placed.add(id);
      return true;
    });
    if (left.length === 0) return [deleteStatement(source, s.range)];
    const separator = eolOf(source) + indentAt(source, s.range.start);
    const declared = left.map((m) => nameIn(source, m));
    return [{ range: s.range, insert: declared.join(separator) }];
  });
  return accept(...edits);
}

// @trace SPEC-ER-003 SPEC-ER-004 SPEC-ER-005 SPEC-ER-006
/** ER 図での操作を、本文の書き換えに変える。 */
export function planErEdit(
  source: string,
  graph: FlowGraph,
  details: ErDetails,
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
      return edge ? setRelation(edge, op.relation) : refuse(MISSING_LINE);
    }
    case 'addNode':
      return addEntity(source, graph, op);
    case 'connect':
      return connect(source, graph, details, op.from, op.to);
    case 'remove':
      return remove(source, graph, details, op);
    case 'resetPositions':
      return accept();
    case 'moveNode':
      return refuse(
        text(
          'Entities cannot be moved, because Mermaid has no syntax for positions in ER diagrams',
          'ER 図には位置の書き方がないので、動かせません',
        ),
      );
    default:
      return refuse(
        text('This cannot be done in an ER diagram', 'ER 図では、この操作はできません'),
      );
  }
}
