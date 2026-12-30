import { appendLine } from './append-line.ts';
import { normalizeMember } from './class-member.ts';
import type {
  Cardinality,
  ChainMention,
  ClassDetails,
  ClassMember,
  ClassStatement,
  EndMark,
  FlowEdge,
  FlowGraph,
  Relation,
} from './graph.ts';
import { insertInside } from './group-edit.ts';
import { encodeLabel, encodeRelationLabel, normalizeLabel } from './label.ts';
import { planNamespaceEdit } from './namespace-edit.ts';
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
const MISSING_MEMBER = text(
  'The attribute or method is not in the code',
  '属性か操作が本文にありません',
);

/** クラス図だけの操作を、ほかの図でしたとき。 */
export const ONLY_RELATIONS = text(
  'Only class diagrams have kinds of lines to choose',
  '線の種類を選べるのは、クラス図だけです',
);
export const ONLY_MEMBERS = text(
  'Only class diagrams have attributes, methods, annotations and multiplicities',
  '属性・操作・種類・多重度があるのは、クラス図だけです',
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

type ClassMark = Exclude<EndMark, Cardinality | 'dot' | 'cross' | 'containment'>;
const isClassMark = (mark: EndMark): mark is ClassMark => mark in START_SIGNS;

const START_SIGNS: Readonly<Record<ClassMark, string>> = {
  none: '',
  extension: '<|',
  composition: '*',
  aggregation: 'o',
  dependency: '<',
  lollipop: '()',
};
const END_SIGNS: Readonly<Record<ClassMark, string>> = {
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
  if (!isClassMark(start) || !isClassMark(end))
    return refuse(
      text('Choose a kind of line of class diagrams', 'クラス図の線の種類を選んでください'),
    );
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

/** 属性か操作と、それを持つクラス、同じ種類の並び。 */
function findMember(graph: FlowGraph, memberId: string) {
  for (const node of graph.nodes) {
    for (const list of node.classBox ? [node.classBox.attributes, node.classBox.methods] : []) {
      const member = list.find((m) => m.id === memberId);
      if (member) return { node, member, list };
    }
  }
  return undefined;
}

/** 書く行。書けなければ理由。 */
function memberLine(written: string): string | Text {
  const line = normalizeMember(written);
  if (line === '')
    return text('An attribute or method cannot be empty', '属性と操作を空にはできません');
  if (/[\r\n]/.test(line))
    return text('Write an attribute or method on one line', '属性と操作は、1 行で書いてください');
  // 本体の終わりや、種類・コメントと読まれる
  if (/[{}]|^<<|^%%/.test(line))
    return text(
      'An attribute or method cannot contain { or }, or start with << or %%',
      '属性と操作には、{ と } を書けず、<< と %% で始めることもできません',
    );
  return line;
}

function addMember(
  source: string,
  graph: FlowGraph,
  details: ClassDetails,
  nodeId: string,
  written: string,
): EditPlan {
  const node = graph.nodes.find((n) => n.id === nodeId);
  const mention = mentionOf(details, nodeId);
  if (!node || !mention) return refuse(missingClass(nodeId));
  if (node.shape !== 'class')
    return refuse(
      text(
        'An interface written with () has no attributes or methods',
        '() で書いたインターフェースには、属性と操作を足せません',
      ),
    );
  const line = memberLine(written);
  if (typeof line !== 'string') return refuse(line);
  const eol = eolOf(source);
  const block = (indent: string) => `{${eol}${indent}  ${line}${eol}${indent}}`;
  const own = details.statements.flatMap((s) =>
    s.kind === 'class' && s.mention.id === nodeId ? [s] : [],
  );
  // 本体があれば、最後の本体の終わりに足す
  const withBody = own.findLast((s) => s.body);
  if (withBody?.body) {
    const { range, members } = withBody.body;
    const last = members.at(-1);
    const outer = indentAt(source, withBody.range.start);
    if (!last) return accept({ range, insert: block(outer) });
    const lineStart = source.lastIndexOf('\n', last.start - 1) + 1;
    const isOwnLine = source.slice(lineStart, last.start).trim() === '';
    const indent = isOwnLine ? indentAt(source, last.start) : `${outer}  `;
    return insertAt(last.end, eol + indent + line);
  }
  const declared = own.at(-1);
  if (declared)
    return insertAt(declared.range.end, ` ${block(indentAt(source, declared.range.start))}`);
  // 線や `A : +x` にしか現れないクラスには、本体のある宣言を足す
  const probe = appendLine(source, graph, '');
  const indent = probe ? probe.insert.slice(eol.length) : '';
  return append(source, graph, `class ${nameIn(source, mention)} ${block(indent)}`);
}

function editMember(graph: FlowGraph, memberId: string, written: string): EditPlan {
  const found = findMember(graph, memberId);
  if (!found) return refuse(MISSING_MEMBER);
  const line = memberLine(written);
  if (typeof line !== 'string') return refuse(line);
  if (line === found.member.written) return accept();
  return accept({ range: found.member.range, insert: line });
}

function moveMember(graph: FlowGraph, memberId: string, by: -1 | 1): EditPlan {
  const found = findMember(graph, memberId);
  if (!found) return refuse(MISSING_MEMBER);
  const { member, list } = found;
  const other = list[list.indexOf(member) + by];
  if (!other) return refuse(text('It cannot move any further', 'これ以上は動かせません'));
  // 2 つの行の中身を入れ替える。書いてある場所は変わらない
  return accept(
    { range: member.range, insert: other.written },
    { range: other.range, insert: member.written },
  );
}

/** 種類と型引数を変えられるクラス。変えられなければ理由。 */
function classOf(graph: FlowGraph, details: ClassDetails, nodeId: string) {
  const node = graph.nodes.find((n) => n.id === nodeId);
  const mention = mentionOf(details, nodeId);
  if (!node || !mention) return missingClass(nodeId);
  if (node.shape !== 'class')
    return text(
      'Change an interface written with () in the code',
      '() で書いたインターフェースは、コードで変えてください',
    );
  return { node, mention };
}

function setAnnotation(
  source: string,
  graph: FlowGraph,
  details: ClassDetails,
  nodeId: string,
  written: string,
): EditPlan {
  const found = classOf(graph, details, nodeId);
  if ('en' in found) return refuse(found);
  const name = written.trim();
  const places = details.annotations[nodeId] ?? [];
  const [first] = places;
  if (first && name === source.slice(first.name.start, first.name.end).trim()) return accept();
  if (name !== '' && first?.kind === 'body') {
    // 本体の中の種類には、Mermaid は { } 以外の文字を許す。>> で閉じたと読まれる書き方は避ける
    if (/[{}\r\n]|>>|^<|>$/.test(name))
      return refuse(
        text('An annotation cannot contain { } or >>', '種類には { } と >> を書けません'),
      );
    return accept({ range: first.name, insert: name });
  }
  if (name !== '' && !/^[^\s<>{}"~:]+$/.test(name))
    return refuse(
      text(
        'Write an annotation as one word, without < > { } " ~ :. Inside class A { … }, spaces can be used',
        '種類は、空白と < > { } " ~ : を含まない 1 語で書いてください。class A { … } の中なら空白も使えます',
      ),
    );
  if (name !== '') {
    if (!first) return append(source, graph, `<<${name}>> ${nameIn(source, found.mention)}`);
    return accept({ range: first.name, insert: name });
  }
  // 種類の文だけに現れるクラスは、宣言にして残す
  const removed = new Set(places.flatMap((p) => (p.kind === 'statement' ? [p.remove.start] : [])));
  const isLeft = details.statements.some(
    (s) => !removed.has(s.range.start) && mentionsIn(s).some((m) => m.id === nodeId),
  );
  const firstStatement = places.find((p) => p.kind === 'statement');
  return accept(
    ...places.map((p): TextEdit => {
      if (p.kind === 'header') return { range: p.remove, insert: '' };
      if (p === firstStatement && !isLeft)
        return { range: p.remove, insert: `class ${nameIn(source, found.mention)}` };
      return deleteStatement(source, p.remove);
    }),
  );
}

function setTypeParameter(
  source: string,
  graph: FlowGraph,
  details: ClassDetails,
  nodeId: string,
  written: string,
): EditPlan {
  const found = classOf(graph, details, nodeId);
  if ('en' in found) return refuse(found);
  const type = written.trim();
  if (/[~\r\n]/.test(type))
    return refuse(text('A type parameter cannot contain ~', '型引数には ~ を書けません'));
  if (type === (found.node.classBox?.type ?? '')) return accept();
  const mentions = details.statements.flatMap(mentionsIn).filter((m) => m.id === nodeId);
  if (type === '')
    // はじめに型引数を書いた所で決まるので、すべての所から外す
    return accept(
      ...mentions.flatMap(({ range }): TextEdit[] => {
        const now = source.slice(range.start, range.end);
        return now.includes('~') ? [{ range, insert: now.replace(/~.*$/, '') }] : [];
      }),
    );
  const [first] = mentions;
  if (!first) return refuse(missingClass(nodeId));
  return accept({ range: first.range, insert: `${nameIn(source, first)}~${type}~` });
}

function setMultiplicity(
  graph: FlowGraph,
  { statements }: ClassDetails,
  op: Extract<GraphOperation, { kind: 'setMultiplicity' }>,
): EditPlan {
  const edge = graph.edges.find((e) => e.id === op.edgeId);
  const s = statements.find((x) => x.kind === 'relation' && x.edgeId === op.edgeId);
  if (!edge?.relation || !s || s.kind !== 'relation') return refuse(MISSING_LINE);
  if (edge.relation.start === 'lollipop' || edge.relation.end === 'lollipop')
    return refuse(
      text(
        'Change the line of an interface written with () in the code',
        '() で書いたインターフェースの線は、コードで変えてください',
      ),
    );
  const written = op.text.trim();
  if (/["\r\n]/.test(written))
    return refuse(text('A multiplicity cannot contain "', '多重度には " を書けません'));
  const isStart = op.side === 'start';
  const now = isStart ? edge.relation.startText : edge.relation.endText;
  if (written === now) return accept();
  const label = isStart ? s.startLabel : s.endLabel;
  if (written === '') {
    if (!label) return accept();
    const range = isStart
      ? { start: s.from.range.end, end: label.end }
      : { start: label.start, end: s.to.range.start };
    return accept({ range, insert: '' });
  }
  if (label) return accept({ range: label, insert: `"${written}"` });
  return isStart
    ? insertAt(s.from.range.end, ` "${written}"`)
    : insertAt(s.to.range.start, `"${written}" `);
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
  const members: { node: string; member: ClassMember }[] = [];
  for (const id of op.memberIds ?? []) {
    const found = findMember(graph, id);
    if (!found) return refuse(MISSING_MEMBER);
    // 消すクラスの属性は、クラスと一緒に消える
    if (!nodes.has(found.node.id)) members.push({ node: found.node.id, member: found.member });
  }
  const memberStatements = new Set(members.flatMap(({ member: m }) => m.statement?.start ?? []));
  const inBody = members.flatMap(({ member: m }) =>
    m.statement ? [] : [deleteStatement(source, m.range)],
  );

  const gone = goneStatements(statements, nodes, new Set(op.edgeIds), new Set(op.noteIds));
  for (const s of statements)
    if (s.kind === 'member' && memberStatements.has(s.range.start)) gone.add(s);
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
  return accept(...edits, ...inBody);
}

function addClass(
  source: string,
  graph: FlowGraph,
  { nodeId, label: written, shape, parent }: Extract<GraphOperation, { kind: 'addNode' }>,
): EditPlan {
  if (shape !== 'class')
    return refuse(
      text('This shape cannot be added to a class diagram', 'クラス図には、この形を足せません'),
    );
  const label = normalizeLabel(written);
  if (label === '') return refuse(EMPTY_LABEL);
  if (graph.nodes.some((n) => n.id === nodeId))
    return refuse(text(`The ID ${nodeId} is already used`, `ID ${nodeId} は、もう使われています`));
  const line = `class ${nodeId}[${encodeLabel(label, true)}]`;
  if (parent === undefined) return append(source, graph, line);
  const place = graph.frames.find((f) => f.id === parent)?.place;
  return place
    ? accept(insertInside(source, place, [line]))
    : refuse(text('The namespace is not in the code', 'namespace が本文にありません'));
}

// @trace SPEC-CLASS-003 SPEC-CLASS-004 SPEC-CLASS-005 SPEC-CLASS-006 SPEC-CLASS-009 SPEC-CLASS-010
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
    case 'addMember':
      return addMember(source, graph, details, op.nodeId, op.text);
    case 'editMember':
      return editMember(graph, op.memberId, op.text);
    case 'moveMember':
      return moveMember(graph, op.memberId, op.by);
    case 'setAnnotation':
      return setAnnotation(source, graph, details, op.nodeId, op.annotation);
    case 'setTypeParameter':
      return setTypeParameter(source, graph, details, op.nodeId, op.type);
    case 'setMultiplicity':
      return setMultiplicity(graph, details, op);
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
    case 'removeFrame':
    case 'relabelFrame':
    case 'placeInNamespace':
      return planNamespaceEdit(source, graph, details, op);
    case 'wrapMessages':
    case 'splitFrame':
    case 'addTask':
    case 'moveTask':
    case 'shiftTask':
    case 'setTaskState':
    case 'resizeTask':
    case 'addTimelineItem':
    case 'moveTimelineItem':
    case 'setJourneyScore':
    case 'setJourneyActors':
    case 'placeInLane':
    case 'placeInFrame':
    case 'nestFrame':
    case 'moveLane':
    case 'pasteNodes':
    case 'reconnect':
    case 'setArrowKind':
    case 'setNodeShape':
    case 'setDirection':
    case 'setMessageArrow':
    case 'boxParticipants':
    case 'addTitle':
    case 'setUsecaseArrow':
    case 'setRequirementKind':
    case 'setRequirementField':
    case 'setRequirementRelation':
    case 'reverseRequirementRelation':
    case 'placeInBoundary':
    case 'addC4':
    case 'setC4Field':
    case 'setC4Boundary':
    case 'setColumns':
    case 'resizeBlock':
    case 'moveBlock':
    case 'addBranch':
    case 'moveBranch':
    case 'swapBranches':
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
