import { lineEndAt } from './append-line.ts';
import type { FlowGraph, Frame } from './graph.ts';
import type { EditPlan } from './plan-edit.ts';
import { findSpot, splitChain } from './split-chain.ts';
import { type Text, text } from './text.ts';
import { eolOf, indentAt, type TextEdit } from './text-edit.ts';

/** 矢印の片方の端を、`nodeId` のノードに付け替える。`from` が根元、`to` が先 */
export type Reconnection = {
  readonly kind: 'reconnect';
  readonly edgeId: string;
  readonly side: 'from' | 'to';
  readonly nodeId: string;
};

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });

const IN_CODE = text(
  'Change an arrow written this way in the code',
  'この書き方の矢印は、コードで変えてください',
);

/** 枠の中にそのノードを書くと、ノードの入る枠が変わるか。先に閉じた枠のものは変わらない */
function wouldEnter(graph: FlowGraph, nodeId: string, frame: Frame): boolean {
  const own = graph.frames.find((f) => f.nodeIds.includes(nodeId));
  if (own?.id === frame.id) return false;
  return !own?.place || !frame.place || own.place.close.start > frame.place.close.start;
}

/** 矢印を外に書かなければならない、いちばん外側の枠。その場に書いてよければ `null` */
function frameToLeave(graph: FlowGraph, nodeId: string, parent: string | null): Frame | null {
  const frame = graph.frames.find((f) => f.id === parent);
  if (!frame || !wouldEnter(graph, nodeId, frame)) return null;
  return frameToLeave(graph, nodeId, frame.parent) ?? frame;
}

// @trace SPEC-EDIT-014 SPEC-EDIT-015 SPEC-EDIT-016
/** 矢印の端を付け替える。ほかの矢印とまとめて書いてあれば、順番を変えずに文を分ける。 */
export function planReconnect(source: string, graph: FlowGraph, op: Reconnection): EditPlan {
  const index = graph.edges.findIndex((e) => e.id === op.edgeId);
  const edge = graph.edges[index];
  if (!edge) return refuse(text('The arrow is not in the code', '矢印が本文にありません'));
  if (!graph.nodes.some((n) => n.id === op.nodeId))
    return refuse(
      text(`Node ${op.nodeId} is not in the code`, `ノード ${op.nodeId} が本文にありません`),
    );
  if (edge[op.side] === op.nodeId) return { ok: true, edits: [] };
  if (edge[op.side === 'to' ? 'from' : 'to'] === op.nodeId)
    return refuse(text('A node cannot be connected to itself', '自分自身にはつなげません'));
  const spot = findSpot(graph, op.edgeId);
  if (!spot) return refuse(IN_CODE);

  const { chain } = spot;
  const frame = frameToLeave(graph, op.nodeId, chain.parent);
  const change = { swap: { side: op.side, nodeId: op.nodeId } };
  const parts = splitChain(source, graph, spot, change, frame !== null);
  if ('en' in parts) return refuse(parts);
  const edits: TextEdit[] = [parts.edit];
  if (!frame) return { ok: true, edits };

  if (!frame.place) return refuse(IN_CODE);
  const { header, close } = frame.place;
  const inside = graph.edges.flatMap(({ arrowRange: { start } }, i) =>
    start >= header.start && start < close.end ? [i] : [],
  );
  const eol = eolOf(source);
  const line = parts.moved;
  if (inside.at(-1) === index) {
    const at = lineEndAt(source, close.end);
    // 消す範囲と同じ位置から始まることがあるので、後に置く
    edits.push({
      range: { start: at, end: at },
      insert: eol + indentAt(source, close.start) + line,
    });
  } else if (inside[0] === index) {
    const at = header.start;
    edits.push({ range: { start: at, end: at }, insert: line + eol + indentAt(source, at) });
  } else
    return refuse(
      text(
        'Writing it outside the frame would change the order of the arrows. Change it in the code',
        '枠の外に書くと、矢印の順番が変わります。コードで変えてください',
      ),
    );
  return { ok: true, edits };
}
