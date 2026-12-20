import { Graph, layout } from '@dagrejs/dagre';
import { borderPoint } from '../application/geometry.ts';
import type { Box, EdgeRoute, LayoutEngine, Point } from '../application/layout-engine.ts';
import type { NodeShape } from '../domain/graph.ts';

/**
 * 自動配置の左上。Mermaid は負の位置を無視するので、原点から離して、
 * ノードを左や上にも動かせるようにする。
 */
const ORIGIN = 500;

// @trace SPEC-VIEW-006 SPEC-VIEW-007
/** 外枠の四角より内側に、縁がある形。 */
const INSET: ReadonlySet<NodeShape> = new Set(['diamond', 'circle', 'start', 'end']);

export const dagreLayout: LayoutEngine = {
  layout(graph, sizes) {
    const g = new Graph({ multigraph: true });
    g.setGraph({
      rankdir: graph.direction,
      nodesep: 50,
      ranksep: 50,
      marginx: ORIGIN,
      marginy: ORIGIN,
    });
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

    const shapes = new Map(graph.nodes.map((n) => [n.id, n.shape]));
    const edges = new Map<string, EdgeRoute>();
    for (const e of drawable) {
      const { points: routed = [], x, y } = g.edge(e.from, e.to, e.id);
      const points = routed.map((p: Point) => ({ x: p.x, y: p.y }));
      const clip = (nodeId: string, end: number, next: number) => {
        const box = nodes.get(nodeId);
        const shape = shapes.get(nodeId);
        const toward = points.at(next);
        // dagre は外枠の四角で止めるので、それより内側に縁がある形だけ引き直す
        if (shape && INSET.has(shape) && box && toward)
          points.splice(end, 1, borderPoint(box, shape, toward));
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
