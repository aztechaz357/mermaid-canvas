import { normalizeMember } from '../domain/class-member.ts';
import type { ClassMember, FlowGraph } from '../domain/graph.ts';
import { normalizeLabel } from '../domain/label.ts';
import { idWithout, namespaceId } from '../domain/namespace-edit.ts';
import type { GraphOperation } from '../domain/plan-edit.ts';

type Line = { readonly id: string; readonly written: string };

type Facts = {
  nodes: {
    readonly id: string;
    label: string;
    readonly trait: string;
    /** 直接入っている namespace */
    parent: string | null;
    /** 種類。図に出るのは、はじめの 1 つ */
    annotations: readonly string[];
    type: string;
    /** 属性と操作の、書いた行 */
    members: [Line[], Line[]];
    /** 属性か操作のどちらかに足されるはずの行 */
    added?: string;
  }[];
  edges: {
    readonly id: string;
    readonly from: string;
    readonly to: string;
    label: string;
    /** 両端の形・点線・多重度 */
    relation: readonly unknown[];
  }[];
  frames: { id: string; title: string; parent: string | null }[];
};

const linesOf = (members: readonly ClassMember[] = []): Line[] =>
  members.map(({ id, written }) => ({ id, written }));

function factsOf({ nodes, edges, classes, frames }: FlowGraph): Facts {
  const parents = new Map(frames.flatMap((f) => f.nodeIds.map((id) => [id, f.id] as const)));
  return {
    frames: frames.map(({ id, title, parent }) => ({ id, title, parent })),
    nodes: nodes.map(({ id, label, classBox }) => ({
      ...{ id, label, trait: classes?.traits[id] ?? '' },
      parent: parents.get(id) ?? null,
      ...{ annotations: classes?.annotationNames[id] ?? [], type: classBox?.type ?? '' },
      members: [linesOf(classBox?.attributes), linesOf(classBox?.methods)],
    })),
    edges: edges.map(({ id, from, to, label, relation: r }) => ({
      ...{ id, from, to, label },
      relation: [r?.start, r?.end, r?.dotted, r?.startText, r?.endText],
    })),
  };
}

/** 操作をしたら、そうなるはずの図。 */
function expectedAfter(before: FlowGraph, op: GraphOperation): Facts {
  const facts = factsOf(before);
  switch (op.kind) {
    case 'renameLabel':
      for (const n of facts.nodes) if (n.id === op.nodeId) n.label = normalizeLabel(op.label);
      break;
    case 'addNode': {
      const trait = before.classes?.blankTrait ?? '';
      facts.nodes.push({
        id: op.nodeId,
        label: normalizeLabel(op.label),
        trait,
        parent: op.parent ?? null,
        annotations: [],
        type: '',
        members: [[], []],
      });
      break;
    }
    case 'placeInNamespace':
      for (const n of facts.nodes) if (op.nodeIds.includes(n.id)) n.parent = op.namespace;
      break;
    case 'wrapNodes': {
      const parent = facts.nodes.find((n) => n.id === op.nodeIds[0])?.parent ?? null;
      const id = parent === null ? namespaceId(op.frameId) : `${parent}.${op.frameId}`;
      facts.frames.push({ id, title: normalizeLabel(op.title), parent });
      for (const n of facts.nodes) if (op.nodeIds.includes(n.id)) n.parent = id;
      break;
    }
    case 'relabelFrame':
      for (const f of facts.frames) if (f.id === op.frameId) f.title = normalizeLabel(op.label);
      break;
    case 'removeFrame': {
      const move = (id: string | null) => id && idWithout(id, op.frameId);
      facts.frames = facts.frames.flatMap((f) =>
        f.id === op.frameId ? [] : [{ ...f, id: move(f.id) ?? '', parent: move(f.parent) }],
      );
      for (const n of facts.nodes) n.parent = move(n.parent);
      break;
    }
    case 'setAnnotation': {
      const name = op.annotation.trim();
      for (const n of facts.nodes)
        if (n.id === op.nodeId) n.annotations = name ? [name, ...n.annotations.slice(1)] : [];
      break;
    }
    case 'setTypeParameter':
      for (const n of facts.nodes) if (n.id === op.nodeId) n.type = op.type.trim();
      break;
    case 'setMultiplicity':
      for (const e of facts.edges) {
        if (e.id !== op.edgeId) continue;
        const relation = [...e.relation];
        relation[op.side === 'start' ? 3 : 4] = op.text.trim();
        e.relation = relation;
      }
      break;
    case 'addMember':
      for (const n of facts.nodes) if (n.id === op.nodeId) n.added = normalizeMember(op.text);
      break;
    case 'editMember':
      for (const n of facts.nodes) {
        if (!n.members.flat().some((m) => m.id === op.memberId)) continue;
        n.members = [dropLine(n.members[0], op.memberId), dropLine(n.members[1], op.memberId)];
        n.added = normalizeMember(op.text);
      }
      break;
    case 'moveMember':
      for (const n of facts.nodes)
        for (const list of n.members) {
          const i = list.findIndex((m) => m.id === op.memberId);
          const [member, other] = [list[i], list[i + op.by]];
          if (i < 0 || !member || !other) continue;
          list[i] = other;
          list[i + op.by] = member;
        }
      break;
    case 'relabelEdge':
      for (const e of facts.edges) if (e.id === op.edgeId) e.label = normalizeLabel(op.label);
      break;
    case 'setRelation': {
      const { start, end, dotted } = op.relation;
      for (const e of facts.edges)
        if (e.id === op.edgeId) e.relation = [start, end, dotted, ...e.relation.slice(3)];
      break;
    }
    case 'connect': {
      const relation = ['none', 'dependency', false, '', ''];
      facts.edges.push({ id: '', from: op.from, to: op.to, label: '', relation });
      break;
    }
    case 'remove': {
      const gone = new Set(op.nodeIds);
      facts.edges = facts.edges.filter(
        (e) => !op.edgeIds.includes(e.id) && !gone.has(e.from) && !gone.has(e.to),
      );
      // 丸で書いたインターフェースは、線と一緒に消える
      const isLeft = (id: string) =>
        before.nodes.some((n) => n.id === id && n.shape === 'class') ||
        facts.edges.some((e) => e.from === id || e.to === id);
      facts.nodes = facts.nodes.filter((n) => !gone.has(n.id) && isLeft(n.id));
      for (const id of op.memberIds ?? [])
        for (const n of facts.nodes)
          n.members = [dropLine(n.members[0], id), dropLine(n.members[1], id)];
      break;
    }
  }
  return facts;
}

