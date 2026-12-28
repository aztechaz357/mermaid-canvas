import type { Box, Point } from './layout-engine.ts';

export type Side = 'top' | 'right' | 'bottom' | 'left';

/** 線の端の候補。`cost` が小さいものほど選ばれやすい */
export type LineEnd = {
  readonly at: Point;
  readonly side: Side;
  readonly cost: number;
  /** 曲がらずに進む長さ。なければ、いつもの長さ */
  readonly run?: number;
};

/** 図の中の、すでに引いた線 */
export type DrawnLine = { readonly points: readonly Point[] };

export type Surroundings = {
  /** 横切ってはいけない箱 */
  readonly boxes: readonly Box[];
  /** できれば避ける箱。枠の題など */
  readonly avoid: readonly Box[];
  /** できれば重ねず、交わらせない線 */
  readonly lines: readonly DrawnLine[];
  /** 線の両端の箱。端のほかは、できればすぐ横を通らない */
  readonly own?: readonly Box[];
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
export const LEAVE = 12;
export const ARRIVE = 20;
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

const lengthOf = (points: readonly Point[]) => {
  let [sum, before] = [0, points[0]];
  for (const p of points) {
    if (before) sum += Math.abs(p.x - before.x) + Math.abs(p.y - before.y);
    before = p;
  }
  return sum;
};

/** 折れ線が、箱を `margin` だけ広げた中を通るか。候補の線をたくさん調べるので、線分の一覧は作らない */
function passes(points: readonly Point[], box: Box, margin?: number): boolean {
  let before: Point | undefined;
  for (const p of points) {
    if (before && crossesBox(before, p, box, margin)) return true;
    before = p;
  }
  return false;
}

/** 両端の箱から出入りする所のほかで、箱のすぐ横を通るか */
export const hugs = (points: readonly Point[], box: Box): boolean =>
  passes(points.slice(1, -1), box, NEAR.distance);

/** 引く所の近くにあるものだけにした、まわりのもの */
type Nearby = {
  readonly boxes: readonly Box[];
  readonly avoid: readonly Box[];
  readonly segments: readonly { readonly area: Box; readonly of: readonly Point[] }[];
  readonly shared: readonly Point[];
  readonly own: readonly Box[];
};

const areaOf = ([a, b]: Segment): Box => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  width: Math.abs(b.x - a.x),
  height: Math.abs(b.y - a.y),
});

/** 点をすべて囲む範囲の、左上と右下 */
function cornersOf(points: readonly Point[]): [Point, Point] {
  let [left, top] = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  let [right, bottom] = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (const { x, y } of points) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return [
    { x: left, y: top },
    { x: right, y: bottom },
  ];
}

type Outline = { readonly area: Box; readonly segments: Nearby['segments'] };
const outlines = new WeakMap<readonly Point[], Outline>();
/** 折れ線の線分と、全体を囲む範囲。同じ線を何度も調べるので、覚えておく */
function outlineOf(points: readonly Point[]): Outline {
  const before = outlines.get(points);
  if (before) return before;
  const outline = {
    area: areaOf(cornersOf(points)),
    segments: segmentsOf(points).map((s) => ({ area: areaOf(s), of: points })),
  };
  outlines.set(points, outline);
  return outline;
}

/** 折れ線 `points` から `distance` より近くを通る線の、近い所だけ。線ごとにまとめる */
export function linesNear(
  points: readonly Point[],
  lines: readonly DrawnLine[],
  distance: number,
): Box[][] {
  const { area, segments } = outlineOf(points);
  const [from, to] = [area, { x: area.x + area.width, y: area.y + area.height }];
  return lines.flatMap((line) => {
    const other = outlineOf(line.points);
    // 全体が離れていれば、線分を 1 つずつ比べない
    if (!crossesBox(from, to, other.area, distance)) return [];
    const near = other.segments
      .map((s) => s.area)
      .filter((box) =>
        segments.some(({ area: a }) =>
          crossesBox(a, { x: a.x + a.width, y: a.y + a.height }, box, distance),
        ),
      );
    return near.length > 0 ? [near] : [];
  });
}

/** ほかの線と、同じ所を同じ向きに通るか。`shared` の点に一緒に付く線は除く */
export function overlaps(
  points: readonly Point[],
  lines: readonly DrawnLine[],
  shared: readonly Point[],
): boolean {
  const meeting = shared.filter((p) => isAtEnd(p, points));
  const { area, segments } = outlineOf(points);
  const isClose = (a: Box, b: Box, gap: number) =>
    crossesBox(a, { x: a.x + a.width, y: a.y + a.height }, b, gap);
  return lines.some((line) => {
    const other = outlineOf(line.points);
    if (!isClose(area, other.area, 1)) return false;
    if (meeting.some((p) => isAtEnd(p, line.points))) return false;
    return segments.some(({ area: a }) =>
      other.segments.some(
        ({ area: b }) => a.width < 0.01 === b.width < 0.01 && isClose(a, b, OVERLAP.distance / 2),
      ),
    );
  });
}

