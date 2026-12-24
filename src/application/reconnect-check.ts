import type { FlowGraph } from '../domain/graph.ts';
import type { Reconnection } from '../domain/reconnect.ts';

/** `at` より前に、そのノードが書かれているか。 */
const isWritten = (nodes: FlowGraph['nodes'], id: string, at: number) =>
  nodes.some((n) => n.id === id && n.mentions.some((m) => m.range.start < at));

// @trace SPEC-EDIT-015
/** 矢印の片方の端だけが変わり、ほかの矢印・ノード・枠が、順番も含めてもとのままか。 */
export function isExpectedReconnect(
  before: FlowGraph,
  after: FlowGraph,
  { edgeId, side, nodeId }: Reconnection,
): boolean {
  const contents = ({ direction, nodes, edges, frames, statements }: FlowGraph) =>
    JSON.stringify([
      direction,
      nodes
        .map(({ id, label, shape, position }) => [id, label, shape, position.value])
        .toSorted(([a], [b]) => (String(a) < String(b) ? -1 : 1)),
      edges.map((e) => [e.from, e.to, e.label, e.kind, e.length]),
      frames.map((f) => [f.id, f.title, f.parent, f.direction, f.nodeIds.toSorted()]),
      // `click` などは、前に書かれたノードにしか効かない。効くかどうかも変えない
      statements.flatMap((s) =>
        s.kind === 'reference'
          ? [s.ids.map((id) => [id, isWritten(nodes, id, s.range.start)])]
          : [],
      ),
    ]);
  const edges = before.edges.map((e) => (e.id === edgeId ? { ...e, [side]: nodeId } : e));
  return contents({ ...before, edges }) === contents(after);
}
