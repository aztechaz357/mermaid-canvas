import type { FlowGraph, FlowNode, NodeShape } from './graph.ts';
import { encodeLabel, normalizeLabel } from './label.ts';
import type { TextEdit } from './text-edit.ts';

/** GUI での 1 回の操作。 */
export type GraphOperation =
  | { readonly kind: 'renameLabel'; readonly nodeId: string; readonly label: string }
  | {
      readonly kind: 'addNode';
      /** `newNodeId` で決めた ID */
      readonly nodeId: string;
      readonly label: string;
      readonly shape: WritableShape;
    }
  | { readonly kind: 'connect'; readonly from: string; readonly to: string };

/** GUI から足せる形。 */
export type WritableShape = Exclude<NodeShape, 'other'>;

/** 本文のどこにも現れない、新しいノードの ID。 */
export function newNodeId(source: string): string {
  const words = new Set(source.match(/[\p{L}\p{N}_]+/gu));
  for (let n = 1; ; n++) {
    if (!words.has(`N${n}`)) return `N${n}`;
  }
}

export type EditPlan =
  | { readonly ok: true; readonly edits: readonly TextEdit[] }
  | { readonly ok: false; readonly reason: string };

const EMPTY_LABEL = 'ラベルを空にはできません';
const missingNode = (id: string) => `ノード ${id} が本文にありません`;

const refuse = (reason: string): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });

function renameLabel(source: string, node: FlowNode, written: string): EditPlan {
  const place = node.labelPlace;
  if (place.kind === 'locked') return refuse(place.reason);
  const label = normalizeLabel(written);
  if (label === '') return refuse(EMPTY_LABEL);
  if (label === node.label) return accept();

  if (place.kind === 'absent') {
    const at = place.insertAt;
    return accept({ range: { start: at, end: at }, insert: `[${encodeLabel(label, false)}]` });
  }
  const quoted = source[place.range.start] === '"';
  return accept({ range: place.range, insert: encodeLabel(label, quoted) });
}

const BRACKETS: Readonly<Record<WritableShape, readonly [string, string]>> = {
  rectangle: ['[', ']'],
  rounded: ['(', ')'],
  diamond: ['{', '}'],
};

/**
 * 最後の文の次に 1 行足す。途中に挟むと、`linkStyle 0` のように順番で決まる指定がずれるため、
 * いつも最後に足す。
 */
function appendLine(source: string, graph: FlowGraph, statement: string): EditPlan {
  const last = graph.lastStatement ?? graph.header;
  if (!last) return refuse('フローチャートの見出しが本文にありません');
  const lineStart = source.lastIndexOf('\n', last.start - 1) + 1;
  const indent = /^[ \t]*/.exec(source.slice(lineStart, last.start))?.[0] ?? '';
  const lineEnd = /\r?\n|$/.exec(source.slice(last.end));
  const at = last.end + (lineEnd?.index ?? 0);
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const insert = eol + indent + (graph.lastStatement ? '' : '  ') + statement;
  return accept({ range: { start: at, end: at }, insert });
}

function addNode(
  source: string,
  graph: FlowGraph,
  { nodeId, label: written, shape }: Extract<GraphOperation, { kind: 'addNode' }>,
): EditPlan {
  if (graph.nodes.some((n) => n.id === nodeId) || graph.subgraphIds.includes(nodeId)) {
    return refuse(`ID ${nodeId} は、もう使われています`);
  }
  const label = normalizeLabel(written);
  if (label === '') return refuse(EMPTY_LABEL);
  const [open, close] = BRACKETS[shape];
  return appendLine(source, graph, nodeId + open + encodeLabel(label, false) + close);
}

function connect(source: string, graph: FlowGraph, from: string, to: string): EditPlan {
  if (from === to) return refuse('自分自身にはつなげません');
  const missing = [from, to].find((id) => !graph.nodes.some((n) => n.id === id));
  if (missing !== undefined) return refuse(missingNode(missing));
  return appendLine(source, graph, `${from} --> ${to}`);
}

/**
 * GUI の操作を、本文の書き換えに変える。`graph` は `source` を解析した結果であること。
 * 安全に書き換えられないときは、推測せずに理由を返す。
 */
export function planEdit(source: string, graph: FlowGraph, op: GraphOperation): EditPlan {
  switch (op.kind) {
    case 'renameLabel': {
      const node = graph.nodes.find((n) => n.id === op.nodeId);
      return node ? renameLabel(source, node, op.label) : refuse(missingNode(op.nodeId));
    }
    case 'addNode':
      return addNode(source, graph, op);
    case 'connect':
      return connect(source, graph, op.from, op.to);
  }
}
