import type { FlowGraph, FlowNode } from './graph.ts';
import { encodeLabel, normalizeLabel } from './label.ts';
import type { TextEdit } from './text-edit.ts';

/** GUI での 1 回の操作。 */
export type GraphOperation = {
  readonly kind: 'renameLabel';
  readonly nodeId: string;
  readonly label: string;
};

export type EditPlan =
  | { readonly ok: true; readonly edits: readonly TextEdit[] }
  | { readonly ok: false; readonly reason: string };

const refuse = (reason: string): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });

function renameLabel(source: string, node: FlowNode, written: string): EditPlan {
  const place = node.labelPlace;
  if (place.kind === 'locked') return refuse(place.reason);
  const label = normalizeLabel(written);
  if (label === '') return refuse('ラベルを空にはできません');
  if (label === node.label) return accept();

  if (place.kind === 'absent') {
    const at = place.insertAt;
    return accept({ range: { start: at, end: at }, insert: `[${encodeLabel(label, false)}]` });
  }
  const quoted = source[place.range.start] === '"';
  return accept({ range: place.range, insert: encodeLabel(label, quoted) });
}

/**
 * GUI の操作を、本文の書き換えに変える。`graph` は `source` を解析した結果であること。
 * 安全に書き換えられないときは、推測せずに理由を返す。
 */
export function planEdit(source: string, graph: FlowGraph, op: GraphOperation): EditPlan {
  const node = graph.nodes.find((n) => n.id === op.nodeId);
  if (!node) return refuse(`ノード ${op.nodeId} が本文にありません`);
  return renameLabel(source, node, op.label);
}
