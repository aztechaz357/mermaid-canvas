import type { FlowGraph, Point } from '../domain/graph.ts';
import {
  type Decision,
  decisionsOf,
  directionAt,
  edgeSides,
  FLOWS,
  isAlignable,
  returnSides,
} from './decision-corners.ts';
import { boxAround, drawAligned, redraw } from './decision-lines.ts';
import { centerOf } from './geometry.ts';
import type { Box, EdgeRoute, GraphLayout, GraphSizes, LayoutEngine } from './layout-engine.ts';
import { placeFrames, routeBetween } from './placement.ts';
import { crossesBox, segmentsOf } from './right-angle-route.ts';
import type { LineSides } from './view-settings.ts';

/** となりのノードとの間。線を 1 本通せる広さ */
const GAP = 40;
/** 流れの向きで、これより近いノードは、となりとみなす */
const LEVEL_GAP = 10;
const FRAME_GAP = 10;
/** 関係のない線との間 */
const LINE_GAP = 8;

const shift = <T extends Point>(p: T, by: Point): T => ({ ...p, x: p.x + by.x, y: p.y + by.y });
const NO_MOVE: Point = { x: 0, y: 0 };
const NO_SIZE = { width: 0, height: 0 };

/** ノードとメモを、流れを横切る向きに動かした長さ。 */
type Moves = ReadonlyMap<string, Point>;
const NO_MOVES: Moves = new Map();

function shiftRoute(route: EdgeRoute, by: Point): EdgeRoute {
  return {
    ...route,
    points: route.points.map((p) => shift(p, by)),
    labelCenter: route.labelCenter && shift(route.labelCenter, by),
  };
}

/** 1 度計算したものを覚えておく。 */
function remember<T>(make: (id: string) => T): (id: string) => T {
  const known = new Map<string, T>();
  return (id) => {
    const value = known.get(id) ?? make(id);
    known.set(id, value);
    return value;
  };
}

/** 流れの向きごとに覚えておく。それと直角の向きに動かしたら、忘れる。 */
function levelCache<T>(make: (isUpright: boolean) => T) {
  const known = new Map<boolean, T>();
  return {
    of(isUpright: boolean): T {
      const value = known.get(isUpright) ?? make(isUpright);
      known.set(isUpright, value);
      return value;
    },
    moved: (isUpright: boolean) => known.delete(!isUpright),
  };
}

/** すべてを囲む箱 */
function around(box: Box, others: readonly Box[]): Box {
  const all = [box, ...others];
  const [x, y] = [Math.min(...all.map((b) => b.x)), Math.min(...all.map((b) => b.y))];
  return {
    ...{ x, y },
    width: Math.max(...all.map((b) => b.x + b.width)) - x,
    height: Math.max(...all.map((b) => b.y + b.height)) - y,
  };
}

