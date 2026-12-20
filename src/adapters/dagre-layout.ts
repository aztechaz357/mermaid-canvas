import { Graph, layout } from '@dagrejs/dagre';
import type { Box, EdgeRoute, LayoutEngine, Point } from '../application/layout-engine.ts';

/** 中心から `toward` へ向かう半直線が、ひし形の辺と交わる点。 */
function onDiamond(box: Box, toward: Point): Point {
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const dx = toward.x - center.x;
  const dy = toward.y - center.y;
  const distance = Math.abs(dx) / (box.width / 2) + Math.abs(dy) / (box.height / 2);
  if (distance === 0) return center;
  return { x: center.x + dx / distance, y: center.y + dy / distance };
}

export const dagreLayout: LayoutEngine = {
  layout(graph, sizes) {
    const g = new Graph({ multigraph: true });
    g.setGraph({ rankdir: graph.direction, nodesep: 50, ranksep: 50, marginx: 8, marginy: 8 });
    g.setDefaultEdgeLabel(() => ({}));

    for (const { id } of graph.nodes) g.setNode(id, { ...(sizes.nodes.get(id) ?? DEFAULT_SIZE) });
    const drawable = graph.edges.filter((e) => g.hasNode(e.from) && g.hasNode(e.to));
    for (const e of drawable) {
      const label = sizes.edgeLabels.get(e.id);
      g.setEdge(e.from, e.to, label ? { ...label, labelpos: 'c' } : {}, e.id);
    }
    layout(g);

    // dagre の座標は中心なので、左上に直す
    const nodes = new Map<string, Box>();
    for (const { id } of graph.nodes) {
      const { x = 0, y = 0, width, height } = g.node(id);
      nodes.set(id, { x: x - width / 2, y: y - height / 2, width, height });
    }

    const diamonds = new Set(graph.nodes.filter((n) => n.shape === 'diamond').map((n) => n.id));
    const edges = new Map<string, EdgeRoute>();
    for (const e of drawable) {
      const { points: routed = [], x, y } = g.edge(e.from, e.to, e.id);
      const points = routed.map((p: Point) => ({ x: p.x, y: p.y }));
      const clip = (nodeId: string, end: number, next: number) => {
        const box = nodes.get(nodeId);
        const toward = points.at(next);
        if (diamonds.has(nodeId) && box && toward) points.splice(end, 1, onDiamond(box, toward));
      };
      clip(e.from, 0, 1);
      clip(e.to, -1, -2);
      const hasLabel = sizes.edgeLabels.has(e.id) && x !== undefined && y !== undefined;
      edges.set(e.id, { points, labelCenter: hasLabel ? { x, y } : null });
    }
    return { nodes, edges };
  },
};

const DEFAULT_SIZE = { width: 80, height: 40 };
