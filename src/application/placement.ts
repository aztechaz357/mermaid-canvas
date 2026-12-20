import type { FlowEdge, FlowGraph, Point } from '../domain/graph.ts';
import { borderPoint, centerOf } from './geometry.ts';
import type { Box, EdgeRoute, GraphLayout } from './layout-engine.ts';

/** 同じ組を結ぶ矢印どうしの間隔。 */
const PARALLEL_GAP = 40;

const shift = (p: Point, by: Point): Point => ({ x: p.x + by.x, y: p.y + by.y });
const middle = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const pairOf = (e: FlowEdge) => JSON.stringify([e.from, e.to].sort());

/** 利用者が決めた位置。 */
export function positionsOf(graph: FlowGraph): Map<string, Point> {
  return new Map(graph.nodes.flatMap((n) => (n.position.value ? [[n.id, n.position.value]] : [])));
}

// @trace SPEC-MOVE-002 SPEC-MOVE-003
/** 自動配置のうち、位置を決めたノードだけを動かし、つながる矢印を引き直す。 */
export function placeNodes(
  graph: FlowGraph,
  auto: GraphLayout,
  positions: ReadonlyMap<string, Point>,
): GraphLayout {
  if (positions.size === 0) return auto;

  const nodes = new Map<string, Box>();
  const moved = new Map<string, Point>();
  for (const [id, box] of auto.nodes) {
    const to = positions.get(id) ?? box;
    nodes.set(id, { ...box, x: to.x, y: to.y });
    moved.set(id, { x: to.x - box.x, y: to.y - box.y });
  }
  const shapes = new Map(graph.nodes.map((n) => [n.id, n.shape]));
  const pairs = Map.groupBy(graph.edges, pairOf);

  const connect = (edge: FlowEdge, hasLabel: boolean): EdgeRoute | null => {
    const from = nodes.get(edge.from);
    const to = nodes.get(edge.to);
    if (!from || !to) return null;
    const start = centerOf(from);
    const end = centerOf(to);
    const siblings = pairs.get(pairOf(edge)) ?? [edge];
    // 逆向きの矢印も同じ側から数えられるように、ID の順で向きをそろえる
    const sign = edge.from < edge.to ? 1 : -1;
    const offset = (siblings.indexOf(edge) - (siblings.length - 1) / 2) * PARALLEL_GAP * sign;
    const length = Math.hypot(end.x - start.x, end.y - start.y) || 1;
    const bend = shift(middle(start, end), {
      x: (-(end.y - start.y) / length) * offset,
      y: ((end.x - start.x) / length) * offset,
    });
    const first = borderPoint(from, shapes.get(edge.from) ?? 'rectangle', bend);
    const last = borderPoint(to, shapes.get(edge.to) ?? 'rectangle', bend);
    if (offset === 0) {
      return { points: [first, last], labelCenter: hasLabel ? middle(first, last) : null };
    }
    const ends = middle(first, last);
    // 曲線は制御点までは届かないので、実際に線が通る点に文字を置く
    const onCurve = { x: bend.x * 0.75 + ends.x * 0.25, y: bend.y * 0.75 + ends.y * 0.25 };
    return { points: [first, bend, last], labelCenter: hasLabel ? onCurve : null };
  };

  const edges = new Map<string, EdgeRoute>();
  for (const edge of graph.edges) {
    const route = auto.edges.get(edge.id);
    const from = moved.get(edge.from);
    const to = moved.get(edge.to);
    if (!route || !from || !to) continue;
    if (from.x === to.x && from.y === to.y) {
      edges.set(edge.id, {
        points: route.points.map((p) => shift(p, from)),
        labelCenter: route.labelCenter && shift(route.labelCenter, from),
      });
    } else {
      edges.set(edge.id, connect(edge, route.labelCenter !== null) ?? route);
    }
  }
  return { nodes, edges };
}
