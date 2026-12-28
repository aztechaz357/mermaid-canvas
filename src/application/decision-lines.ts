import type { FlowEdge, FlowGraph, NodeShape } from '../domain/graph.ts';
import { boxOf, decisionsOf, directionAt, edgeSides, FLOWS } from './decision-corners.ts';
import { centerOf, edgeInset } from './geometry.ts';
import type { Box, EdgeRoute, GraphLayout, GraphSizes, Point, Size } from './layout-engine.ts';
import {
  areaOf,
  crossesBox,
  type LineEnd,
  rightAngleRoute,
  type Side,
  type Surroundings,
  segmentsOf,
} from './right-angle-route.ts';

type Which = 'source' | 'target';
type Routes = ReadonlyMap<string, EdgeRoute>;

const SIDES: readonly Side[] = ['top', 'right', 'bottom', 'left'];
/** まっすぐ結ぶために、角の近くを避けて端をずらせる形 */
const STRAIGHT_SIDED: readonly NodeShape[] = ['rectangle', 'rounded', 'cylinder', 'other'];
/** 箱の角から、線の端まで空ける長さ */
const CORNER_ROOM = 12;
/** 同じ辺に付く線どうしが近すぎるとみなす間 */
const CROWDED = 8;

/** 形の縁の上の点。`along` は、辺に沿った位置で、なければ辺の真ん中 */
function onSide(box: Box, shape: NodeShape, side: Side, along?: number): Point {
  const center = centerOf(box);
  if (side === 'top' || side === 'bottom') {
    const x = along ?? center.x;
    const inset = edgeInset(box, shape, 'vertical', { x, y: 0 });
    return { x, y: side === 'top' ? box.y + inset : box.y + box.height - inset };
  }
  const y = along ?? center.y;
  const inset = edgeInset(box, shape, 'horizontal', { x: 0, y });
  return { x: side === 'left' ? box.x + inset : box.x + box.width - inset, y };
}

/** 今の線が、箱のどこにどの向きで付いているか。斜めの線なら `null` */
function endNow({ points, smooth }: EdgeRoute, which: Which): { at: Point; side: Side } | null {
  const [at, next] = which === 'source' ? points : [points.at(-1), points.at(-2)];
  if (!at || !next || smooth) return null;
  const [dx, dy] = [next.x - at.x, next.y - at.y];
  if (Math.abs(dx) < 0.01 && dy !== 0) return { at, side: dy > 0 ? 'bottom' : 'top' };
  if (Math.abs(dy) < 0.01 && dx !== 0) return { at, side: dx > 0 ? 'right' : 'left' };
  return null;
}

type Scene = {
  readonly graph: FlowGraph;
  readonly layout: GraphLayout;
  readonly shapes: ReadonlyMap<string, NodeShape>;
};

/** 分岐でない側の、線の端の候補。 */
function endsOn(
  { graph, layout, shapes }: Scene,
  edge: FlowEdge,
  which: Which,
  toward: Point,
  routes: Routes,
): LineEnd[] {
  const id = which === 'source' ? edge.from : edge.to;
  const box = boxOf(layout, id);
  if (!box) return [];
  const shape = shapes.get(id) ?? 'rectangle';
  const flow = FLOWS[directionAt(graph, id)];
  const usual = which === 'source' ? flow.leave : flow.enter;
  const costOf = (side: Side) =>
    side === usual ? 10 : side === flow.before || side === flow.after ? 50 : 70;
  const others = graph.edges.flatMap((e) => {
    const points = e.id === edge.id ? undefined : routes.get(e.id)?.points;
    if (!points) return [];
    return [...(e.from === id ? [points[0]] : []), ...(e.to === id ? [points.at(-1)] : [])];
  });
  const crowd = (at: Point) =>
    others.some((p) => p && Math.hypot(p.x - at.x, p.y - at.y) < CROWDED) ? 120 : 0;

  const ends: LineEnd[] = [];
  const add = (at: Point, side: Side, cost: number) =>
    ends.push({ at, side, cost: cost + crowd(at) });
  const route = routes.get(edge.id);
  const now = route && endNow(route, which);
  if (now) add(now.at, now.side, costOf(now.side) - 10);
  for (const side of SIDES) {
    add(onSide(box, shape, side), side, costOf(side));
    if (!STRAIGHT_SIDED.includes(shape)) continue;
    const isUpright = side === 'top' || side === 'bottom';
    const [at, low, size] = isUpright
      ? [toward.x, box.x, box.width]
      : [toward.y, box.y, box.height];
    if (at >= low + CORNER_ROOM && at <= low + size - CORNER_ROOM)
      add(onSide(box, shape, side, at), side, costOf(side));
  }
  return ends;
}

/** 線をよけるもの。メモは、ノードと同じく横切らない */
function surroundings(
  { graph, layout }: Scene,
  edge: FlowEdge,
  routes: Routes,
  shared: readonly Point[] = [],
): Surroundings {
  const ownFrames = [edge.from, edge.to].flatMap((id) => layout.frames.get(id) ?? []);
  return {
    boxes: [
      ...layout.nodes.values(),
      ...ownFrames,
      ...[...(layout.notes ?? [])].map(([, { box }]) => box),
    ],
    avoid: [...layout.frames.values()].flatMap(({ title }) => title ?? []),
    lines: graph.edges.flatMap((e) => (e.id === edge.id ? [] : (routes.get(e.id) ?? []))),
    shared,
  };
}

