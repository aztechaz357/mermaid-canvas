import type { FlowGraph } from './graph.ts';
import { BRACKETS, type BracketShape, encodeLabel, isPlain } from './label.ts';
import type { EditPlan } from './plan-edit.ts';
import { type Text, text } from './text.ts';

export type NodeShapeChange = {
  readonly kind: 'setNodeShape';
  readonly nodeId: string;
  readonly shape: BracketShape;
};

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });

// @trace SPEC-EDIT-020 SPEC-EDIT-021
/** ノードの形を変える。形を決めている括弧だけを書き換え、ID だけなら括弧を足す。 */
export function planNodeShape(
  source: string,
  graph: FlowGraph,
  { nodeId, shape }: NodeShapeChange,
): EditPlan {
  const node = graph.nodes.find((n) => n.id === nodeId);
  if (!node?.shapePlace)
    return refuse(text('The node is not in the code', 'ノードが本文にありません'));
  const place = node.shapePlace;
  if (place.kind === 'locked') return refuse(place.reason);
  if (node.shape === shape) return { ok: true, edits: [] };
  const [open, close] = BRACKETS[shape];
  if (place.kind === 'absent') {
    const range = { start: place.insertAt, end: place.insertAt };
    return { ok: true, edits: [{ range, insert: open + encodeLabel(node.label, false) + close }] };
  }
  const written = source.slice(place.label.start, place.label.end);
  // 引用符がないと、`/` や括弧は形の記号と読まれることがある
  const label = written.startsWith('"') || isPlain(written) ? written : `"${written.trim()}"`;
  return { ok: true, edits: [{ range: place.range, insert: open + label + close }] };
}
