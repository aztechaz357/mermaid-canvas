import type { FlowGraph } from '../domain/graph.ts';
import type { GraphOperation } from '../domain/plan-edit.ts';

type Removal = Extract<GraphOperation, { kind: 'remove' }>;

// @trace SPEC-EDIT-013
/** 消したもの以外が、すべて元のまま残っているか。 */
export function isCleanRemoval(before: FlowGraph, after: FlowGraph, op: Removal): boolean {
  const nodes = (graph: FlowGraph, gone: readonly string[]) =>
    graph.nodes
      .filter((n) => !gone.includes(n.id))
      .map((n) => JSON.stringify([n.id, n.label, n.shape, n.position.value]))
      .sort();
  const edges = (graph: FlowGraph, gone: Removal) =>
    graph.edges
      .filter((e) => !gone.edgeIds.includes(e.id))
      .filter((e) => !gone.nodeIds.includes(e.from) && !gone.nodeIds.includes(e.to))
      .map((e) => [e.from, e.to, e.label, e.kind]);
  const nothing: Removal = { kind: 'remove', nodeIds: [], edgeIds: [] };
  return (
    JSON.stringify(nodes(before, op.nodeIds)) === JSON.stringify(nodes(after, [])) &&
    JSON.stringify(edges(before, op)) === JSON.stringify(edges(after, nothing)) &&
    JSON.stringify(before.frames.map((f) => [f.id, f.parent])) ===
      JSON.stringify(after.frames.map((f) => [f.id, f.parent]))
  );
}
