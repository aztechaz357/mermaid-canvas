import type { FlowGraph } from '../domain/graph.ts';
import { normalizeLabel } from '../domain/label.ts';
import type { GraphOperation } from '../domain/plan-edit.ts';

type Facts = {
  /** ID ごとの、ラベル・形・そのほかの性質 */
  readonly nodes: Map<string, readonly [string, string, string]>;
  edges: { readonly id: string; readonly from: string; readonly to: string; label: string }[];
};

function factsOf({ nodes, edges, state }: FlowGraph): Facts {
  return {
    nodes: new Map(nodes.map((n) => [n.id, [n.label, n.shape, state?.traits[n.id] ?? '']])),
    edges: edges.map(({ id, from, to, label }) => ({ id, from, to, label })),
  };
}

/** 操作をしたら、そうなるはずの図。 */
function expectedAfter(before: FlowGraph, op: GraphOperation): Facts {
  const facts = factsOf(before);
  const { nodes } = facts;
  switch (op.kind) {
    case 'renameLabel': {
      const [, shape = '', trait = ''] = nodes.get(op.nodeId) ?? [];
      nodes.set(op.nodeId, [normalizeLabel(op.label), shape, trait]);
      break;
    }
    case 'addNode':
      nodes.set(op.nodeId, [normalizeLabel(op.label), op.shape, '']);
      break;
    case 'relabelEdge':
      for (const e of facts.edges) if (e.id === op.edgeId) e.label = normalizeLabel(op.label);
      break;
    case 'connect': {
      const isFrame = (id: string) => before.frames.some((f) => f.id === id);
      // まだない開始と終了は、つなぐと現れる。枠の中のものは、その枠に入る
      const parentOf = (id: string, mark: string) =>
        before.frames.find((f) => id === `${f.id}_${mark}`)?.id ?? '';
      if (!nodes.has(op.from) && !isFrame(op.from))
        nodes.set(op.from, ['', 'start', parentOf(op.from, 'start')]);
      if (!nodes.has(op.to) && !isFrame(op.to))
        nodes.set(op.to, ['', 'end', parentOf(op.to, 'end')]);
      facts.edges.push({ id: '', from: op.from, to: op.to, label: '' });
      break;
    }
    case 'remove':
      for (const id of op.nodeIds) nodes.delete(id);
      facts.edges = facts.edges.filter(
        (e) =>
          !op.edgeIds.includes(e.id) && !op.nodeIds.includes(e.from) && !op.nodeIds.includes(e.to),
      );
      // 開始と終了は、つながりがなくなると消える
      for (const [id, [, shape]] of nodes) {
        if (shape !== 'start' && shape !== 'end') continue;
        if (!facts.edges.some((e) => e.from === id || e.to === id)) nodes.delete(id);
      }
      break;
  }
  return facts;
}

const comparable = ({ nodes, edges }: Facts) =>
  JSON.stringify([
    [...nodes].map((n) => JSON.stringify(n)).sort(),
    edges.map(({ from, to, label }) => JSON.stringify([from, to, label])).sort(),
  ]);

// @trace SPEC-STATE-006
/** 書き換えた本文の図が、操作で決まるとおりになったか。入れ子の枠・メモ・色が変わっていないことも見る。 */
export function isExpectedStateEdit(
  before: FlowGraph,
  after: FlowGraph,
  op: GraphOperation,
): boolean {
  return (
    comparable(expectedAfter(before, op)) === comparable(factsOf(after)) &&
    before.frames.every(({ id }) => before.state?.traits[id] === after.state?.traits[id]) &&
    before.frames.length === after.frames.length
  );
}