/** 文字を、線の上の、ほかのものに重ならない所に置く。 */
function labelOn(
  points: readonly Point[],
  size: Size,
  taken: readonly Box[],
  around: Surroundings,
) {
  let best: { at: Point; cost: number } | null = null;
  const segments = segmentsOf(points);
  // 文字の大きさより遠いものには、重ならない
  const reach = Math.max(size.width, size.height);
  const isNear = (box: Box) => segments.some(([a, b]) => crossesBox(a, b, box, reach));
  const boxes = around.boxes.filter(isNear);
  const labels = taken.filter(isNear);
  const lines = around.lines
    .map((l) => segmentsOf(l.points).filter((s) => isNear(areaOf(s))))
    .filter((near) => near.length > 0);
  for (const [a, b] of segments)
    for (const t of [0.5, 0.35, 0.65, 0.2, 0.8]) {
      const at = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      const box = { x: at.x - size.width / 2, y: at.y - size.height / 2, ...size };
      const [topLeft, bottomRight] = [box, { x: box.x + box.width, y: box.y + box.height }];
      const hits = (other: Box) => crossesBox(topLeft, bottomRight, other, 0);
      const length = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
      const room = length - (a.y === b.y ? size.width : size.height);
      const cost =
        boxes.filter(hits).length * 1000 +
        labels.filter(hits).length * 500 +
        around.avoid.filter(hits).length * 200 +
        lines.filter((near) => near.some(([c, d]) => crossesBox(c, d, box))).length * 100 +
        // 線の見える所が残るほうがよい
        Math.max(0, 40 - room) +
        Math.abs(t - 0.5) * 20;
      if (!best || cost < best.cost) best = { at, cost };
    }
  return best?.at ?? null;
}

/** 端の決まっていない線を、縦と横だけで引き直す。引けなければ `null` */
export function redraw(
  graph: FlowGraph,
  layout: GraphLayout,
  edge: FlowEdge,
  labelSize: Size | undefined,
): EdgeRoute | null {
  const scene = { graph, layout, shapes: new Map(graph.nodes.map((n) => [n.id, n.shape])) };
  const [from, to] = [boxOf(layout, edge.from), boxOf(layout, edge.to)];
  if (!from || !to) return null;
  const around = surroundings(scene, edge, layout.edges);
  const points = rightAngleRoute(
    endsOn(scene, edge, 'source', centerOf(to), layout.edges),
    endsOn(scene, edge, 'target', centerOf(from), layout.edges),
    around,
  );
  if (!points) return null;
  return { points, labelCenter: labelSize ? labelOn(points, labelSize, [], around) : null };
}

const boxAround = (at: Point, { width, height }: Size): Box => ({
  x: at.x - width / 2,
  y: at.y - height / 2,
  width,
  height,
});

// @trace SPEC-VIEW-038 SPEC-VIEW-039
/**
 * 分岐のひし形につながる線を、角から角へ引き直す。ノードと枠は動かさない。
 * ほかのノードを横切らずに引けない分岐は、もとの線のまま残す。
 */
export function drawToCorners(
  graph: FlowGraph,
  layout: GraphLayout,
  { edgeLabels }: Pick<GraphSizes, 'edgeLabels'>,
): GraphLayout {
  const shapes = new Map(graph.nodes.map((n) => [n.id, n.shape]));
  const scene: Scene = { graph, layout, shapes };
  const skipped = new Set<string>();
  for (;;) {
    const decisions = decisionsOf(graph, layout, skipped);
    if (decisions.length === 0) return layout;
    const sides = edgeSides(graph, decisions);
    const mains = new Set(decisions.map((d) => d.main.id));
    // まっすぐ進む線を先に引き、ほかの線によけさせる
    const targets = graph.edges
      .filter((e) => sides.has(e.id) && layout.edges.has(e.id))
      .sort((a, b) => Number(mains.has(b.id)) - Number(mains.has(a.id)));
    const routes = new Map(layout.edges);
    for (const e of targets) routes.delete(e.id);
    let failed = false;
    for (const edge of targets) {
      const { source, target } = sides.get(edge.id) ?? {};
      const [from, to] = [boxOf(layout, edge.from), boxOf(layout, edge.to)];
      if (!from || !to) continue;
      const fixed = (box: Box, side: Side): LineEnd[] => [
        { at: onSide(box, 'diamond', side), side, cost: 0 },
      ];
      // 引き直す前の端も候補にするが、ほかの線とは比べない
      const known = new Map(routes);
      const old = layout.edges.get(edge.id);
      if (old) known.set(edge.id, old);
      const starts = source ? fixed(from, source) : null;
      const ends = target ? fixed(to, target) : null;
      const points = rightAngleRoute(
        starts ?? endsOn(scene, edge, 'source', ends?.[0]?.at ?? centerOf(to), known),
        ends ?? endsOn(scene, edge, 'target', starts?.[0]?.at ?? centerOf(from), known),
        surroundings(
          scene,
          edge,
          routes,
          [...(starts ?? []), ...(ends ?? [])].map(({ at }) => at),
        ),
      );
      if (!points) {
        for (const { id } of decisions) if (id === edge.from || id === edge.to) skipped.add(id);
        failed = true;
        continue;
      }
      routes.set(edge.id, { points, labelCenter: null });
    }
    if (failed) continue;

    const redrawn = new Set(targets.map((e) => e.id));
    const taken = graph.edges.flatMap((e) => {
      const [at, size] = [layout.edges.get(e.id)?.labelCenter, edgeLabels.get(e.id)];
      return at && size && !redrawn.has(e.id) ? [boxAround(at, size)] : [];
    });
    for (const edge of targets) {
      const [route, size] = [routes.get(edge.id), edgeLabels.get(edge.id)];
      if (!route || !size) continue;
      const at = labelOn(route.points, size, taken, surroundings(scene, edge, routes));
      if (!at) continue;
      taken.push(boxAround(at, size));
      routes.set(edge.id, { ...route, labelCenter: at });
    }
    return { ...layout, edges: routes };
  }
}
