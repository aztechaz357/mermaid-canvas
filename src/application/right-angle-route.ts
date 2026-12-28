import type { Box, Point } from './layout-engine.ts';

export type Side = 'top' | 'right' | 'bottom' | 'left';

/** 線の端の候補。`cost` が小さいものほど選ばれやすい */
export type LineEnd = { readonly at: Point; readonly side: Side; readonly cost: number };

/** 図の中の、すでに引いた線 */
export type DrawnLine = { readonly points: readonly Point[] };

export type Surroundings = {
  /** 横切ってはいけない箱 */
  readonly boxes: readonly Box[];
  /** できれば避ける箱。枠の題など */
  readonly avoid: readonly Box[];
  /** できれば重ねず、交わらせない線 */
  readonly lines: readonly DrawnLine[];
  /** いくつもの線が集まる点。ここに付く線どうしは、重なってよい */
  readonly shared: readonly Point[];
};

const OUTWARD: Readonly<Record<Side, Point>> = {
  top: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
};

/** 端から曲がらずに進む長さ。終わりは、矢印の先が入るように長くする */
const LEAVE = 12;
const ARRIVE = 20;
/** 箱の横を通る線と、箱との間。線が並ぶときは、外側のものを使う */
const LANES = [20, 34, 48];
/** いちばん外側の線と、その近くまで */
const LANES_REACH = 60;
/** この範囲の外の箱は、よけて通る場所の候補にしない */
const REACH = 200;
/** 角 1 つが、どれだけの長さに当たるか */
const BEND = 30;
const NEAR = { distance: 8, cost: 100 };
const OVERLAP = { distance: 8, cost: 80 };
const CROSSING = 25;

const isSame = (a: Point, b: Point) => Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01;

/** 縦か横の線分 `a`–`b` が、箱を `margin` だけ広げた中を通るか。 */
export function crossesBox(a: Point, b: Point, box: Box, margin = -1): boolean {
  return (
    Math.max(a.x, b.x) > box.x - margin &&
    Math.min(a.x, b.x) < box.x + box.width + margin &&
    Math.max(a.y, b.y) > box.y - margin &&
    Math.min(a.y, b.y) < box.y + box.height + margin
  );
}

export type Segment = readonly [Point, Point];

const known = new WeakMap<readonly Point[], readonly Segment[]>();
/** 折れ線の線分。同じ線を何度も調べるので、覚えておく */
export function segmentsOf(points: readonly Point[]): readonly Segment[] {
  const before = known.get(points);
  if (before) return before;
  const segments = points.slice(1).flatMap((to, i): Segment[] => {
    const from = points[i];
    return from ? [[from, to]] : [];
  });
  known.set(points, segments);
  return segments;
}

/** 重なる点と、まっすぐ通り過ぎる点を除く。来た道を戻る線なら `null` */
function tidy(points: readonly Point[]): Point[] | null {
  const kept: Point[] = [];
  for (const p of points) {
    const last = kept.at(-1);
    if (last && isSame(last, p)) continue;
    const before = kept.at(-2);
    if (last && before) {
      const [ax, ay] = [last.x - before.x, last.y - before.y];
      const [bx, by] = [p.x - last.x, p.y - last.y];
      if (Math.abs(ax * by - ay * bx) < 0.01) {
        if (ax * bx + ay * by < 0) return null;
        kept.pop();
      }
    }
    kept.push(p);
  }
  return kept;
}

const lengthOf = (points: readonly Point[]) =>
  segmentsOf(points).reduce((sum, [a, b]) => sum + Math.abs(b.x - a.x) + Math.abs(b.y - a.y), 0);

/** 引く所の近くにあるものだけにした、まわりのもの */
type Nearby = {
  readonly boxes: readonly Box[];
  readonly avoid: readonly Box[];
  readonly segments: readonly { readonly area: Box; readonly of: readonly Point[] }[];
  readonly shared: readonly Point[];
};

export const areaOf = ([a, b]: Segment): Box => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  width: Math.abs(b.x - a.x),
  height: Math.abs(b.y - a.y),
});

function nearby(region: Segment, around: Surroundings): Nearby {
  const isNear = (box: Box) => crossesBox(...region, box, LANES_REACH);
  return {
    boxes: around.boxes.filter(isNear),
    avoid: around.avoid.filter(isNear),
    segments: around.lines.flatMap(({ points }) =>
      segmentsOf(points)
        .map((s) => ({ area: areaOf(s), of: points }))
        .filter(({ area }) => isNear(area)),
    ),
    shared: around.shared,
  };
}

const isAtEnd = (p: Point, of: readonly Point[]) =>
  [of[0], of.at(-1)].some((end) => end && isSame(end, p));

/** ほかのものとの重なり具合。箱を横切るか、`limit` を超えるなら無限大 */
function clash(points: readonly Point[], around: Nearby, limit: number): number {
  const segments = segmentsOf(points);
  for (const box of around.boxes)
    if (segments.some(([a, b]) => crossesBox(a, b, box))) return Number.POSITIVE_INFINITY;
  let cost = 0;
  // つなぐ箱には、必ず近づく
  const ends = [points[0], points.at(-1)];
  const isEnd = (box: Box) => ends.some((p) => p && crossesBox(p, p, box, 1));
  for (const box of around.boxes)
    if (segments.some(([a, b]) => crossesBox(a, b, box, NEAR.distance)) && !isEnd(box))
      cost += NEAR.cost;
  for (const box of around.avoid)
    if (segments.some(([a, b]) => crossesBox(a, b, box))) cost += NEAR.cost;
  const meeting = around.shared.filter((p) => isAtEnd(p, points));
  for (const { area, of } of around.segments) {
    if (cost >= limit) return Number.POSITIVE_INFINITY;
    for (const [a, b] of segments) {
      const isParallel = Math.abs(a.y - b.y) < 0.01 ? area.height < 0.01 : area.width < 0.01;
      const [distance, more] = isParallel ? [OVERLAP.distance, OVERLAP.cost] : [0.5, CROSSING];
      if (crossesBox(a, b, area, distance) && !meeting.some((p) => isAtEnd(p, of))) cost += more;
    }
  }
  return cost;
}

