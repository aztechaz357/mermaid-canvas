import type { ArrowKindChange } from '../domain/arrow-kind.ts';
import type { FlowGraph } from '../domain/graph.ts';
import type { Reconnection } from '../domain/reconnect.ts';

/** `at` より前に、そのノードが書かれているか。 */
const isWritten = (nodes: FlowGraph['nodes'], id: string, at: number) =>
  nodes.some((n) => n.id === id && n.mentions.some((m) => m.range.start < at));

// @trace SPEC-EDIT-015 SPEC-EDIT-018 SPEC-EDIT-019
/** 1 本の矢印の端か種類だけが変わり、ほかの矢印・ノード・枠が、順番も含めてもとのままか。 */
export function isExpectedArrowEdit(
  before: FlowGraph,
  after: FlowGraph,
  op: Reconnection | ArrowKindChange,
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
  const change = op.kind === 'reconnect' ? { [op.side]: op.nodeId } : { kind: op.arrow };
  const edges = before.edges.map((e) => (e.id === op.edgeId ? { ...e, ...change } : e));
  return contents({ ...before, edges }) === contents(after);
}
