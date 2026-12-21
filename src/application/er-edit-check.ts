import { NEW_LINE } from '../domain/er-edit.ts';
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
    relation: readonly unknown[];
  }[];
  frames: {
    readonly id: string;
    readonly title: string;
    parent: string | null;
    nodeIds: string[];
  }[];
};

function factsOf({ nodes, edges, frames, er }: FlowGraph): Facts {
  return {
    nodes: nodes.map(({ id, label }) => ({ id, label, trait: er?.traits[id] ?? '' })),
    edges: edges.map(({ id, from, to, label, relation: r }) => ({
      ...{ id, from, to, label },
      relation: [r?.start, r?.end, r?.dotted],
    })),
    frames: frames.map(({ id, title, parent, nodeIds }) => ({
      ...{ id, title, parent },
      nodeIds: [...nodeIds],
    })),
  };
}

/** 中のものが消えた枠を、外側に向かって消す。 */
function withoutEmptyFrames(frames: Facts['frames']): Facts['frames'] {
  let now = frames;
  for (;;) {
    const kept = now.filter(
      (f) => f.nodeIds.length > 0 || now.some((inner) => inner.parent === f.id),
    );
    if (kept.length === now.length) return now;
    now = kept;
  }
}

/** 操作をしたら、そうなるはずの図。 */
function expectedAfter(before: FlowGraph, op: GraphOperation): Facts {
  const facts = factsOf(before);
  switch (op.kind) {
    case 'renameLabel':
      for (const n of facts.nodes) if (n.id === op.nodeId) n.label = normalizeLabel(op.label);
      break;
    case 'addNode':
      facts.nodes.push({
        id: op.nodeId,
        label: normalizeLabel(op.label),
        trait: before.er?.blankTrait ?? '',
      });
      break;
    case 'connect': {
      const { start, end, dotted } = NEW_LINE;
      const relation = [start, end, dotted];
      facts.edges.push({ id: '', from: op.from, to: op.to, label: '', relation });
      break;
    }
    case 'relabelEdge':
      for (const e of facts.edges) if (e.id === op.edgeId) e.label = normalizeLabel(op.label);
      break;
    case 'setRelation':
      for (const e of facts.edges)
        if (e.id === op.edgeId)
          e.relation = [op.relation.start, op.relation.end, op.relation.dotted];
      break;
    case 'remove': {
      const nodes = new Set(op.nodeIds);
      const edges = new Set(op.edgeIds);
      facts.nodes = facts.nodes.filter((n) => !nodes.has(n.id));
      facts.edges = facts.edges.filter(
        (e) => !edges.has(e.id) && !nodes.has(e.from) && !nodes.has(e.to),
      );
      for (const f of facts.frames) f.nodeIds = f.nodeIds.filter((id) => !nodes.has(id));
      facts.frames = withoutEmptyFrames(facts.frames);
      break;
    }
    default:
      break;
  }
  return facts;
}

/** 線の ID は、足したり消したりすると番号がずれるので、両端と中身で比べる */
const comparable = ({ nodes, edges, frames }: Facts) =>
  JSON.stringify([
    nodes.map((n) => JSON.stringify([n.id, n.label, n.trait])).sort(),
    edges.map((e) => JSON.stringify([e.from, e.to, e.label, e.relation])).sort(),
    frames.map((f) => JSON.stringify([f.id, f.title, f.parent, [...f.nodeIds].sort()])).sort(),
  ]);

// @trace SPEC-ER-006
/** 書き換えた本文の図が、操作で決まるとおりになったか。属性・色・枠が変わっていないことも見る。 */
export function isExpectedErEdit(before: FlowGraph, after: FlowGraph, op: GraphOperation): boolean {
  const [had, has] = [before.er?.hiddenLines ?? 0, after.er?.hiddenLines ?? 0];
  // subgraph につないだ線は、つながる先が消えると一緒に消える
  if (op.kind === 'remove' ? has > had : has !== had) return false;
  return comparable(expectedAfter(before, op)) === comparable(factsOf(after));
}