/** 枠ごとの、中にあるノードと枠。入れ子の中も含む */
function contentsOf({ frames }: FlowGraph): ReadonlyMap<string, ReadonlySet<string>> {
  const contents = new Map(frames.map((f) => [f.id, new Set(f.nodeIds)]));
  const parents = new Map(frames.map((f) => [f.id, f.parent]));
  for (const frame of frames)
    for (let up = frame.parent; up; up = parents.get(up) ?? null) {
      const outer = contents.get(up);
      for (const id of [frame.id, ...frame.nodeIds]) outer?.add(id);
    }
  return contents;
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
  /** 自分に戻る線と、その文字まで入れた広さ。線はノードと一緒に動くので、となりとの間はこれで測る */
  const spaces = new Map(boxes);
  for (const { id, from, to } of graph.edges) {
    const [space, route] = [spaces.get(from), auto.edges.get(id)];
    if (from !== to || !space || !route) continue;
    const size = sizes.edgeLabels.get(id);
    const label = size && route.labelCenter ? [boxAround(route.labelCenter, size)] : [];
    spaces.set(from, around(space, [...route.points.map((p) => ({ ...p, ...NO_SIZE })), ...label]));
  }
  const spaceAt = (id: string, now: Moves): Box =>
    shift(spaces.get(id) ?? at(id, NO_MOVES), now.get(id) ?? NO_MOVE);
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
  /** 流れの向きで同じ高さにあるもの。流れを横切る向きに動かしても変わらない */
  const levels = levelCache((isUpright) => {
    const isLevel = (a: Box, b: Box) => gapBetween(a, b, isUpright) !== null;
    const places = [...boxes.keys()].map((id) => ({ id, box: spaceAt(id, moves) }));
    const segments = graph.edges.flatMap((edge) => {
      const by = moves.get(edge.from) ?? NO_MOVE;
      return segmentsOf(auto.edges.get(edge.id)?.points ?? []).map(([from, to]) => {
        const [a, b] = isUpright ? [from.y + by.y, to.y + by.y] : [from.x + by.x, to.x + by.x];
        return { edge, from, to, low: Math.min(a, b), high: Math.max(a, b) };
      });
    });
    return {
      boxes: remember((id: string) => {
        const box = spaceAt(id, moves);
        return places.filter((p) => p.id !== id && isLevel(box, p.box)).map((p) => p.id);
      }),
      /** 線ごとの、ずらすと横切りうるノードと、当たりうる線分 */
      crossed: remember((edgeId: string) => {
        const own = segments.filter((s) => s.edge.id === edgeId);
        return [...boxes.keys()].flatMap((other) => {
          const box = at(other, moves);
          const [low, size] = isUpright ? [box.y, box.height] : [box.x, box.width];
          const hit = own.filter((s) => s.high > low && s.low < low + size);
          return hit.length > 0
            ? [{ other, segments: hit.map(({ from, to }) => [from, to] as const) }]
            : [];
        });
      }),
      segments: remember((id: string) => {
        const box = at(id, moves);
        const [low, size] = isUpright ? [box.y, box.height] : [box.x, box.width];
        return segments.filter(
          (s) => s.high > low - LINE_GAP - 1 && s.low < low + size + LINE_GAP + 1,
        );
      }),
    };
  });
  const contents = contentsOf(graph);
  const framesAt = (now: Moves) =>
    placeFrames(graph, auto, new Map([...auto.nodes.keys()].map((id) => [id, at(id, now)])));

  /** 両端と一緒にずれるだけで引き直さない線が、ずれた先で、新しくノードを横切らないか。 */
  const areLinesClear = (
    now: Moves,
    changed: ReadonlySet<string>,
    { crossed }: ReturnType<typeof levels.of>,
  ): boolean =>
    graph.edges.every(({ id, from, to }) => {
      if (!changed.has(from) || !changed.has(to)) return true;
      const [by, end] = [now.get(from) ?? NO_MOVE, now.get(to) ?? NO_MOVE];
      if (by.x !== end.x || by.y !== end.y) return true;
      const was = moves.get(from) ?? NO_MOVE;
      return crossed(id).every(({ other, segments }) => {
        if (other === from || other === to) return true;
        const [otherBy, otherWas] = [now.get(other) ?? NO_MOVE, moves.get(other) ?? NO_MOVE];
        // 線と同じだけ動いたものとは、位置の関係が変わらない
        if (by.x - was.x === otherBy.x - otherWas.x && by.y - was.y === otherBy.y - otherWas.y)
          return true;
        const isHit = (line: Point, box: Box) =>
          segments.some(([a, b]) => crossesBox(shift(a, line), shift(b, line), box));
        return !isHit(by, at(other, now)) || isHit(was, at(other, moves));
      });
    });

  /** 動かした後も、ノード・枠・関係のない線と重ならないか。 */
  const isClear = (now: Moves, isUpright: boolean): boolean => {
    const changed = new Set<string>();
    for (const [id, a] of now) {
      const b = moves.get(id) ?? NO_MOVE;
      if (a.x !== b.x || a.y !== b.y) changed.add(id);
    }
    const near = levels.of(isUpright);
    for (const id of changed) {
      const box = at(id, now);
      const [spaceWas, space] = [spaceAt(id, moves), spaceAt(id, now)];
      for (const other of near.boxes(id)) {
        const gap = gapBetween(space, spaceAt(other, now), isUpright);
        if (gap === null || gap >= GAP) continue;
        const before = gapBetween(spaceWas, spaceAt(other, moves), isUpright);
        if (gap < Math.min(GAP, before ?? GAP) - 0.01) return false;
      }
      for (const { edge, from, to } of near.segments(id)) {
        // 端の動く線は、後で引き直す
        if (changed.has(edge.from) || changed.has(edge.to)) continue;
        const by = now.get(edge.from) ?? NO_MOVE;
        if (crossesBox(shift(from, by), shift(to, by), box, LINE_GAP)) return false;
      }
    }
    if (!areLinesClear(now, changed, near)) return false;
    if (graph.frames.length === 0) return true;
    const frames = framesAt(now);
    const overlaps = (a: Box, b: Box) =>
      crossesBox(a, { x: a.x + a.width, y: a.y + a.height }, b, FRAME_GAP);
    const holds = (frameId: string, id: string) => !!contents.get(frameId)?.has(id);
    for (const [frameId, frame] of frames) {
      for (const id of auto.nodes.keys())
        if (!holds(frameId, id) && overlaps(at(id, now), frame)) return false;
      for (const [id, other] of frames)
        if (id !== frameId && !holds(frameId, id) && !holds(id, frameId) && overlaps(other, frame))
          return false;
    }
    return true;
  };

  const mains = new Set(decisions.map((d) => d.main.id));
  for (const { id, main } of [...decisions].sort((a, b) => {
    const { along } = FLOWS[graph.direction];
    return along(centerOf(at(b.id, moves))) - along(centerOf(at(a.id, moves)));
  })) {
    const target = main.to;
    if (!boxes.has(target) || !auto.nodes.has(target)) continue;
    const flow = FLOWS[directionAt(graph, id)];
    const isUpright = flow.before === 'left';
    const acrossOf = (n: string, now: Moves) => {
      const [box, by] = [boxes.get(n), now.get(n) ?? NO_MOVE];
      if (!box) return 0;
      return isUpright ? box.x + by.x + box.width / 2 : box.y + by.y + box.height / 2;
    };
    const alongOf = (n: string) => flow.along(centerOf(at(n, moves)));
    if (alongOf(target) <= alongOf(id)) continue;
    const delta = acrossOf(target, moves) - acrossOf(id, moves);
    if (Math.abs(delta) < 0.5) {
      join(id, target);
      continue;
    }
    if (blockOf(id).has(target)) continue;

    const along = remember(alongOf);
    const forward = links.filter((e) => along(e.to) > along(e.from));
    const into = Map.groupBy(forward, (e) => e.to);
    const outOf = Map.groupBy(forward, (e) => e.from);
    const by = (length: number): Point => (isUpright ? { x: length, y: 0 } : { x: 0, y: length });
    const closed = (ids: Iterable<string>) => new Set([...ids].flatMap((n) => [...blockOf(n)]));
    const moved = (ids: ReadonlySet<string>, length: number, from: Moves = moves): Moves => {
      const next = new Map(from);
      for (const n of ids) next.set(n, shift(from.get(n) ?? NO_MOVE, by(length)));
      return next;
    };

    /** 分岐より前にあるもの、すべて */
    const ancestors = new Set([id]);
    for (const n of ancestors) for (const e of into.get(n) ?? []) ancestors.add(e.from);
    /** 分岐の前に、枝分かれせずに続くもの */
    const chain = new Set([id]);
    for (const n of chain) {
      const [before, ...rest] = into.get(n) ?? [];
      if (!before || rest.length > 0) continue;
      if (outOf.get(before.from)?.length === 1) chain.add(before.from);
    }
    /** 行き先と、そこを通らないと着けないもの */
    const below = new Set([target]);
    for (const n of below)
      for (const e of outOf.get(n) ?? [])
        if (into.get(e.to)?.every((f) => below.has(f.from))) below.add(e.to);

    /** 片方を右（下）へ動かし、当たるものを順に押す */
    const pushed = (): Moves | null => {
      const [first, partner] = delta < 0 ? [target, id] : [id, target];
      let next = moved(closed([first]), Math.abs(delta));
      const queue = [...closed([first])];
      for (let step = 0; step < boxes.size * 4; step++) {
        const n = queue.shift();
        if (n === undefined) return next;
        const box = spaceAt(n, next);
        for (const other of levels.of(isUpright).boxes(n)) {
          if (blockOf(n).has(other)) continue;
          if (acrossOf(other, moves) < acrossOf(n, moves)) continue;
          const gap = gapBetween(box, spaceAt(other, next), isUpright);
          const before = gapBetween(spaceAt(n, moves), spaceAt(other, moves), isUpright);
          if (gap === null || before === null) continue;
          const size = isUpright ? box.width : box.height;
          const start = isUpright ? box.x : box.y;
          const otherBox = spaceAt(other, next);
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
    levels.moved(isUpright);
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

// @trace SPEC-VIEW-038 SPEC-VIEW-039 SPEC-VIEW-041
/** 線の付き方を揃えるときの、自動配置。線は、位置が決まった後に `finishLines` で引く。 */
export function alignedLayout(
  engine: LayoutEngine,
  graph: FlowGraph,
  sizes: GraphSizes,
  { toCorners, toFlow }: LineSides,
): GraphLayout {
  const usual = engine.layout(graph, sizes);
  if (!isAlignable(graph)) return usual;
  const decisions = toCorners ? decisionsOf(graph, usual) : [];
  const sides = new Map(toFlow ? returnSides(graph, usual) : []);
  for (const [id, ends] of edgeSides(graph, decisions))
    sides.set(id, { ...sides.get(id), ...ends });
  const auto = sides.size > 0 ? engine.layout(graph, sizes, sides) : usual;
  const placed = decisions.length > 0 ? straighten(graph, auto, sizes, decisions) : auto;
  return { ...placed, toCorners, toFlow };
}

// @trace SPEC-VIEW-038 SPEC-VIEW-041
/** 利用者が決めた位置まで反映した配置で、線を引く。揃えない配置なら何も変えない。 */
export function finishLines(
  graph: FlowGraph,
  { toCorners = false, toFlow = false, hasJumps }: GraphLayout,
  moved: GraphLayout,
  sizes: GraphSizes,
): GraphLayout {
  const placed = hasJumps ? { ...moved, hasJumps } : moved;
  if (!toCorners && !toFlow) return placed;
  return drawAligned(graph, placed, sizes, { toCorners, toFlow });
}
