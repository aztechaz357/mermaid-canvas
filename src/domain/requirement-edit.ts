import { appendLine, lineEndAt } from './append-line.ts';
import type {
  FlowEdge,
  FlowGraph,
  FlowNode,
  Range,
  RelationWord,
  RequirementDetails,
  RequirementField,
  RequirementKind,
  RequirementName,
  RequirementStatement,
} from './graph.ts';
import { encodeLabel, normalizeLabel } from './label.ts';
import type { EditPlan, GraphOperation } from './plan-edit.ts';
import { type Text, text } from './text.ts';
import { deleteStatement, eolOf, indentAt, type TextEdit } from './text-edit.ts';

export const REQUIREMENT_KINDS = [
  'requirement',
  'functionalRequirement',
  'interfaceRequirement',
  'performanceRequirement',
  'physicalRequirement',
  'designConstraint',
] as const satisfies readonly RequirementKind[];
export const RELATION_WORDS = [
  'contains',
  'copies',
  'derives',
  'satisfies',
  'verifies',
  'refines',
  'traces',
] as const satisfies readonly RelationWord[];
export const RISKS = ['low', 'medium', 'high'] as const;
export const VERIFY_METHODS = ['analysis', 'demonstration', 'inspection', 'test'] as const;

export type RequirementOperation =
  | {
      readonly kind: 'setRequirementKind';
      readonly nodeId: string;
      readonly type: RequirementKind;
    }
  /** 項目を書く。空なら消す */
  | {
      readonly kind: 'setRequirementField';
      readonly nodeId: string;
      readonly field: RequirementField;
      readonly value: string;
    }
  | {
      readonly kind: 'setRequirementRelation';
      readonly edgeId: string;
      readonly relation: RelationWord;
    }
  | { readonly kind: 'reverseRequirementRelation'; readonly edgeId: string };

type Box = Extract<RequirementStatement, { kind: 'box' }>;

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });

const MISSING = text('This is not in the code', '本文にありません');
const EMPTY = text('A name cannot be empty', '名前を空にはできません');
const KIND_ONLY = text(
  'Relations have no text of their own. Choose the kind instead',
  '関係に別の文字は付けられません。種類を選んでください',
);

/** 引用符で囲まないと、名前や値として読まれない言葉。大文字と小文字は区別されない */
const KEYWORDS = new Set<string>(
  [
    ...[...REQUIREMENT_KINDS, ...RELATION_WORDS, ...RISKS, ...VERIFY_METHODS],
    ...['element', 'id', 'text', 'risk', 'verifyMethod', 'type', 'docRef'],
    ...['title', 'accTitle', 'accDescr', 'direction', 'style', 'class', 'classDef'],
    'requirementDiagram',
  ].map((w) => w.toLowerCase()),
);
const encode = (value: string) =>
  /^\w+$/.test(value) && !KEYWORDS.has(value.toLowerCase()) ? value : encodeLabel(value, true);

/** 要求と要素の名前。改行は、名前では区別しにくいので空白にする */
export const toRequirementName = (written: string) => normalizeLabel(written).replace(/\n/g, ' ');

/** 項目を書く順番と、書くときの言葉。 */
const FIELDS: Readonly<Record<'requirement' | 'element', readonly RequirementField[]>> = {
  requirement: ['id', 'text', 'risk', 'verifyMethod'],
  element: ['type', 'docRef'],
};
const KEYS: Readonly<Record<RequirementField, string>> = {
  id: 'id',
  text: 'text',
  risk: 'risk',
  verifyMethod: 'verifymethod',
  type: 'type',
  docRef: 'docref',
};

const lineOf = (source: string, { start }: Range) => source.slice(0, start).split('\n').length;
const isShape = (s: Box, node: FlowNode) => (s.type === 'element') === (node.shape === 'element');
const namesIn = (s: RequirementStatement): readonly RequirementName[] =>
  s.kind === 'box' ? [s.name] : s.kind === 'relation' ? [s.from, s.to] : s.targets;
/** 利用者に見せる、文の書き方の名前 */
const wordOf = (s: RequirementStatement) => (s.kind === 'box' ? s.type : s.word);

/** その名前がどこかに書いてあれば、断る理由。 */
function takenName(source: string, { statements }: RequirementDetails, name: string) {
  const used = statements.find((s) => namesIn(s).some((n) => n.label === name));
  if (!used) return null;
  const line = lineOf(source, used.range);
  return refuse(
    text(
      `The name "${name}" is already used on line ${line}`,
      `「${name}」という名前は、${line} 行目で使われています`,
    ),
  );
}

/** 本文でまだ使われていない、新しい要求か要素の名前。使われていれば番号を付ける */
export function newRequirementName({ statements }: RequirementDetails, base: string): string {
  const used = new Set(statements.flatMap((s) => namesIn(s).map((n) => n.label)));
  for (let n = 1; ; n++) {
    const name = n === 1 ? base : `${base} ${n}`;
    if (!used.has(name)) return name;
  }
}

