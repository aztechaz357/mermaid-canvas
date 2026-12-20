import type { GraphSizes, Size } from '../application/layout-engine.ts';
import type { FlowGraph, NodeShape } from '../domain/graph.ts';

const LINE_HEIGHT = 20;
const MIN_WIDTH = 60;
let context: CanvasRenderingContext2D | null = null;

/** Mermaid のラベルでは、`<br>` が改行になる。 */
export function displayLabel(label: string): string {
  return label.replace(/<br\s*\/?>/gi, '\n');
}

function textSize(label: string): Size {
  context ??= document.createElement('canvas').getContext('2d');
  const lines = displayLabel(label).split('\n');
  if (context) context.font = `14px ${getComputedStyle(document.body).fontFamily}`;
  const width = Math.max(...lines.map((l) => context?.measureText(l).width ?? l.length * 14));
  return { width: Math.ceil(width), height: lines.length * LINE_HEIGHT };
}

function nodeSize(label: string, shape: NodeShape): Size {
  const text = textSize(label);
  // ひし形の中に収まる長方形は、縦横ともに外枠の半分まで
  if (shape === 'diamond') {
    return { width: 2 * (text.width + 12), height: 2 * (text.height + 8) };
  }
  return { width: Math.max(MIN_WIDTH, text.width + 32), height: text.height + 20 };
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
