import type { FlowGraph } from '../domain/graph.ts';
import { normalizeLabel } from '../domain/label.ts';
import type { GraphOperation } from '../domain/plan-edit.ts';

type Facts = {
  nodes: { readonly id: string; label: string; readonly trait: string }[];
  edges: {
    readonly id: string;
    readonly from: string;
    readonly to: string;
    label: string;
    /** 両端の形・点線・多重度 */
    relation: readonly unknown[];
  }[];
};

function factsOf({ nodes, edges, classes }: FlowGraph): Facts {
  return {
    nodes: nodes.map(({ id, label }) => ({ id, label, trait: classes?.traits[id] ?? '' })),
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
      facts.nodes.push({ id: op.nodeId, label: normalizeLabel(op.label), trait });
      break;
    }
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
      break;
    }
  }
  return facts;
}

/** 丸で書いたインターフェースの ID は、消すと番号がずれるので、番号を除いて比べる。 */
const plainId = (id: string) => (id.startsWith('()') ? id.replace(/@\d+$/, '') : id);

const comparable = ({ nodes, edges }: Facts) =>
  JSON.stringify([
    nodes.map((n) => JSON.stringify([plainId(n.id), n.label, n.trait])).sort(),
    edges.map((e) => JSON.stringify([plainId(e.from), plainId(e.to), e.label, e.relation])).sort(),
  ]);

const framesOf = ({ frames }: FlowGraph) => frames.map((f) => JSON.stringify([f.id, f.title]));

// @trace SPEC-CLASS-006
/** 書き換えた本文の図が、操作で決まるとおりになったか。属性・種類・色・メモが変わっていないことも見る。 */
export function isExpectedClassEdit(
  before: FlowGraph,
  after: FlowGraph,
  op: GraphOperation,
): boolean {
  const [had, has] = [framesOf(before), framesOf(after)];
  // 空になった namespace は消える。クラスの入った namespace が消えれば、クラスの性質も変わる
  const isSameFrames =
    has.every((f) => had.includes(f)) && (op.kind === 'remove' || has.length === had.length);
  return isSameFrames && comparable(expectedAfter(before, op)) === comparable(factsOf(after));
}