function nearby(region: Segment, around: Surroundings): Nearby {
  const isNear = (box: Box) => crossesBox(...region, box, LANES_REACH);
  return {
    boxes: around.boxes.filter(isNear),
    avoid: around.avoid.filter(isNear),
    segments: around.lines.flatMap(({ points }) => {
      const { area, segments } = outlineOf(points);
      return isNear(area) ? segments.filter((s) => isNear(s.area)) : [];
    }),
    shared: around.shared,
    own: around.own ?? [],
  };
}

const isAtEnd = (p: Point, of: readonly Point[]) =>
  [of[0], of.at(-1)].some((end) => end && isSame(end, p));

/** ほかのものとの重なり具合。箱を横切るか、`limit` を超えるなら無限大 */
function clash(
  points: readonly Point[],
  around: Nearby,
  /** `around.boxes` を、当たりやすい順に並べ替えながら使うもの */
  boxes: Box[],
  limit: number,
): number {
  for (const [i, box] of boxes.entries())
    if (passes(points, box)) {
      // 次の候補も同じ箱に当たりやすいので、先に調べる
      boxes.copyWithin(1, 0, i);
      boxes[0] = box;
      return Number.POSITIVE_INFINITY;
    }
  let cost = 0;
  // つなぐ箱には、必ず近づく
  const ends = [points[0], points.at(-1)];
  const isEnd = (box: Box) => ends.some((p) => p && crossesBox(p, p, box, 1));
  for (const box of around.boxes)
    if (passes(points, box, NEAR.distance) && !isEnd(box)) cost += NEAR.cost;
  for (const box of around.avoid) if (passes(points, box)) cost += NEAR.cost;
  for (const box of around.own) if (hugs(points, box)) cost += NEAR.cost;
  const meeting = around.shared.filter((p) => isAtEnd(p, points));
  const [from, to] = cornersOf(points);
  for (const { area, of } of around.segments) {
    if (cost >= limit) return Number.POSITIVE_INFINITY;
    // ほとんどの線は、全体から離れている
    if (!crossesBox(from, to, area, OVERLAP.distance)) continue;
    for (const [a, b] of segmentsOf(points)) {
      const isParallel = Math.abs(a.y - b.y) < 0.01 ? area.height < 0.01 : area.width < 0.01;
      const distance = isParallel ? OVERLAP.distance : 0.5;
      if (crossesBox(a, b, area, distance) && !meeting.some((p) => isAtEnd(p, of)))
        cost += isParallel ? OVERLAP.cost : CROSSING;
    }
  }
  return cost;
}

type Attempt = {
  readonly starts: readonly LineEnd[];
  readonly ends: readonly LineEnd[];
  readonly near: Nearby;
  readonly points: readonly Point[] | null;
};

const attempts = new WeakMap<object, readonly Attempt[]>();
/** 線ごとに覚えておく数。分岐の一部が引けず、やり直した分も残す */
const KEPT = 3;

const isEach = <T>(a: readonly T[], b: readonly T[], isEqual: (a: T, b: T) => boolean) =>
  a.length === b.length && a.every((v, i) => isEqual(v, b[i] as T));
const isSamePoint = (a: Point | undefined, b: Point | undefined) => a?.x === b?.x && a?.y === b?.y;
const isSameBox = (a: Box, b: Box) =>
  a === b || (a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height);
const isSameSegment = (a: Nearby['segments'][number], b: Nearby['segments'][number]) =>
  a === b ||
  (isSameBox(a.area, b.area) &&
    isSamePoint(a.of[0], b.of[0]) &&
    isSamePoint(a.of.at(-1), b.of.at(-1)));
const isSameEnd = (a: LineEnd, b: LineEnd) =>
  a.side === b.side && a.cost === b.cost && a.run === b.run && isSamePoint(a.at, b.at);

/** 前に引いたときと、線の形を決めるものがすべて同じか */
const isRepeated = (a: Attempt, { starts, ends, near }: Omit<Attempt, 'points'>) =>
  isEach(a.starts, starts, isSameEnd) &&
  isEach(a.ends, ends, isSameEnd) &&
  isEach(a.near.boxes, near.boxes, isSameBox) &&
  isEach(a.near.avoid, near.avoid, isSameBox) &&
  isEach(a.near.segments, near.segments, isSameSegment) &&
  isEach(a.near.own, near.own, isSameBox) &&
  isEach(a.near.shared, near.shared, isSamePoint);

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

