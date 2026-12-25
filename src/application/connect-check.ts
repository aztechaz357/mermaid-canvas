import { AUTO_FRAME_ID } from '../domain/frame-connect.ts';
import type { FlowGraph } from '../domain/graph.ts';
import type { GraphOperation } from '../domain/plan-edit.ts';

type Connection = Extract<GraphOperation, { kind: 'connect' }>;

// @trace SPEC-GROUP-008
/** フローチャートに矢印が 1 本だけ増え、ほかは枠の入れ子や色の指定先も含めて、もとのままか。 */
export function isExpectedConnection(
  before: FlowGraph,
  after: FlowGraph,
  { from, to }: Connection,
): boolean {
  const contents = ({ direction, nodes, edges, frames, statements }: FlowGraph) => {
    // ID のない枠には ID を書き足すので、枠は並びの番号で表す
    const at = new Map(frames.map((f, i) => [f.id, `frame ${i}`]));
    const name = (id: string) => at.get(id) ?? id;
    return {
      direction,
      nodes: nodes
        .map(({ id, label, shape, position }) => JSON.stringify([id, label, shape, position.value]))
        .sort(),
      edges: edges.map((e) => [name(e.from), name(e.to), e.label, e.kind, e.length ?? 1]),
      frames: frames.map((f) => [
        ...[f.kind, f.title, f.direction, f.parent === null ? null : name(f.parent)],
        f.nodeIds.toSorted(),
      ]),
      targets: statements.flatMap((s) => (s.kind === 'reference' ? [s.ids.map(name)] : [])),
      name,
    };
  };
  const { name, ...was } = contents(before);
  const { name: _, ...now } = contents(after);
  const isNamed = before.frames.every(
    (f, i) => AUTO_FRAME_ID.test(f.id) || f.id === after.frames[i]?.id,
  );
  const edges = [...was.edges, [name(from), name(to), '', 'arrow', 1]];
  return isNamed && JSON.stringify({ ...was, edges }) === JSON.stringify(now);
}