/** 要求か要素を指す名前。同じ名前の要求と要素があれば、関係や色の指定は要求を指す */
function mentionsOf(graph: FlowGraph, { statements }: RequirementDetails, node: FlowNode) {
  const isShadowed =
    node.shape === 'element' &&
    graph.nodes.some((n) => n.shape === 'requirement' && n.label === node.label);
  return statements.flatMap((s): RequirementName[] => {
    if (s.kind === 'box') return isShape(s, node) && s.name.label === node.label ? [s.name] : [];
    return isShadowed ? [] : namesIn(s).filter((n) => n.label === node.label);
  });
}

function rename(source: string, graph: FlowGraph, details: RequirementDetails, op: RenameOp) {
  const node = graph.nodes.find((n) => n.id === op.nodeId);
  if (!node) return refuse(MISSING);
  if (node.labelPlace.kind === 'locked') return refuse(node.labelPlace.reason);
  if (normalizeLabel(op.label) === node.label) return accept();
  const name = toRequirementName(op.label);
  if (name === '') return refuse(EMPTY);
  if (name === node.label) return accept();
  const insert = encode(name);
  return (
    takenName(source, details, name) ??
    accept(...mentionsOf(graph, details, node).map(({ range }) => ({ range, insert })))
  );
}
type RenameOp = Extract<GraphOperation, { kind: 'renameLabel' }>;

/** 図に出ている要求か要素の定義。何か所にもあれば、はじめのもの */
const boxOf = ({ statements }: RequirementDetails, id: string) =>
  statements.find((s): s is Box => s.kind === 'box' && s.nodeId === id);

function setField(
  source: string,
  graph: FlowGraph,
  details: RequirementDetails,
  { nodeId, field, value: written }: Extract<RequirementOperation, { kind: 'setRequirementField' }>,
): EditPlan {
  const node = graph.nodes.find((n) => n.id === nodeId);
  const box = boxOf(details, nodeId);
  if (!node?.requirement || !box) return refuse(MISSING);
  const order = FIELDS[node.shape === 'element' ? 'element' : 'requirement'];
  const value = normalizeLabel(written);
  const choices: readonly string[] | null =
    field === 'risk' ? RISKS : field === 'verifyMethod' ? VERIFY_METHODS : null;
  if (!order.includes(field) || (choices && value !== '' && !choices.includes(value)))
    return refuse(text('This field cannot be set here', 'この項目は、ここには書けません'));
  if (value === (node.requirement.fields[field] ?? '')) {
    const locked = box.fields.find((f) => f.key === field)?.locked;
    return locked ? refuse(locked) : accept();
  }
  const own = box.fields.filter((f) => f.key === field);
  const [first] = own;
  if (first?.locked) return refuse(first.locked);
  if (value === '') return accept(...own.map((f) => deleteStatement(source, f.range)));
  const insert = choices ? value : encode(value);
  if (first) return accept({ range: first.value, insert });

  const before = order.slice(0, order.indexOf(field));
  const after = box.fields.findLast((f) => before.includes(f.key)) ?? null;
  const indent = box.fields[0]
    ? indentAt(source, box.fields[0].range.start)
    : `${indentAt(source, box.range.start)}  `;
  const at = after ? lineEndAt(source, after.range.end) : box.open;
  return accept({
    range: { start: at, end: at },
    insert: `${eolOf(source)}${indent}${KEYS[field]}: ${insert}`,
  });
}

const ARROW = /^(<-|-)(\s*)(\w+)(\s*)(->|-)$/;

function setRelation(source: string, edge: FlowEdge, word: RelationWord): EditPlan {
  if (edge.requirement === word) return accept();
  const { start, end } = edge.arrowRange;
  const [, open = '', space = '', old] = ARROW.exec(source.slice(start, end)) ?? [];
  if (old === undefined) return refuse(MISSING);
  const at = start + open.length + space.length;
  return accept({ range: { start: at, end: at + old.length }, insert: word });
}

/** 両端の名前はそのままにして、矢印だけを逆に向ける。 */
function reverse(source: string, { arrowRange, requirement }: FlowEdge): EditPlan {
  const { start, end } = arrowRange;
  const isBack = source.startsWith('<-', start);
  const pad = (c: string | undefined) => (/\s/.test(c ?? ' ') ? '' : ' ');
  const arrow = isBack ? `- ${requirement} ->` : `<- ${requirement} -`;
  return accept({
    range: arrowRange,
    insert: pad(source[start - 1]) + arrow + pad(source[end]),
  });
}