const dropLine = (lines: readonly Line[], id: string) => lines.filter((m) => m.id !== id);

/** 足されるはずの行を、属性か操作のどちらかから 1 つ除く。なければ `null` */
function withoutAdded(members: [Line[], Line[]], added: string): [Line[], Line[]] | null {
  for (const [i, list] of members.entries()) {
    const at = list.findIndex((m) => m.written === added);
    if (at < 0) continue;
    const without = list.filter((_, j) => j !== at);
    return i === 0 ? [without, members[1]] : [members[0], without];
  }
  return null;
}

/** 丸で書いたインターフェースの ID は、消すと番号がずれるので、番号を除いて比べる。 */
const plainId = (id: string) => (id.startsWith('()') ? id.replace(/@\d+$/, '') : id);

/** 属性と操作の ID は、足したり消したりすると番号がずれるので、書いた行だけを比べる */
const writtenOf = (members: [Line[], Line[]]) => members.map((list) => list.map((m) => m.written));

const comparable = ({ nodes, edges }: Facts) =>
  JSON.stringify([
    nodes
      .map((n) =>
        JSON.stringify([
          plainId(n.id),
          n.label,
          n.trait,
          n.parent,
          n.annotations,
          n.type,
          writtenOf(n.members),
        ]),
      )
      .sort(),
    edges.map((e) => JSON.stringify([plainId(e.from), plainId(e.to), e.label, e.relation])).sort(),
  ]);

const framesOf = ({ frames }: Facts) =>
  frames.map((f) => JSON.stringify([f.id, f.title, f.parent]));

// @trace SPEC-CLASS-006 SPEC-CLASS-009 SPEC-CLASS-010 SPEC-CLASS-011
/** 書き換えた本文の図が、操作で決まるとおりになったか。属性・種類・色・メモが変わっていないことも見る。 */
export function isExpectedClassEdit(
  before: FlowGraph,
  after: FlowGraph,
  op: GraphOperation,
): boolean {
  const expected = expectedAfter(before, op);
  const actual = factsOf(after);
  const [had, has] = [framesOf(expected), framesOf(actual)];
  // 空になった namespace は消える。クラスの入った namespace が消えれば、クラスの入る所も変わる
  const canVanish = op.kind === 'remove' || op.kind === 'placeInNamespace';
  if (!has.every((f) => had.includes(f)) || (!canVanish && has.length !== had.length)) return false;
  for (const n of expected.nodes) {
    if (n.added === undefined) continue;
    const found = actual.nodes.find((a) => a.id === n.id);
    const rest = found && withoutAdded(found.members, n.added);
    if (!found || !rest) return false;
    found.members = rest;
  }
  return comparable(expected) === comparable(actual);
}

/** 属性と操作を、本文に書いた順に並べる。ID の番号が、書いた順になっている */
function linesInOrder(graph: FlowGraph, nodeId: string): ClassMember[] {
  const box = graph.nodes.find((n) => n.id === nodeId)?.classBox;
  const number = (id: string) => Number(/#(\d+)$/.exec(id)?.[1] ?? 0);
  return [...(box?.attributes ?? []), ...(box?.methods ?? [])].sort(
    (a, b) => number(a.id) - number(b.id),
  );
}

// @trace SPEC-CLASS-009
/** 前の本文の `at` に足した、属性か操作の ID。同じ行がほかにもあるので、文字ではなく場所で決める。見つからなければ `null` */
export function addedMemberId(
  before: FlowGraph,
  after: FlowGraph,
  nodeId: string,
  at: number,
): string | null {
  const above = linesInOrder(before, nodeId).filter((line) => line.range.start < at);
  return linesInOrder(after, nodeId)[above.length]?.id ?? null;
}
