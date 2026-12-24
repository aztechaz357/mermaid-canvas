import type { FlowEdge, FlowGraph, FlowNode } from '../domain/graph.ts';
import { normalizeLabel } from '../domain/label.ts';
import type { GraphOperation } from '../domain/plan-edit.ts';

function fields({ label, c4 }: FlowNode | FlowEdge) {
  return { macro: c4?.macro, label, techn: c4?.techn ?? '', descr: c4?.descr ?? '' };
}
function contents(graph: FlowGraph) {
  const parent = new Map(graph.frames.flatMap((f) => f.nodeIds.map((id) => [id, f.id] as const)));
  return {
    nodes: graph.nodes.map((n) => ({ id: n.id, parent: parent.get(n.id), ...fields(n) })),
    edges: graph.edges.map((e) => ({ from: e.from, to: e.to, ...fields(e) })),
    frames: graph.frames.map(({ id, title, parent }) => {
      const { macro = '', rest = '' } = graph.c4?.boundaries.find((b) => b.id === id) ?? {};
      return { id, title, parent, macro, rest };
    }),
    settings: graph.c4?.settings,
  };
}
function snapshot(view: ReturnType<typeof contents>) {
  view.nodes.sort((a, b) => a.id.localeCompare(b.id));
  view.frames.sort((a, b) => a.id.localeCompare(b.id));
  return JSON.stringify(view);
}

// @trace SPEC-C4-006 SPEC-C4-009 SPEC-C4-010
/** 枠内に追加したときは要素の出現順が変わる。関係は同じ端点のものもあるので順番で照合する。 */
export function isExpectedC4Edit(before: FlowGraph, after: FlowGraph, op: GraphOperation) {
  if (!after.c4) return false;
  const view = contents(before);
  switch (op.kind) {
    case 'renameLabel':
    case 'setC4Field': {
      const node = view.nodes.find((n) => n.id === op.nodeId);
      if (!node) return false;
      if (op.kind === 'renameLabel') node.label = normalizeLabel(op.label);
      else node[op.field] = normalizeLabel(op.value);
      break;
    }
    case 'relabelEdge': {
      const edge = view.edges[before.edges.findIndex((e) => e.id === op.edgeId)];
      if (!edge) return false;
      edge.label = normalizeLabel(op.label);
      break;
    }
    case 'addC4':
      view.nodes.push({
        id: op.nodeId,
        parent: op.parent,
        macro: op.macro,
        label: normalizeLabel(op.label),
        techn: '',
        descr: '',
      });
      break;
    case 'connect':
      view.edges.push({
        from: op.from,
        to: op.to,
        macro: 'Rel',
        label: normalizeLabel(op.label ?? ''),
        techn: '',
        descr: '',
      });
      break;
    case 'remove':
      view.nodes = view.nodes.filter((n) => !op.nodeIds.includes(n.id));
      view.edges = view.edges.filter(
        (e, i) =>
          !op.nodeIds.includes(e.from) &&
          !op.nodeIds.includes(e.to) &&
          !op.edgeIds.includes(before.edges[i]?.id ?? ''),
      );
      break;
    case 'wrapNodes': {
      const members = view.nodes.filter((n) => op.nodeIds.includes(n.id));
      view.frames.push({
        id: op.frameId,
        title: normalizeLabel(op.title),
        parent: members[0]?.parent ?? null,
        macro: 'System_Boundary',
        rest: JSON.stringify([op.frameId]),
      });
      for (const n of members) n.parent = op.frameId;
      break;
    }
    case 'relabelFrame':
    case 'setC4Boundary': {
      const frame = view.frames.find((f) => f.id === op.frameId);
      if (!frame) return false;
      if (op.kind === 'setC4Boundary') frame.macro = op.macro;
      else frame.title = normalizeLabel(op.label);
      break;
    }
    case 'removeFrame': {
      const gone = view.frames.find((f) => f.id === op.frameId);
      if (!gone) return false;
      view.frames = view.frames.filter((f) => f !== gone);
      for (const n of view.nodes) if (n.parent === gone.id) n.parent = gone.parent ?? undefined;
      for (const f of view.frames) if (f.parent === gone.id) f.parent = gone.parent;
      break;
    }
    default:
      return false;
  }
  return snapshot(view) === snapshot(contents(after));
}
