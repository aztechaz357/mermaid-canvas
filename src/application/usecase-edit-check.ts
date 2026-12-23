import type { FlowGraph } from '../domain/graph.ts';
import { normalizeLabel } from '../domain/label.ts';
import type { GraphOperation } from '../domain/plan-edit.ts';

function contents(graph: FlowGraph) {
  const { traits = {}, settings = [] } = graph.usecase ?? {};
  const parents = new Map(graph.frames.flatMap((f) => f.nodeIds.map((id) => [id, f.id] as const)));
  return {
    direction: graph.direction,
    nodes: graph.nodes.map(({ id, shape, label }) => ({
      ...{ id, shape, label },
      parent: parents.get(id) ?? null,
      // 足したものは、まだ何も付いていない
      trait: traits[id],
    })),
    edges: graph.edges.map(({ from, to, label, length, usecase }) => ({
      ...{ from, to, label, length },
      arrow: usecase?.arrow,
      name: usecase?.name,
    })),
    frames: graph.frames.map(({ id, title }) => ({ id, title, trait: traits[id] })),
    settings,
  };
}

/** 書いた場所が変わると現れる順も変わるので、名前の順にそろえて比べる。 */
function snapshot({ nodes, frames, ...rest }: ReturnType<typeof contents>): string {
  const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1);
  return JSON.stringify([nodes.toSorted(byId), frames.toSorted(byId), rest]);
}

// @trace SPEC-USECASE-006
/** 書き換えた本文の図が、操作で決まるとおりになったか。 */
export function isExpectedUsecaseEdit(
  before: FlowGraph,
  after: FlowGraph,
  op: GraphOperation,
): boolean {
  if (!after.usecase) return false;
  const view = contents(before);
  const { traits } = after.usecase;
  const edgeAt = (id: string) => view.edges[before.edges.findIndex((e) => e.id === id)];
  switch (op.kind) {
    case 'addNode':
      view.nodes.push({
        id: op.nodeId,
        shape: op.shape,
        label: normalizeLabel(op.label),
        parent: op.parent ?? null,
        trait: traits[op.nodeId],
      });
      break;
    case 'renameLabel': {
      const node = view.nodes.find((n) => n.id === op.nodeId);
      if (!node) return false;
      node.label = normalizeLabel(op.label);
      break;
    }
    case 'connect':
      view.edges.push({
        ...{ from: op.from, to: op.to, label: '', length: 1 },
        ...{ arrow: 'point', name: null },
      });
      break;
    case 'relabelEdge': {
      const edge = edgeAt(op.edgeId);
      if (!edge) return false;
      edge.label = normalizeLabel(op.label);
      break;
    }
    case 'setUsecaseArrow': {
      const edge = edgeAt(op.edgeId);
      if (!edge) return false;
      const isLong = ['point', 'reversedPoint', 'line'].includes(op.arrow);
      const wasFixed = edge.arrow === 'include' || edge.arrow === 'extend';
      if (!isLong) edge.length = 1;
      if (op.arrow === 'include' || op.arrow === 'extend') edge.label = `«${op.arrow}»`;
      else if (wasFixed) edge.label = '';
      edge.arrow = op.arrow;
      break;
    }
    case 'remove': {
      const gone = new Set(op.nodeIds);
      view.nodes = view.nodes.filter((n) => !gone.has(n.id));
      view.edges = view.edges.filter(
        (e, i) =>
          !gone.has(e.from) && !gone.has(e.to) && !op.edgeIds.includes(before.edges[i]?.id ?? ''),
      );
      break;
    }
    case 'placeInBoundary':
      for (const node of view.nodes) if (op.nodeIds.includes(node.id)) node.parent = op.boundary;
      break;
    case 'wrapNodes':
      view.frames.push({
        id: op.frameId,
        title: normalizeLabel(op.title),
        trait: traits[op.frameId],
      });
      for (const node of view.nodes) if (op.nodeIds.includes(node.id)) node.parent = op.frameId;
      break;
    case 'relabelFrame': {
      const frame = view.frames.find((f) => f.id === op.frameId);
      if (!frame) return false;
      frame.title = normalizeLabel(op.label);
      break;
    }
    case 'removeFrame':
      view.frames = view.frames.filter((f) => f.id !== op.frameId);
      for (const node of view.nodes) if (node.parent === op.frameId) node.parent = null;
      break;
    default:
      return false;
  }
  return snapshot(view) === snapshot(contents(after));
}
