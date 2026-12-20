import { ACTOR_HEIGHT, CYLINDER_RIM } from '../application/geometry.ts';
import type { GraphSizes, Size } from '../application/layout-engine.ts';
import { LINE_HEIGHT } from '../application/text-lines.ts';
import type { FlowGraph, NodeShape } from '../domain/graph.ts';

const MIN_WIDTH = 60;
/** Mermaid が、文字の短いノードにも取る幅。丸には使わない */
const MIN_TEXT = 120;
let context: CanvasRenderingContext2D | null = null;

function textSize(label: string): Size {
  context ??= document.createElement('canvas').getContext('2d');
  const lines = label.split('\n');
  if (context) context.font = `14px ${getComputedStyle(document.body).fontFamily}`;
  const width = Math.max(...lines.map((l) => context?.measureText(l).width ?? l.length * 14));
  return { width: Math.ceil(width), height: lines.length * LINE_HEIGHT };
}

function nodeSize({ direction, sequence }: FlowGraph, label: string, shape: NodeShape): Size {
  // 文字のない形
  if (shape === 'start' || shape === 'end') return { width: 22, height: 22 };
  // 流れの向きに対して、横向きに置く
  if (shape === 'bar')
    return direction === 'TB' || direction === 'BT'
      ? { width: 72, height: 10 }
      : { width: 10, height: 72 };
  if (shape === 'diamond' && label === '') return { width: 32, height: 32 };
  const text = textSize(label);
  const wide = sequence ? text.width : Math.max(text.width, MIN_TEXT);
  // 中の長方形は、幅と高さの和が外枠の幅を超えなければ収まる
  if (shape === 'diamond') {
    const side = wide + text.height + 24;
    return { width: side, height: side };
  }
  if (shape === 'actor') {
    return { width: Math.max(MIN_WIDTH, text.width + 8), height: ACTOR_HEIGHT + text.height + 4 };
  }
  if (shape === 'circle') {
    const diameter = Math.max(MIN_WIDTH, Math.ceil(Math.hypot(text.width, text.height)) + 16);
    return { width: diameter, height: diameter };
  }
  // 円柱は、文字を真ん中に置いたまま、上下の丸みの分だけ高くする
  const rims = shape === 'cylinder' ? CYLINDER_RIM * 2 : 0;
  return { width: Math.max(MIN_WIDTH, wide + 32), height: text.height + 20 + rims };
}

export function measureGraph(graph: FlowGraph): GraphSizes {
  return {
    nodes: new Map(graph.nodes.map((n) => [n.id, nodeSize(graph, n.label, n.shape)])),
    edgeLabels: new Map(
      graph.edges
        .filter((e) => e.label !== '')
        .map((e) => {
          const { width, height } = textSize(e.label);
          return [e.id, { width: width + 16, height: height + 4 }];
        }),
    ),
    frameTitles: new Map(
      graph.frames.filter((f) => f.title !== '').map((f) => [f.id, textSize(f.title)]),
    ),
  };
}
