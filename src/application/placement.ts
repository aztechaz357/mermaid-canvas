import { isWithin } from '../domain/frame-connect.ts';
import type { FlowEdge, FlowGraph, Point } from '../domain/graph.ts';
import { borderPoint, centerOf } from './geometry.ts';
import type { Box, EdgeRoute, FrameBox, GraphLayout } from './layout-engine.ts';

/** 同じ組を結ぶ矢印どうしの間隔。 */
const PARALLEL_GAP = 40;

const shift = (p: Point, by: Point): Point => ({ x: p.x + by.x, y: p.y + by.y });
const middle = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const pairOf = (e: FlowEdge) => JSON.stringify([e.from, e.to].sort());

/** 利用者が決めた位置。 */
export function positionsOf(graph: FlowGraph): Map<string, Point> {
  return new Map(graph.nodes.flatMap((n) => (n.position.value ? [[n.id, n.position.value]] : [])));
}

/** すべてを囲む、いちばん小さい四角。 */
function around(boxes: readonly Box[]): Box | null {
  if (boxes.length === 0) return null;
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  const width = Math.max(...boxes.map((b) => b.x + b.width)) - x;
  return { x, y, width, height: Math.max(...boxes.map((b) => b.y + b.height)) - y };
}

const isSameBox = (a: Box, b: Box) =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

// @trace SPEC-VIEW-017
/** 動かした後の中身を、自動配置と同じ余白で囲む。 */
function wrap(auto: FrameBox, inside: Box, now: Box): FrameBox {
  if (isSameBox(inside, now)) return auto;
  const left = inside.x - auto.x;
  const top = inside.y - auto.y;
  const fitted = now.width + auto.width - inside.width;
  const width = Math.max(fitted, auto.title?.width ?? 0);
  const x = now.x - left - (width - fitted) / 2;
  const y = now.y - top;
  const height = now.height + auto.height - inside.height;
  if (!auto.title) return { x, y, width, height, title: null };
  const { title } = auto;
  // 題は、枠の中央からのずれを保つ。はみ出すほど狭くなったら、中に収める
  const offset = title.x - auto.x - (auto.width - title.width) / 2;
  const room = (width - title.width) / 2;
  const titleX = x + room + Math.max(-room, Math.min(room, offset));
  return { x, y, width, height, title: { ...title, x: titleX, y: y + title.y - auto.y } };
}

/** 内側の枠から順に、中身に合わせて囲み直す。 */
export function placeFrames(
  { frames }: FlowGraph,
  auto: GraphLayout,
  nodes: ReadonlyMap<string, Box>,
): Map<string, FrameBox> {
  const placed = new Map(auto.frames);
  for (const frame of frames.toReversed()) {
    const box = auto.frames.get(frame.id);
    const nested = frames.filter((f) => f.parent === frame.id).map((f) => f.id);
    const contents = (of: Pick<GraphLayout, 'nodes' | 'frames'>) =>
      around(
        [
          ...frame.nodeIds.map((id) => of.nodes.get(id)),
          ...nested.map((id) => of.frames.get(id)),
        ].filter((b) => b !== undefined),
      );
    const inside = contents(auto);
    const now = contents({ nodes, frames: placed });
    if (box && inside && now) placed.set(frame.id, wrap(box, inside, now));
  }
  return placed;
}

