import { ACTOR_HEIGHT, CYLINDER_RIM } from '../application/geometry.ts';
import type { GraphSizes, Size } from '../application/layout-engine.ts';
import { LINE_HEIGHT } from '../application/text-lines.ts';
import type { FlowGraph, NodeShape } from '../domain/graph.ts';

const MIN_WIDTH = 60;
let context: CanvasRenderingContext2D | null = null;

function textSize(label: string): Size {
  context ??= document.createElement('canvas').getContext('2d');
  const lines = label.split('\n');
  if (context) context.font = `14px ${getComputedStyle(document.body).fontFamily}`;
  const width = Math.max(...lines.map((l) => context?.measureText(l).width ?? l.length * 14));
  return { width: Math.ceil(width), height: lines.length * LINE_HEIGHT };
}

function nodeSize(label: string, shape: NodeShape): Size {
  // 文字のない形
  if (shape === 'start' || shape === 'end') return { width: 22, height: 22 };
  if (shape === 'bar') return { width: 72, height: 10 };
  if (shape === 'diamond' && label === '') return { width: 32, height: 32 };
  const text = textSize(label);
  // ひし形の中に収まる長方形は、縦横ともに外枠の半分まで
  if (shape === 'diamond') {
    return { width: 2 * (text.width + 12), height: 2 * (text.height + 8) };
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
  return { width: Math.max(MIN_WIDTH, text.width + 32), height: text.height + 20 + rims };
}

export function measureGraph(graph: FlowGraph): GraphSizes {
  return {
    nodes: new Map(graph.nodes.map((n) => [n.id, nodeSize(n.label, n.shape)])),
    edgeLabels: new Map(
      graph.edges
        .filter((e) => e.label !== '')
        .map((e) => {
          const { width, height } = textSize(e.label);
          return [e.id, { width: width + 12, height: height + 4 }];
        }),
    ),
  };
}