export const step = (p: Point, side: Side, length: number): Point => ({
  x: p.x + OUTWARD[side].x * length,
  y: p.y + OUTWARD[side].y * length,
});

/**
 * 2 つの端を結ぶ、`limit` より短くなりうる線の候補を、少なくともかかる長さの短い順に並べる。
 * `isWinding` なら、角を 1 つ増やして、箱と箱の間を抜けて回り込む線にする
 */
function linesBetween(
  start: LineEnd,
  end: LineEnd,
  boxes: readonly Box[],
  limit: number,
  isWinding: boolean,
) {
  const [leave, arrive] = [start.run ?? LEAVE, end.run ?? ARRIVE];
  const a = step(start.at, start.side, leave);
  const b = step(end.at, end.side, arrive);
  const between = (from: number, to: number, via: number) =>
    leave + arrive + Math.abs(from - via) + Math.abs(to - via);
  const lanes = lanesOf(a, b, boxes);
  const [across, down] = [Math.abs(a.x - b.x), Math.abs(a.y - b.y)];
  const lines: { readonly least: number; readonly corners: readonly Point[] }[] = [];
  if (isWinding) {
    for (const x of lanes.x)
      for (const y of lanes.y) {
        const least = between(a.x, b.x, x) + Math.abs(a.y - y) + Math.abs(b.y - y);
        if (least >= limit) continue;
        lines.push({ least, corners: [a, { x: a.x, y }, { x, y }, { x, y: b.y }, b] });
        lines.push({ least, corners: [a, { x, y: a.y }, { x, y }, { x: b.x, y }, b] });
      }
    return lines.sort((p, q) => p.least - q.least);
  }
  for (const x of lanes.x) {
    const least = between(a.x, b.x, x) + down;
    if (least < limit) lines.push({ least, corners: [a, { x, y: a.y }, { x, y: b.y }, b] });
  }
  for (const y of lanes.y) {
    const least = between(a.y, b.y, y) + across;
    if (least < limit) lines.push({ least, corners: [a, { x: a.x, y }, { x: b.x, y }, b] });
  }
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
 * 横切らずに引けなければ `null`。
 * `key` ごとに結果を覚えておき、まわりが変わらなければ使い回す。ドラッグ中は、ほとんどの線が変わらない
 */
export function rightAngleRoute(
  key: object,
  starts: readonly LineEnd[],
  ends: readonly LineEnd[],
  around: Surroundings,
): readonly Point[] | null {
  const all = [...starts, ...ends].map(({ at }) => at);
  if (starts.length === 0 || ends.length === 0) return null;
  // 遠くのものは、線の候補が通らないので、比べない
  const [from, to] = cornersOf(all);
  const boxes = around.boxes.filter((box) => crossesBox(from, to, box, REACH + ARRIVE));
  const region = boxes.reduce<Segment>(
    ([a, b], box) => [
      { x: Math.min(a.x, box.x), y: Math.min(a.y, box.y) },
      { x: Math.max(b.x, box.x + box.width), y: Math.max(b.y, box.y + box.height) },
    ],
    [from, to],
  );
  const near = nearby(region, around);
  const asked = { starts, ends, near };
  const before = attempts.get(key) ?? [];
  const same = before.find((a) => isRepeated(a, asked));
  // 流れに揃える線は、付ける側が決まっているので、角を増やしてでも引く
  const draw = () =>
    shortest(asked, boxes) ?? (near.own.length > 0 ? shortest(asked, boxes, true) : null);
  const points = same ? same.points : draw();
  const attempt = same ?? { ...asked, points };
  attempts.set(key, [attempt, ...before.filter((a) => a !== attempt)].slice(0, KEPT));
  return points;
}

/** 候補の線のうち、いちばんよいもの。`boxes` は、よけて通る場所の候補を作る箱 */
function shortest(
  { starts, ends, near }: Omit<Attempt, 'points'>,
  boxes: readonly Box[],
  isWinding = false,
): readonly Point[] | null {
  const order = [...near.boxes];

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
    const room = (best?.cost ?? Number.POSITIVE_INFINITY) - extra;
    for (const { least, corners } of linesBetween(start, end, boxes, room, isWinding)) {
      const limit: number = best?.cost ?? Number.POSITIVE_INFINITY;
      if (extra + least >= limit) break;
      const line = tidy([start.at, ...corners, end.at]);
      if (!line || line.length < 2) continue;
      const cost = extra + lengthOf(line) + (line.length - 2) * BEND;
      if (cost >= limit) continue;
      const whole = cost + clash(line, near, order, limit - cost);
      if (whole < limit) best = { points: line, cost: whole };
    }
  }
  return best?.points ?? null;
}