/** 位置の決まった箱どうしを結ぶ。並行する線は曲げて分ける。 */
export function routeBetween(
  graph: FlowGraph,
  { nodes, frames }: Pick<GraphLayout, 'nodes' | 'frames'>,
) {
  const shapes = new Map(graph.nodes.map((n) => [n.id, n.shape]));
  const pairs = Map.groupBy(graph.edges, pairOf);

  const connect = (edge: FlowEdge, hasLabel: boolean): EdgeRoute | null => {
    const from = nodes.get(edge.from) ?? frames.get(edge.from);
    const to = nodes.get(edge.to) ?? frames.get(edge.to);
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
    return { points: [first, bend, last], labelCenter: hasLabel ? onCurve : null, smooth: true };
  };
  return connect;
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
    // 動かないものは、同じ物のまま渡す。線を引き直す側が、変わっていないとすぐ分かる
    const isStill = to.x === box.x && to.y === box.y;
    nodes.set(id, isStill ? box : { ...box, x: to.x, y: to.y });
    moved.set(id, { x: to.x - box.x, y: to.y - box.y });
  }
  const frames = placeFrames(graph, auto, nodes);
  for (const [id, box] of frames) {
    const from = auto.frames.get(id);
    // 大きさの変わった枠には、線の形を保ったままつなげない
    if (!from || from.width !== box.width || from.height !== box.height) continue;
    moved.set(id, { x: box.x - from.x, y: box.y - from.y });
  }
  const connect = routeBetween(graph, { nodes, frames });

  const edges = new Map<string, EdgeRoute>();
  for (const edge of graph.edges) {
    const route = auto.edges.get(edge.id);
    const from = moved.get(edge.from);
    const to = moved.get(edge.to);
    if (!route) continue;
    if (from && to && from.x === 0 && from.y === 0 && to.x === 0 && to.y === 0) {
      edges.set(edge.id, route);
    } else if (from && to && from.x === to.x && from.y === to.y) {
      edges.set(edge.id, {
        ...route,
        points: route.points.map((p) => shift(p, from)),
        labelCenter: route.labelCenter && shift(route.labelCenter, from),
      });
    } else {
      edges.set(edge.id, connect(edge, route.labelCenter !== null) ?? route);
    }
  }
  return { nodes, edges, frames };
}

// @trace SPEC-GROUP-012
/**
 * つかんだノードだけを `to` に出した配置。離す所の枠が分かるように、枠の形は変えない。
 * `positions` は、利用者が決めた位置。
 */
export function liftNode(
  graph: FlowGraph,
  auto: GraphLayout,
  positions: ReadonlyMap<string, Point>,
  { id, to }: { readonly id: string; readonly to: Point },
): GraphLayout {
  const still = placeNodes(graph, auto, positions);
  if (still.frames.size === 0) return placeNodes(graph, auto, new Map(positions).set(id, to));
  const { nodes, edges } = placeNodes(graph, auto, new Map(positions).set(id, to));
  const connect = routeBetween(graph, { nodes, frames: still.frames });
  const routes = new Map(edges);
  // 枠につながる矢印は、伸びた枠ではなく、止まっている枠につなぐ
  for (const edge of graph.edges) {
    const route = still.edges.get(edge.id);
    if (!route || !(still.frames.has(edge.from) || still.frames.has(edge.to))) continue;
    const isHeld = edge.from === id || edge.to === id;
    routes.set(edge.id, (isHeld && connect(edge, route.labelCenter !== null)) || route);
  }
  return { nodes, edges: routes, frames: still.frames };
}

// @trace SPEC-GROUP-011
/** つかんだ枠を、中身ごと `by` だけずらした配置。外とつながる矢印と、ほかの枠はそのまま残す */
export function liftFrame(
  graph: FlowGraph,
  layout: GraphLayout,
  frameId: string,
  by: Point,
): GraphLayout {
  const isHeld = (id: string) => id === frameId || isWithin(graph, id, frameId);
  const moveBox = <T extends Box>(box: T): T => ({ ...box, ...shift(box, by) });
  const moveRoute = (route: EdgeRoute): EdgeRoute => ({
    ...route,
    points: route.points.map((p) => shift(p, by)),
    labelCenter: route.labelCenter && shift(route.labelCenter, by),
  });
  const heldEdges = new Set(
    graph.edges.filter((e) => isHeld(e.from) && isHeld(e.to)).map((e) => e.id),
  );
  const heldNotes = new Set(
    (graph.notes ?? []).filter((n) => n.targets.some(isHeld)).map((n) => n.id),
  );
  const nodes = [...layout.nodes].map(
    ([id, box]) => [id, isHeld(id) ? moveBox(box) : box] as const,
  );
  const frames = [...layout.frames].map(
    ([id, box]) =>
      [id, isHeld(id) ? { ...moveBox(box), title: box.title && moveBox(box.title) } : box] as const,
  );
  const edges = [...layout.edges].map(
    ([id, route]) => [id, heldEdges.has(id) ? moveRoute(route) : route] as const,
  );
  const notes = [...(layout.notes ?? [])].map(([id, note]) => {
    if (!heldNotes.has(id)) return [id, note] as const;
    return [
      id,
      { ...note, box: moveBox(note.box), line: note.line && moveRoute(note.line) },
    ] as const;
  });
  return {
    ...layout,
    nodes: new Map(nodes),
    frames: new Map(frames),
    edges: new Map(edges),
    notes: new Map(notes),
  };
}
