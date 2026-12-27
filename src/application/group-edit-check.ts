import { AUTO_FRAME_ID } from '../domain/frame-connect.ts';
import type { FlowGraph, Frame, Point } from '../domain/graph.ts';
import { normalizeLabel } from '../domain/label.ts';
import { type GraphOperation, writablePoint } from '../domain/plan-edit.ts';

type Fact = {
  id: string;
  kind: string;
  title: string;
  parent: string | null;
  direction: string | null;
  look: string;
};
type Facts = {
  nodes: { id: string; parent: string | null; look: string }[];
  edges: { from: string; to: string; look: string }[];
  frames: Fact[];
};

const placeOf = (at: Point | null | undefined) => (at ? [at.x, at.y] : null);

function factsOf({ nodes, edges, frames, state }: FlowGraph): Facts {
  const parents = new Map(frames.flatMap((f) => f.nodeIds.map((id) => [id, f.id])));
  // はじめの行は、入っている枠の ID
  const traitOf = (id: string) => state?.traits[id]?.split('\n').slice(1) ?? [];
  return {
    nodes: nodes.map(({ id, label, shape, position }) => ({
      id,
      parent: parents.get(id) ?? null,
      look: JSON.stringify([label, shape, placeOf(position.value), traitOf(id)]),
    })),
    edges: edges.map(({ from, to, label, kind }) => ({
      from,
      to,
      look: JSON.stringify([label, kind]),
    })),
    frames: frames.map(({ id, kind, title, parent, direction }: Frame) => ({
      // どの枠がレーンになるかは、入れ子の形で決まる
      ...{ id, kind: kind === 'lane' ? 'subgraph' : kind, title, parent, direction },
      look: JSON.stringify(traitOf(id)),
    })),
  };
}

/** ノードを、その位置に動かしたときの見た目。 */
function lookAt(graph: FlowGraph, nodeId: string, at: Point): string {
  const nodes = graph.nodes.map((n) => ({
    ...n,
    position: { ...n.position, value: writablePoint(at) },
  }));
  return factsOf({ ...graph, nodes }).nodes.find((n) => n.id === nodeId)?.look ?? '';
}

/** 操作をしたら、そうなるはずの図。 */
function expectedAfter(before: FlowGraph, op: GraphOperation): Facts {
  const facts = factsOf(before);
  switch (op.kind) {
    case 'addNode':
      facts.nodes.push({
        id: op.nodeId,
        parent: op.parent ?? null,
        look: JSON.stringify([
          normalizeLabel(op.label),
          op.shape,
          placeOf(op.at && writablePoint(op.at)),
          [],
        ]),
      });
      break;
    case 'wrapNodes': {
      const inside = facts.nodes.filter((n) => op.nodeIds.includes(n.id));
      facts.frames.push({
        id: op.frameId,
        kind: before.state ? 'state' : 'subgraph',
        title: normalizeLabel(op.title),
        parent: inside[0]?.parent ?? null,
        direction: before.state ? 'TB' : null,
        look: '[]',
      });
      for (const n of inside) n.parent = op.frameId;
      break;
    }
    case 'placeInFrame':
      for (const n of facts.nodes) {
        if (n.id !== op.nodeId) continue;
        n.parent = op.frameId;
        if (op.at) n.look = lookAt(before, op.nodeId, op.at);
      }
      break;
    case 'nestFrame':
      for (const f of facts.frames) if (f.id === op.frameId) f.parent = op.parent;
      break;
    case 'relabelFrame':
      for (const f of facts.frames) if (f.id === op.frameId) f.title = normalizeLabel(op.label);
      break;
    case 'removeFrame': {
      const gone = facts.frames.find((f) => f.id === op.frameId);
      const outer = gone?.parent ?? null;
      facts.frames = facts.frames.filter((f) => f !== gone);
      for (const x of [...facts.nodes, ...facts.frames])
        if (x.parent === op.frameId) x.parent = outer;
      // 枠の中の `[*]` は、外側の `[*]` と 1 つになる
      const rename = (id: string) => {
        const mark = [`${op.frameId}_start`, `${op.frameId}_end`].indexOf(id);
        return before.state && mark >= 0 ? `${outer ?? 'root'}_${['start', 'end'][mark]}` : id;
      };
      for (const n of facts.nodes) n.id = rename(n.id);
      facts.nodes = [...new Map(facts.nodes.map((n) => [n.id, n])).values()];
      for (const e of facts.edges) [e.from, e.to] = [rename(e.from), rename(e.to)];
      break;
    }
  }
  return facts;
}

/** 枠の ID は順番で変わることがあるので、入れ子の形で比べる。`known` にない ID は見ない。 */
function comparable(
  { nodes, edges, frames }: Facts,
  known: ReadonlySet<string>,
  hasOrder: boolean,
): string {
  const inside = (parent: string | null): unknown[] => [
    nodes
      .filter((n) => n.parent === parent)
      .map((n) => JSON.stringify([n.id, n.look]))
      .sort(),
    frames
      .filter((f) => f.parent === parent)
      .map(({ id, kind, title, direction, look }) => {
        const name = known.has(id) && !AUTO_FRAME_ID.test(id) ? id : '';
        return JSON.stringify([name, kind, title, direction, look, inside(id)]);
      })
      .sort(),
  ];
  const written = edges.map(({ from, to, look }) => JSON.stringify([from, to, look]));
  const lines = hasOrder ? written : written.sort();
  return JSON.stringify([inside(null), lines, nodes.length, frames.length]);
}

// @trace SPEC-GROUP-005
/** 枠を書き換えた本文の図が、操作で決まるとおりになったか。 */
export function isExpectedGroupEdit(
  before: FlowGraph,
  after: FlowGraph,
  op: GraphOperation,
): boolean {
  const known = new Set(before.frames.map((f) => f.id));
  if (op.kind === 'wrapNodes') known.add(op.frameId);
  // 枠の外へ出した矢印は、順番が変わる。番号で矢印を指す文がなければ、見た目に関わらない
  const isMove = op.kind === 'placeInFrame' || op.kind === 'nestFrame';
  const hasOrder = !isMove || before.statements.some((s) => s.kind === 'linkStyle');
  return (
    before.direction === after.direction &&
    comparable(expectedAfter(before, op), known, hasOrder) ===
      comparable(factsOf(after), known, hasOrder)
  );
}
