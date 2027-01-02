import type { FlowEdge, FlowGraph, NodeShape } from '../domain/graph.ts';
import {
  boxOf,
  decisionsOf,
  directionAt,
  edgeSides,
  edgesOf,
  FLOWS,
  flowSide,
  shapesOf,
} from './decision-corners.ts';
import { centerOf, edgeInset } from './geometry.ts';
import type { Box, EdgeRoute, GraphLayout, GraphSizes, Point, Size } from './layout-engine.ts';
import {
  ARRIVE,
  crossesBox,
  hugs,
  LEAVE,
  type LineEnd,
  linesNear,
  overlaps,
  rightAngleRoute,
  type Side,
  type Surroundings,
  segmentsOf,
  step,
} from './right-angle-route.ts';
import type { LineSides } from './view-settings.ts';

type Which = 'source' | 'target';
type Routes = ReadonlyMap<string, EdgeRoute>;

const SIDES: readonly Side[] = ['top', 'right', 'bottom', 'left'];
/** まっすぐ結ぶために、角の近くを避けて端をずらせる形 */
const STRAIGHT_SIDED: readonly NodeShape[] = ['rectangle', 'rounded', 'cylinder', 'other'];
/** 箱の角から、線の端まで空ける長さ */
const CORNER_ROOM = 12;
/** となりの箱より先まで出てから曲がるときの、箱との間 */
const BEYOND = 14;
/** 並ぶ線と、曲がる高さをずらす長さ */
const ASIDE = 14;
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

/** 並んだ箱のほうが先まで出ていて、すぐ曲がると当たるときに、曲がらずに進む長さ。なければ `null` */
function runPast({ nodes }: GraphLayout, box: Box, side: Side): number | null {
  // 箱の縁から、`side` の向きに進んだ長さで比べる
  const spanOf = (o: Box): readonly [number, number] => {
    if (side === 'top') return [box.y - o.y - o.height, box.y - o.y];
    if (side === 'left') return [box.x - o.x - o.width, box.x - o.x];
    const [edge, start, size] =
      side === 'bottom' ? [box.y + box.height, o.y, o.height] : [box.x + box.width, o.x, o.width];
    return [start - edge, start - edge + size];
  };
  const far = [...nodes.values()].map(spanOf).filter(([near, end]) => near < 0 && end > 1);
  return far.length > 0 ? Math.max(...far.map(([, end]) => end)) + BEYOND : null;
}

