import type { FlowGraph } from '../domain/graph.ts';
import { laneOf, type SwimlaneOperation } from '../domain/swimlane-edit.ts';

/** ID を書いていないレーンに、Mermaid が順番で付ける ID。 */
const AUTO_ID = /^subGraph\d+$/;

function contents(graph: FlowGraph) {
  /** 順番で変わる ID は、題で見分ける */
  const nameOf = (id: string) => {
    const frame = AUTO_ID.test(id) && graph.frames.find((f) => f.id === id);
    return frame ? `* ${frame.title}` : id;
  };
  const parents = new Map(graph.frames.flatMap((f) => f.nodeIds.map((id) => [id, f.id] as const)));
  const isLate = (id: string, at: number) =>
    graph.nodes.some((n) => n.id === id && n.mentions.every((m) => m.range.start >= at));
  const isNumbered = graph.statements.some((s) => s.kind === 'linkStyle');
  const edges = graph.edges.map((e) =>
    JSON.stringify([nameOf(e.from), nameOf(e.to), e.label, e.kind, e.length]),
  );
  return {
    direction: graph.direction,
    nodes: graph.nodes.map(({ id, label, shape, position }) => {
      const parent = parents.get(id);
      return {
        ...{ id, look: JSON.stringify([label, shape, position.blocks.length]) },
        parent: parent === undefined ? null : nameOf(parent),
      };
    }),
    // 番号で指していなければ、並び順は見た目に関わらない
    edges: isNumbered ? edges : edges.toSorted(),
    lanes: graph.frames.filter((f) => f.parent === null).map((f) => nameOf(f.id)),
    frames: graph.frames
      .map((f) =>
        JSON.stringify([nameOf(f.id), f.title, f.direction, f.parent && nameOf(f.parent)]),
      )
      .toSorted(),
    /** `click` などが指しているのに、その後で初めて書かれるノード。前に書かれていないと効かない */
    late: graph.statements.flatMap((s) =>
      s.kind === 'reference' ? s.ids.filter((id) => isLate(id, s.range.start)) : [],
    ),
    nameOf,
  };
}

// @trace SPEC-SWIMLANE-007
/** レーンの並べ替えと、ノードの移動が、狙いどおりになったか。 */
export function isExpectedSwimlaneEdit(
  before: FlowGraph,
  after: FlowGraph,
  op: SwimlaneOperation,
): boolean {
  if (!after.swimlane) return false;
  const expected = contents(before);
  const actual = contents(after);
  if (op.kind === 'moveLane') {
    const { lanes, nameOf } = expected;
    const at = lanes.indexOf(nameOf(op.frameId));
    const [moved] = lanes.splice(at, 1);
    if (at < 0 || moved === undefined) return false;
    lanes.splice(at + op.by, 0, moved);
  } else {
    // 移したノードは、レーンの中のどの枠にあってもよい
    for (const id of op.nodeIds) {
      if (laneOf(after, id) !== op.lane) return false;
      for (const { nodes } of [expected, actual])
        for (const n of nodes) if (n.id === id) n.parent = null;
    }
  }
  const { late: lateBefore, ...a } = expected;
  const { late: lateAfter, ...b } = actual;
  const byId = (x: { id: string }, y: { id: string }) => (x.id < y.id ? -1 : 1);
  const written = ({ nodes, ...others }: Omit<ReturnType<typeof contents>, 'late'>) =>
    JSON.stringify([nodes.toSorted(byId), others]);
  return (
    written(a) === written(b) &&
    lateAfter.length <= lateBefore.length &&
    lateAfter.every((id) => lateBefore.includes(id))
  );
}