/** 線を曲げる場所の候補。 */
function lanesOf(a: Point, b: Point, boxes: readonly Box[]) {
  const from = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) };
  const to = { x: Math.max(a.x, b.x), y: Math.max(a.y, b.y) };
  const x = new Set([a.x, b.x, (a.x + b.x) / 2]);
  const y = new Set([a.y, b.y, (a.y + b.y) / 2]);
  for (const box of boxes) {
    if (!crossesBox(from, to, box, REACH)) continue;
    for (const gap of LANES) {
      x.add(box.x - gap).add(box.x + box.width + gap);
      y.add(box.y - gap).add(box.y + box.height + gap);
    }
  }
  return { x, y };
}

const step = (p: Point, side: Side, length: number): Point => ({
  x: p.x + OUTWARD[side].x * length,
  y: p.y + OUTWARD[side].y * length,
});

/** 2 つの端を結ぶ線の候補を、少なくともかかる長さの短い順に並べる。 */
function linesBetween(start: LineEnd, end: LineEnd, boxes: readonly Box[]) {
  const a = step(start.at, start.side, LEAVE);
  const b = step(end.at, end.side, ARRIVE);
  const between = (from: number, to: number, via: number) =>
    LEAVE + ARRIVE + Math.abs(from - via) + Math.abs(to - via);
  const lanes = lanesOf(a, b, boxes);
  const [across, down] = [Math.abs(a.x - b.x), Math.abs(a.y - b.y)];
  const lines: { readonly least: number; readonly corners: readonly Point[] }[] = [
    ...[...lanes.x].map((x) => ({
      least: between(a.x, b.x, x) + down,
      corners: [a, { x, y: a.y }, { x, y: b.y }, b],
    })),
    ...[...lanes.y].map((y) => ({
      least: between(a.y, b.y, y) + across,
      corners: [a, { x: a.x, y }, { x: b.x, y }, b],
    })),
  ];
  // 向かい合っていれば、間が狭くてもまっすぐ結べる
  const [out, back] = [OUTWARD[start.side], OUTWARD[end.side]];
  const [dx, dy] = [end.at.x - start.at.x, end.at.y - start.at.y];
  const faces = out.x === -back.x && out.y === -back.y && dx * out.x + dy * out.y > 0;
  if (faces && Math.abs(dx * out.y) + Math.abs(dy * out.x) < 0.01)
    lines.push({ least: Math.abs(dx) + Math.abs(dy), corners: [] });
  return lines.sort((p, q) => p.least - q.least);
}

// @trace SPEC-VIEW-039
/**
 * 端から端まで、縦と横だけで引いた折れ線。箱を横切らず、短くて角の少ないものを選ぶ。
 * 横切らずに引けなければ `null`
 */
export function rightAngleRoute(
  starts: readonly LineEnd[],
  ends: readonly LineEnd[],
  around: Surroundings,
): readonly Point[] | null {
  const all = [...starts, ...ends].map(({ at }) => at);
  if (starts.length === 0 || ends.length === 0) return null;
  // 遠くのものは、線の候補が通らないので、比べない
  const [xs, ys] = [all.map((p) => p.x), all.map((p) => p.y)];
  const from = { x: Math.min(...xs), y: Math.min(...ys) };
  const to = { x: Math.max(...xs), y: Math.max(...ys) };
  const boxes = around.boxes.filter((box) => crossesBox(from, to, box, REACH + ARRIVE));
  const region = boxes.reduce<Segment>(
    ([a, b], box) => [
      { x: Math.min(a.x, box.x), y: Math.min(a.y, box.y) },
      { x: Math.max(b.x, box.x + box.width), y: Math.max(b.y, box.y + box.height) },
    ],
    [from, to],
  );
  const near = nearby(region, around);

  const pairs = starts
    .flatMap((start) =>
      ends.map((end) => ({
        start,
        end,
        least:
          start.cost + end.cost + Math.abs(start.at.x - end.at.x) + Math.abs(start.at.y - end.at.y),
      })),
    )
    .sort((p, q) => p.least - q.least);
  let best: { readonly points: readonly Point[]; readonly cost: number } | null = null;
  for (const { start, end, least } of pairs) {
    if (best && least >= best.cost) break;
    const extra = start.cost + end.cost;
    for (const { least, corners } of linesBetween(start, end, boxes)) {
      const limit: number = best?.cost ?? Number.POSITIVE_INFINITY;
      if (extra + least >= limit) break;
      const line = tidy([start.at, ...corners, end.at]);
      if (!line || line.length < 2) continue;
      const cost = extra + lengthOf(line) + (line.length - 2) * BEND;
      if (cost >= limit) continue;
      const whole = cost + clash(line, near, limit - cost);
      if (whole < limit) best = { points: line, cost: whole };
    }
  }
  return best?.points ?? null;
}
