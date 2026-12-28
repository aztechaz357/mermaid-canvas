import type { FlowGraph, Point } from '../domain/graph.ts';
import {
  type Decision,
  decisionsOf,
  directionAt,
  edgeSides,
  FLOWS,
  hasDecisions,
} from './decision-corners.ts';
import { drawToCorners, redraw } from './decision-lines.ts';
import { centerOf } from './geometry.ts';
import type { Box, EdgeRoute, GraphLayout, GraphSizes, LayoutEngine } from './layout-engine.ts';
import { placeFrames, routeBetween } from './placement.ts';
import { crossesBox, segmentsOf } from './right-angle-route.ts';

/** となりのノードとの間。線を 1 本通せる広さ */
const GAP = 40;
/** 流れの向きで、これより近いノードは、となりとみなす */
const LEVEL_GAP = 10;
const FRAME_GAP = 10;

const shift = <T extends Point>(p: T, by: Point): T => ({ ...p, x: p.x + by.x, y: p.y + by.y });
const NO_MOVE: Point = { x: 0, y: 0 };

/** ノードとメモを、流れを横切る向きに動かした長さ。 */
type Moves = ReadonlyMap<string, Point>;

function shiftRoute(route: EdgeRoute, by: Point): EdgeRoute {
  return {
    ...route,
    points: route.points.map((p) => shift(p, by)),
    labelCenter: route.labelCenter && shift(route.labelCenter, by),
  };
}

/** 一緒に動かすものの集まり。 */
function blocksOf(graph: FlowGraph) {
  const blocks = new Map<string, Set<string>>();
  const blockOf = (id: string) => blocks.get(id) ?? new Set([id]);
  const join = (a: string, b: string) => {
    const all = new Set([...blockOf(a), ...blockOf(b)]);
    for (const id of all) blocks.set(id, all);
  };
  for (const { id, targets } of graph.notes ?? []) for (const target of targets) join(id, target);
  return { blockOf, join };
}

// @trace SPEC-VIEW-039
/**
 * まっすぐ進む出口の行き先が、分岐の真下（横向きなら真横）に来るように、ノードをずらす。
 * ノードや枠が重なるなど、うまくずらせない分岐は、そのままにする。
 */