/** 分岐でない側の、線の端の候補。`only` があれば、その側だけに付ける */
function endsOn(
  { graph, layout, shapes }: Scene,
  edge: FlowEdge,
  which: Which,
  toward: Point,
  routes: Routes,
  own: EdgeRoute | undefined,
  only: Side | null = null,
  hasAside = false,
): LineEnd[] {
  const id = which === 'source' ? edge.from : edge.to;
  const box = boxOf(layout, id);
  if (!box) return [];
  const shape = shapes.get(id) ?? 'rectangle';
  const flow = FLOWS[directionAt(graph, id)];
  const usual = which === 'source' ? flow.leave : flow.enter;
  const costOf = (side: Side) =>
    side === usual ? 10 : side === flow.before || side === flow.after ? 50 : 70;
  const others = edgesOf(graph, id).flatMap((e) => {
    const points = e.id === edge.id ? undefined : routes.get(e.id)?.points;
    if (!points) return [];
    return [...(e.from === id ? [points[0]] : []), ...(e.to === id ? [points.at(-1)] : [])];
  });
  const crowd = (at: Point) =>
    others.some((p) => p && Math.hypot(p.x - at.x, p.y - at.y) < CROWDED) ? 120 : 0;

  const ends: LineEnd[] = [];
  const run = only && runPast(layout, box, only);
  const add = (at: Point, side: Side, cost: number) => {
    const end = { at, side, cost: cost + crowd(at) };
    ends.push(end);
    if (run) ends.push({ ...end, run });
    // 同じ側に集まる線が、同じ高さで曲がって重ならないようにする
    if (hasAside) ends.push({ ...end, run: (which === 'source' ? LEAVE : ARRIVE) + ASIDE });
  };
  const now = own && endNow(own, which);
  if (now && (!only || isOnSide(box, only, now))) add(now.at, now.side, costOf(now.side) - 10);
  for (const side of only ? [only] : SIDES) {
    add(onSide(box, shape, side), side, costOf(side));
    if (!STRAIGHT_SIDED.includes(shape)) continue;
    const isUpright = side === 'top' || side === 'bottom';
    // 1 つの側に集まるので、何本かが並べるようにする
    if (only)
      for (const part of [0.25, 0.75]) {
        const along = isUpright ? box.x + box.width * part : box.y + box.height * part;
        add(onSide(box, shape, side, along), side, costOf(side) + 5);
      }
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
  { layout }: Scene,
  edge: FlowEdge,
  routes: Routes,
  shared: readonly Point[] = [],
): Surroundings {
  const ownFrames = [edge.from, edge.to].flatMap((id) => layout.frames.get(id) ?? []);
  const lines: EdgeRoute[] = [];
  for (const [id, route] of routes) if (id !== edge.id) lines.push(route);
  return {
    boxes: [
      ...layout.nodes.values(),
      ...ownFrames,
      ...[...(layout.notes ?? [])].map(([, { box }]) => box),
    ],
    avoid: [...layout.frames.values()].flatMap(({ title }) => title ?? []),
    lines,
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
  const lines = linesNear(points, around.lines, reach);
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
        lines.filter((near) => near.some((line) => crossesBox(topLeft, bottomRight, line))).length *
          100 +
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
  const scene = { graph, layout, shapes: shapesOf(graph) };
  const own = layout.edges.get(edge.id);
  const [from, to] = [boxOf(layout, edge.from), boxOf(layout, edge.to)];
  if (!from || !to) return null;
  const around = surroundings(scene, edge, layout.edges);
  const points = rightAngleRoute(
    edge,
    endsOn(scene, edge, 'source', centerOf(to), layout.edges, own),
    endsOn(scene, edge, 'target', centerOf(from), layout.edges, own),
    around,
  );
  if (!points) return null;
  return { points, labelCenter: labelSize ? labelOn(points, labelSize, [], around) : null };
}

export const boxAround = (at: Point, { width, height }: Size): Box => ({
  x: at.x - width / 2,
  y: at.y - height / 2,
  width,
  height,
});

/** `side` に、箱の角から離れて付いているか。 */
function isOnSide(box: Box, side: Side, now: { at: Point; side: Side } | null): boolean {
  if (now?.side !== side) return false;
  const [at, low, size] =
    side === 'top' || side === 'bottom'
      ? [now.at.x, box.x, box.width]
      : [now.at.y, box.y, box.height];
  return at > low + CROWDED && at < low + size - CROWDED;
}

/** 流れに揃えたとき、もう正しい側に付いている線か。 */
function isInFlow({ graph, layout }: Scene, edge: FlowEdge, route: EdgeRoute): boolean {
  return (['source', 'target'] as const).every((which) => {
    const id = which === 'source' ? edge.from : edge.to;
    const side = flowSide(graph, id, which);
    const box = layout.nodes.get(id);
    if (!side || !box) return true;
    return isOnSide(box, side, endNow(route, which)) && !hugs(route.points, box);
  });
}

// @trace SPEC-VIEW-038 SPEC-VIEW-039 SPEC-VIEW-041
/**
 * 線の付き方を揃えて引き直す。ノードと枠は動かさない。
 * ほかのノードを横切らずに引けない線は、もとのまま残す。
 */
export function drawAligned(
  graph: FlowGraph,
  layout: GraphLayout,
  { edgeLabels }: Pick<GraphSizes, 'edgeLabels'>,
  { toCorners, toFlow }: LineSides,
): GraphLayout {
  const scene: Scene = { graph, layout, shapes: shapesOf(graph) };
  const skipped = new Set<string>();
  for (;;) {
    const decisions = toCorners ? decisionsOf(graph, layout, skipped) : [];
    const sides = edgeSides(graph, decisions);
    const mains = new Set(decisions.map((d) => d.main.id));
    // まっすぐ進む線、分岐の線の順に先に引き、ほかの線によけさせる
    const orderOf = ({ id }: FlowEdge) => (mains.has(id) ? 0 : sides.has(id) ? 1 : 2);
    const targets = graph.edges
      .filter((e) => {
        const route = layout.edges.get(e.id);
        return route && (sides.has(e.id) || (toFlow && !isInFlow(scene, e, route)));
      })
      .sort((a, b) => orderOf(a) - orderOf(b));
    if (targets.length === 0) return layout;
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
      const old = layout.edges.get(edge.id);
      const starts = source ? fixed(from, source) : null;
      const ends = target ? fixed(to, target) : null;
      const shared = [...(starts ?? []), ...(ends ?? [])].map(({ at }) => at);
      const around = {
        ...surroundings(scene, edge, routes, shared),
        ...(toFlow ? { own: [from, to] } : {}),
      };
      // 角に付く線は、曲がらずに少し進んだ所から、まっすぐ結べるようにする
      const [toward, back] = [
        ends?.[0] ? step(ends[0].at, ends[0].side, ARRIVE) : centerOf(to),
        starts?.[0] ? step(starts[0].at, starts[0].side, LEAVE) : centerOf(from),
      ];
      const draw = (leave: Side | null, enter: Side | null, hasAside = false) =>
        rightAngleRoute(
          edge,
          starts ?? endsOn(scene, edge, 'source', toward, routes, old, leave, hasAside),
          ends ?? endsOn(scene, edge, 'target', back, routes, old, enter, hasAside),
          around,
        );
      const leave = toFlow ? flowSide(graph, edge.from, 'source') : null;
      const enter = toFlow ? flowSide(graph, edge.to, 'target') : null;
      // 流れに揃えて引けない線は、ノードを横切るよりは、横に付ける
      const usual = draw(leave, enter);
      const isStacked = toFlow && !!usual && overlaps(usual, around.lines, shared);
      const points =
        (isStacked ? draw(leave, enter, true) : usual) ??
        (leave || enter ? draw(null, null) : null);
      if (!points && old && !sides.has(edge.id)) {
        routes.set(edge.id, old);
        continue;
      }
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