function connect(
  source: string,
  graph: FlowGraph,
  details: RequirementDetails,
  ids: readonly [string, string],
): EditPlan {
  if (ids[0] === ids[1])
    return refuse(text('An item cannot be connected to itself', '自分自身にはつなげません'));
  const names: string[] = [];
  for (const id of ids) {
    const node = graph.nodes.find((n) => n.id === id);
    const box = boxOf(details, id);
    if (!node || !box) return refuse(MISSING);
    if (node.shape === 'element' && graph.nodes.some((n) => n !== node && n.label === node.label))
      return refuse(
        text(
          `A requirement is also named "${node.label}", and relations go to it. Rename one of them first`,
          `「${node.label}」という名前の要求もあり、関係はそちらにつながります。先にどちらかの名前を変えてください`,
        ),
      );
    names.push(source.slice(box.name.range.start, box.name.range.end));
  }
  const [from, to] = ids.map((id) => graph.nodes.find((n) => n.id === id)?.shape);
  const word = from === 'element' && to === 'requirement' ? 'satisfies' : 'traces';
  const edit = appendLine(source, graph, `${names[0]} - ${word} -> ${names[1]}`);
  return edit ? accept(edit) : refuse(MISSING);
}

function remove(
  source: string,
  graph: FlowGraph,
  details: RequirementDetails,
  op: Extract<GraphOperation, { kind: 'remove' }>,
): EditPlan {
  const nodes = graph.nodes.filter((n) => op.nodeIds.includes(n.id));
  const edges = graph.edges.filter(
    (e) => op.edgeIds.includes(e.id) || op.nodeIds.includes(e.from) || op.nodeIds.includes(e.to),
  );
  if (nodes.length < op.nodeIds.length || op.edgeIds.some((id) => !edges.some((e) => e.id === id)))
    return refuse(MISSING);
  const gone = details.statements.filter((s) =>
    s.kind === 'box'
      ? nodes.some((n) => n.id === s.nodeId)
      : s.kind === 'relation' && edges.some((e) => e.id === s.edgeId),
  );
  for (const node of nodes) {
    const names = mentionsOf(graph, details, node);
    const left = details.statements.find(
      (s) => !gone.includes(s) && namesIn(s).some((n) => names.includes(n)),
    );
    if (!left) continue;
    const [line, word] = [lineOf(source, left.range), wordOf(left)];
    return refuse(
      text(
        `"${node.label}" is also used on line ${line} (${word}). Change that line in the code first`,
        `「${node.label}」は、${line} 行目（${word}）でも使われています。先にコードでその行を直してください`,
      ),
    );
  }
  return accept(...gone.map((s) => deleteStatement(source, s.range)));
}

// @trace SPEC-REQUIREMENT-003 SPEC-REQUIREMENT-004 SPEC-REQUIREMENT-005 SPEC-REQUIREMENT-006
/** 要求図での操作を、本文の書き換えに変える。 */
export function planRequirementEdit(
  source: string,
  graph: FlowGraph,
  details: RequirementDetails,
  op: GraphOperation,
): EditPlan {
  switch (op.kind) {
    case 'addNode': {
      if (op.shape !== 'requirement' && op.shape !== 'element')
        return refuse(
          text(
            'This shape cannot be added to a requirement diagram',
            '要求図には、この形を足せません',
          ),
        );
      const name = toRequirementName(op.label);
      if (name === '') return refuse(EMPTY);
      const taken = takenName(source, details, name);
      if (taken) return taken;
      const outer = graph.lastStatement ? indentAt(source, graph.lastStatement.start) : '  ';
      const edit = appendLine(
        source,
        graph,
        `${op.shape} ${encode(name)} {${eolOf(source)}${outer}}`,
      );
      return edit ? accept(edit) : refuse(MISSING);
    }
    case 'renameLabel':
      return rename(source, graph, details, op);
    case 'setRequirementKind': {
      const box = boxOf(details, op.nodeId);
      if (!box) return refuse(MISSING);
      if (box.type === 'element')
        return refuse(
          text('An element has no kind of requirement', '要素には、要求の種類がありません'),
        );
      return box.type === op.type ? accept() : accept({ range: box.keyword, insert: op.type });
    }
    case 'setRequirementField':
      return setField(source, graph, details, op);
    case 'connect':
      return connect(source, graph, details, [op.from, op.to]);
    case 'relabelEdge':
      return refuse(KIND_ONLY);
    case 'setRequirementRelation':
    case 'reverseRequirementRelation': {
      const edge = graph.edges.find((e) => e.id === op.edgeId);
      if (!edge) return refuse(MISSING);
      return op.kind === 'setRequirementRelation'
        ? setRelation(source, edge, op.relation)
        : reverse(source, edge);
    }
    case 'remove':
      return remove(source, graph, details, op);
    case 'moveNode':
      return refuse(
        text(
          'Items cannot be moved, because Mermaid has no syntax for positions in requirement diagrams',
          '要求図には位置の書き方がないので、動かせません',
        ),
      );
    default:
      return refuse(
        text('This cannot be done in a requirement diagram', '要求図では、この操作は使えません'),
      );
  }
}