export function straighten(
  graph: FlowGraph,
  auto: GraphLayout,
  sizes: GraphSizes,
  decisions: readonly Decision[],
): GraphLayout {
  const boxes = new Map<string, Box>([
    ...auto.nodes,
    ...[...(auto.notes ?? [])].map(([id, { box }]) => [id, box] as const),
  ]);
  const { blockOf, join } = blocksOf(graph);
  let moves: Moves = new Map();
  const at = (id: string, now: Moves): Box => {
    const box = boxes.get(id) ?? { ...NO_MOVE, width: 0, height: 0 };
    return shift(box, now.get(id) ?? NO_MOVE);
  };
  const links = graph.edges.filter((e) => e.from !== e.to && boxes.has(e.from) && boxes.has(e.to));

  /** 流れの向きで並ぶ 2 つの、流れを横切る向きの間。並んでいなければ `null` */
  const gapBetween = (a: Box, b: Box, isUpright: boolean) => {
    const [level, size, start, width] = isUpright
      ? (['y', 'height', 'x', 'width'] as const)
      : (['x', 'width', 'y', 'height'] as const);
    if (a[level] >= b[level] + b[size] + LEVEL_GAP || b[level] >= a[level] + a[size] + LEVEL_GAP)
      return null;
    return Math.max(b[start] - (a[start] + a[width]), a[start] - (b[start] + b[width]));
  };
  const framesAt = (now: Moves) =>
    placeFrames(graph, auto, new Map([...auto.nodes.keys()].map((id) => [id, at(id, now)])));

  /** 動かした後も、ノード・枠・関係のない線と重ならないか。 */
  const isClear = (now: Moves, isUpright: boolean): boolean => {
    const isMoved = (id: string) => {
      const [a, b] = [now.get(id) ?? NO_MOVE, moves.get(id) ?? NO_MOVE];
      return a.x !== b.x || a.y !== b.y;
    };
    const changed = new Set([...boxes.keys()].filter(isMoved));
    const places = [...boxes.keys()].map((id) => ({ id, was: at(id, moves), box: at(id, now) }));
    /** 両端とも動かない線。動く線は、後で引き直す */
    const still = graph.edges
      .filter((e) => !changed.has(e.from) && !changed.has(e.to))
      .flatMap((e) => {
        const by = now.get(e.from) ?? NO_MOVE;
        return segmentsOf(auto.edges.get(e.id)?.points.map((p) => shift(p, by)) ?? []);
      });
    for (const { id, was, box } of places) {
      if (!changed.has(id)) continue;
      for (const other of places) {
        if (other.id === id) continue;
        const gap = gapBetween(box, other.box, isUpright);
        if (gap === null || gap >= GAP) continue;
        const before = gapBetween(was, other.was, isUpright);
        if (gap < Math.min(GAP, before ?? GAP) - 0.01) return false;
      }
      if (still.some(([a, b]) => crossesBox(a, b, box, 8))) return false;
    }
    if (graph.frames.length === 0) return true;
    const frames = framesAt(now);
    const overlaps = (a: Box, b: Box) =>
      crossesBox(a, { x: a.x + a.width, y: a.y + a.height }, b, FRAME_GAP);
    const holds = (frameId: string, id: string): boolean => {
      const frame = graph.frames.find((f) => f.id === frameId);
      return (
        !!frame?.nodeIds.includes(id) ||
        graph.frames.some((f) => f.parent === frameId && (f.id === id || holds(f.id, id)))
      );
    };
    for (const [frameId, frame] of frames) {
      for (const id of auto.nodes.keys())
        if (!holds(frameId, id) && overlaps(at(id, now), frame)) return false;
      for (const [id, other] of frames)
        if (id !== frameId && !holds(frameId, id) && !holds(id, frameId) && overlaps(other, frame))
          return false;
    }
    return true;
  };

  for (const { id, main } of [...decisions].sort((a, b) => {
    const { along } = FLOWS[graph.direction];
    return along(centerOf(at(b.id, moves))) - along(centerOf(at(a.id, moves)));
  })) {
    const target = main.to;
    if (!boxes.has(target) || !auto.nodes.has(target)) continue;
    const flow = FLOWS[directionAt(graph, id)];
    const isUpright = flow.before === 'left';
    const acrossOf = (n: string, now: Moves) => flow.across(centerOf(at(n, now)));
    const alongOf = (n: string) => flow.along(centerOf(at(n, moves)));
    if (alongOf(target) <= alongOf(id)) continue;
    const delta = acrossOf(target, moves) - acrossOf(id, moves);
    if (Math.abs(delta) < 0.5) {
      join(id, target);
      continue;
    }
    if (blockOf(id).has(target)) continue;

    const forward = links.filter((e) => alongOf(e.to) > alongOf(e.from));
    const by = (length: number): Point => (isUpright ? { x: length, y: 0 } : { x: 0, y: length });
    const closed = (ids: Iterable<string>) => new Set([...ids].flatMap((n) => [...blockOf(n)]));
    const moved = (ids: ReadonlySet<string>, length: number, from: Moves = moves): Moves => {
      const next = new Map(from);
      for (const n of ids) next.set(n, shift(from.get(n) ?? NO_MOVE, by(length)));
      return next;
    };

    /** 分岐より前にあるもの、すべて */
    const ancestors = new Set([id]);
    for (const n of ancestors) for (const e of forward) if (e.to === n) ancestors.add(e.from);
    /** 分岐の前に、枝分かれせずに続くもの */
    const chain = new Set([id]);
    for (const n of chain) {
      const [before, ...rest] = forward.filter((e) => e.to === n);
      if (!before || rest.length > 0) continue;
      if (forward.filter((e) => e.from === before.from).length === 1) chain.add(before.from);
    }
    /** 行き先と、そこを通らないと着けないもの */
    const below = new Set([target]);
    for (const n of below)
      for (const e of forward)
        if (e.from === n && forward.every((f) => f.to !== e.to || below.has(f.from)))
          below.add(e.to);

    /** 片方を右（下）へ動かし、当たるものを順に押す */
    const pushed = (): Moves | null => {
      const [first, partner] = delta < 0 ? [target, id] : [id, target];
      let next = moved(closed([first]), Math.abs(delta));
      const queue = [...closed([first])];
      for (let step = 0; step < boxes.size * 4; step++) {
        const n = queue.shift();
        if (n === undefined) return next;
        const box = at(n, next);
        for (const other of boxes.keys()) {
          if (other === n || blockOf(n).has(other)) continue;
          if (acrossOf(other, moves) < acrossOf(n, moves)) continue;
          const gap = gapBetween(box, at(other, next), isUpright);
          const before = gapBetween(at(n, moves), at(other, moves), isUpright);
          if (gap === null || before === null) continue;
          const size = isUpright ? box.width : box.height;
          const start = isUpright ? box.x : box.y;
          const otherBox = at(other, next);
          const room = (isUpright ? otherBox.x : otherBox.y) - start - size;
          const need = Math.min(GAP, before) - room;
          if (need <= 0.01) continue;
          const block = closed([other]);
          if (block.has(partner)) return null;
          next = moved(block, need, next);
          queue.push(...block);
        }
      }
      return null;
    };

    const options = [
      moved(closed(ancestors), delta),
      moved(closed(chain), delta),
      moved(closed([id]), delta),
      moved(closed(below), -delta),
      moved(closed([target]), -delta),
    ];
    /** 線の曲がり具合。まっすぐ進む線は重く見る */
    const mains = new Set(decisions.map((d) => d.main.id));
    const bend = (now: Moves) =>
      forward.reduce(
        (sum, e) =>
          sum + Math.abs(acrossOf(e.to, now) - acrossOf(e.from, now)) * (mains.has(e.id) ? 3 : 1),
        0,
      );
    const isStraight = (now: Moves) =>
      Math.abs(acrossOf(target, now) - acrossOf(id, now)) < 0.5 && isClear(now, isUpright);
    const simple = options
      .map((now) => ({ now, cost: bend(now) }))
      .sort((a, b) => a.cost - b.cost)
      .find(({ now }) => isStraight(now))?.now;
    const last = simple ?? pushed();
    const best = last && (simple || isStraight(last)) ? last : null;
    if (!best) continue;
    moves = best;
    join(id, target);
  }
  if (moves.size === 0) return auto;

  const final = moves;
  const nodes = new Map([...auto.nodes.keys()].map((id) => [id, at(id, final)]));
  const frames = framesAt(final);
  const notes = new Map(
    [...(auto.notes ?? [])].map(([id, note]) => {
      const by = final.get(id) ?? NO_MOVE;
      return [id, { ...note, box: at(id, final), line: note.line && shiftRoute(note.line, by) }];
    }),
  );
  const placed = { ...auto, nodes, frames, ...(auto.notes ? { notes } : {}) };
  /** 端の動いた長さ。大きさの変わった枠は、線の形を保てないので `null` */
  const moveOf = (id: string): Point | null => {
    if (nodes.has(id)) return final.get(id) ?? NO_MOVE;
    const [was, now] = [auto.frames.get(id), frames.get(id)];
    if (!was || !now || was.width !== now.width || was.height !== now.height) return null;
    return { x: now.x - was.x, y: now.y - was.y };
  };
  const edges = new Map<string, EdgeRoute>();
  const torn = graph.edges.filter((e) => {
    const route = auto.edges.get(e.id);
    if (!route) return false;
    const [from, to] = [moveOf(e.from), moveOf(e.to)];
    if (!from || !to || from.x !== to.x || from.y !== to.y) return true;
    edges.set(e.id, shiftRoute(route, from));
    return false;
  });
  const connect = routeBetween(graph, { nodes, frames });
  for (const e of torn) {
    const size = sizes.edgeLabels.get(e.id);
    const route =
      redraw(graph, { ...placed, edges }, e, size) ?? connect(e, !!size) ?? auto.edges.get(e.id);
    if (route) edges.set(e.id, route);
  }
  return { ...placed, edges };
}

// @trace SPEC-VIEW-038 SPEC-VIEW-039
/** 分岐のひし形の角に線を揃えるときの、自動配置。線は、位置が決まった後に `finishLines` で引く。 */
export function layoutToCorners(
  engine: LayoutEngine,
  graph: FlowGraph,
  sizes: GraphSizes,
): GraphLayout {
  const usual = engine.layout(graph, sizes);
  if (!hasDecisions(graph)) return usual;
  const decisions = decisionsOf(graph, usual);
  if (decisions.length === 0) return { ...usual, toCorners: true };
  const auto = engine.layout(graph, sizes, edgeSides(graph, decisions));
  return { ...straighten(graph, auto, sizes, decisions), toCorners: true };
}

// @trace SPEC-VIEW-038
/** 利用者が決めた位置まで反映した配置で、分岐の線を引く。揃えない配置なら何も変えない。 */
export function finishLines(
  graph: FlowGraph,
  { toCorners }: GraphLayout,
  placed: GraphLayout,
  sizes: GraphSizes,
): GraphLayout {
  return toCorners ? drawToCorners(graph, placed, sizes) : placed;
}
