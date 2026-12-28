import type { EdgeKind, EndMark, Relation } from '../domain/graph.ts';
import type { EdgeRoute, Point } from './layout-engine.ts';

const write = (p: Point) => `${p.x},${p.y}`;

const RADIUS = 5;
/** 矢印の先の三角。`gap` は、つなぐ相手との間 */
export const ARROW_HEAD = { length: 10, width: 12, gap: 4 };
/**
 * `ARROW_HEAD` の大きさの枠に描く、線の先。`arrow` は塗り、ほかは線で描く。
 * 塗らない先は、線をつなぐ軸も含む。
 */
export const HEAD_PATHS = {
  arrow: 'M0,0 L10,6 L0,12 Z',
  cross: 'M0,6 L5,6 M1,2 L9,10 M9,2 L1,10',
  open: 'M0,6 L9,6 M2,1 L9,6 L2,11',
} as const;

/** `from` から `to` へ、`length` だけ進んだ点。半分より先へは進まない。 */
export function toward(from: Point, to: Point, length: number): Point {
  const whole = Math.hypot(to.x - from.x, to.y - from.y);
  const t = whole === 0 ? 0 : Math.min(length / whole, 0.5);
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
}

type Ends = Pick<Relation, 'start' | 'end'>;

/** 線の先の形の長さと、線が届く所までの長さ。どちらも、つなぐ相手の縁から測る */
const MARKS: Readonly<Record<EndMark, { readonly length: number; readonly line: number }>> = {
  none: { length: 0, line: 0 },
  extension: { length: 17, line: 17 },
  composition: { length: 18, line: 17 },
  aggregation: { length: 18, line: 18 },
  dependency: { length: 11, line: 7 },
  lollipop: { length: 12, line: 12 },
  dot: { length: 12, line: 11 },
  // 線の上に重ねて描く
  cross: { length: 12, line: 0 },
  containment: { length: 17, line: 17 },
  // ER 図の数の記号は、線の上に重ねて描く
  onlyOne: { length: 12, line: 0 },
  zeroOrOne: { length: 18, line: 0 },
  oneOrMore: { length: 16, line: 0 },
  zeroOrMore: { length: 20, line: 0 },
};
/** ER 図の記号の、線を横切る棒と丸の大きさ */
const BAR_HALF = 7;
const RING = 4;
/** 先の形の幅の半分。輪郭の線の太さを除く */
const MARK_HALF = 5;
/** 先の形の先端と、つなぐ相手の縁との間。 */
const MARK_GAP = 1;

/** 配置のときに、先の形のために空ける大きさ。 */
export const markRoom = (mark: EndMark) =>
  mark === 'none' ? null : { length: MARKS[mark].length + 2, width: 12 };

type At = (along: number, across?: number) => string;
/** 線を横切る棒 */
const bar = (at: At, along: number) => `M${at(along, BAR_HALF)} L${at(along, -BAR_HALF)} `;
/** 線の上の丸 */
const ring = (at: At, center: number) => {
  const arc = `A${RING},${RING} 0 1 1`;
  return `M${at(center - RING)} ${arc} ${at(center + RING)} ${arc} ${at(center - RING)} Z `;
};
/** 鳥の足。中を白く塗っても線が見えるように、線もなぞる */
const foot = (at: At) =>
  `M${at(0, BAR_HALF)} L${at(10)} L${at(0, -BAR_HALF)} M${at(0)} L${at(10)} `;

/** `tip` から `from` の向きに描いた、先の形の輪郭。 */
function markPath(mark: EndMark, tip: Point, from: Point): string {
  const whole = Math.hypot(from.x - tip.x, from.y - tip.y) || 1;
  const [dx, dy] = [(from.x - tip.x) / whole, (from.y - tip.y) / whole];
  /** 線に沿って `along`、横に `across` だけ離れた点 */
  const at = (along: number, across = 0) =>
    write({ x: tip.x + dx * along - dy * across, y: tip.y + dy * along + dx * across });
  const { length, line } = MARKS[mark];
  const [half, middle] = [MARK_HALF, (MARK_GAP + length) / 2];
  switch (mark) {
    case 'none':
      return '';
    case 'extension':
      return `M${at(MARK_GAP)} L${at(length, half)} L${at(length, -half)} Z`;
    case 'dependency':
      return `M${at(MARK_GAP)} L${at(length, half)} L${at(line - 1)} L${at(length, -half)} Z`;
    case 'composition':
    case 'aggregation':
      return `M${at(MARK_GAP)} L${at(middle, half)} L${at(length)} L${at(middle, -half)} Z`;
    case 'dot':
    case 'lollipop': {
      const arc = `A${half},${half} 0 1 1`;
      return `M${at(MARK_GAP)} ${arc} ${at(MARK_GAP + half * 2)} ${arc} ${at(MARK_GAP)} Z`;
    }
    case 'cross':
      return `M${at(2, half)} L${at(length, -half)} M${at(2, -half)} L${at(length, half)}`;
    case 'containment': {
      const [half, middle] = [(length - MARK_GAP) / 2, (length + MARK_GAP) / 2];
      const arc = `A${half},${half} 0 1 1`;
      const circle = `M${at(MARK_GAP)} ${arc} ${at(length)} ${arc} ${at(MARK_GAP)} Z`;
      return `${circle} M${at(MARK_GAP)} L${at(length)} M${at(middle, half)} L${at(middle, -half)}`;
    }
    case 'onlyOne':
      return bar(at, 6) + bar(at, 10);
    case 'zeroOrOne':
      return bar(at, 6) + ring(at, 14);
    case 'oneOrMore':
      return foot(at) + bar(at, 14);
    case 'zeroOrMore':
      return foot(at) + ring(at, 16);
  }
}

// @trace SPEC-CLASS-002 SPEC-ER-002 SPEC-USECASE-002 SPEC-REQUIREMENT-002
/** クラス図・ER 図・ユースケース図・要求図の線の、両端に描く形。`hollow` なら中を白く塗る。 */
export function endMarks(
  { points }: EdgeRoute,
  { start, end }: Ends,
): { readonly path: string; readonly hollow: boolean }[] {
  const sides = [
    [start, points[0], points[1]],
    [end, points.at(-1), points.at(-2)],
  ] as const;
  return sides.flatMap(([mark, tip, from]) => {
    if (mark === 'none' || !tip || !from) return [];
    const hollow = mark !== 'composition' && mark !== 'dependency' && mark !== 'dot';
    return [{ path: markPath(mark, tip, from), hollow }];
  });
}

/** 線がほかの線を飛び越える所。長さは、`withoutStraightPoints` の `segment` 番目の線分の始まりから測る */
export type LineJump = {
  readonly segment: number;
  readonly from: number;
  readonly to: number;
  readonly radius: number;
};

/** まっすぐ通り過ぎる点を除いた線。円弧を、点をまたいで置けるようにする */
export function withoutStraightPoints(route: EdgeRoute): EdgeRoute {
  if (route.smooth) return route;
  const points: Point[] = [];
  for (const p of route.points) {
    for (;;) {
      const [before, last] = [points.at(-2), points.at(-1)];
      if (!before || !last) break;
      const [ax, ay] = [last.x - before.x, last.y - before.y];
      const [bx, by] = [p.x - last.x, p.y - last.y];
      if (Math.abs(ax * by - ay * bx) > 0.01 || ax * bx + ay * by < 0) break;
      points.pop();
    }
    points.push(p);
  }
  return { ...route, points };
}

/** `index` 番目の点の角の丸み。となりの角と重ならないように、短いほうの半分までにする */
export function cornerRadius({ points, smooth = false }: EdgeRoute, index: number): number {
  const [before, corner, after] = [points[index - 1], points[index], points[index + 1]];
  if (!before || !corner || !after) return 0;
  if (smooth) return Number.POSITIVE_INFINITY;
  const half = (to: Point) => Math.hypot(to.x - corner.x, to.y - corner.y) / 2;
  return Math.min(RADIUS, half(before), half(after));
}

/** 線分の途中の円弧。横の線は上へ、縦の線は右へふくらませる。 */
function jumpPath(from: Point, to: Point, jumps: readonly LineJump[]): string[] {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const [dx, dy] = [(to.x - from.x) / length, (to.y - from.y) / length];
  const side = dx > 0.001 || (Math.abs(dx) <= 0.001 && dy < 0) ? 1 : -1;
  const at = (along: number, across = 0) =>
    write({
      x: from.x + dx * along + dy * across * side,
      y: from.y + dy * along - dx * across * side,
    });
  return jumps.map(({ from: start, to: end, radius }) => {
    const arc = `A${radius},${radius} 0 0 ${side > 0 ? 1 : 0}`;
    return `L${at(start)} ${arc} ${at(start + radius, radius)} L${at(end - radius, radius)} ${arc} ${at(end)}`;
  });
}

// @trace SPEC-VIEW-008 SPEC-VIEW-044
/** 折れ線を、角だけを丸めた SVG の線にする。`hasHead` なら矢印の先の分だけ、`ends` があれば両端の形の分だけ短くする。 */
export function routePath(
  given: EdgeRoute,
  hasHead: boolean,
  ends: Ends = { start: 'none', end: 'none' },
  jumps: readonly LineJump[] = [],
): string {
  const route = jumps.length > 0 ? withoutStraightPoints(given) : given;
  const { points } = route;
  const [first] = points;
  const last = points.at(-1);
  const beforeLast = points.at(-2);
  if (!first || !last || !beforeLast) return '';
  const second = points[1] ?? last;
  const parts = [`M${write(toward(first, second, MARKS[ends.start].line))}`];
  const jumpsOn = (segment: number, from: Point, to: Point) =>
    jumpPath(
      from,
      to,
      jumps.filter((j) => j.segment === segment),
    );
  for (let i = 1; i < points.length - 1; i++) {
    const [before, corner, after] = points.slice(i - 1, i + 2);
    if (!before || !corner || !after) continue;
    const radius = cornerRadius(route, i);
    parts.push(...jumpsOn(i - 1, before, corner));
    parts.push(`L${write(toward(corner, before, radius))}`);
    parts.push(`Q${write(corner)} ${write(toward(corner, after, radius))}`);
  }
  parts.push(...jumpsOn(points.length - 2, beforeLast, last));
  // 先の三角と 1px 重ねて、すき間を作らない
  const { length, gap } = ARROW_HEAD;
  const trim = hasHead ? gap + length - 1 : MARKS[ends.end].line;
  parts.push(`L${write(toward(last, beforeLast, trim))}`);
  return parts.join(' ');
}

// @trace SPEC-EDIT-017 SPEC-SEQ-015
/** 線の先の形。なければ `null` */
export type HeadShape = 'arrow' | 'cross' | 'open';
const HEADS: Readonly<Record<EdgeKind, HeadShape | null>> = {
  arrow: 'arrow',
  dotted: 'arrow',
  thick: 'arrow',
  other: 'arrow',
  line: null,
  dottedLine: null,
  thickLine: null,
  cross: 'cross',
  dottedCross: 'cross',
  open: 'open',
  dottedOpen: 'open',
};
const DASHED: readonly EdgeKind[] = ['dotted', 'dottedLine', 'dottedCross', 'dottedOpen', 'other'];

/** 線の太さと、点線にするかと、先の形。 */
export function lineStyle(kind: EdgeKind): {
  readonly width: number;
  readonly dash: boolean;
  readonly head: HeadShape | null;
} {
  return {
    width: kind === 'thick' || kind === 'thickLine' ? 4 : 2,
    dash: DASHED.includes(kind),
    head: HEADS[kind],
  };
}

// @trace SPEC-VIEW-008
/** 折れ線の長さの、ちょうど半分の点。 */
export function middleOf(points: readonly Point[]): Point {
  const segments = points.slice(1).flatMap((to, i) => {
    const from = points[i];
    return from ? [{ from, to, length: Math.hypot(to.x - from.x, to.y - from.y) }] : [];
  });
  let rest = segments.reduce((sum, s) => sum + s.length, 0) / 2;
  for (const { from, to, length } of segments) {
    if (length > 0 && rest <= length) {
      const t = rest / length;
      return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
    }
    rest -= length;
  }
  return points[0] ?? { x: 0, y: 0 };
}
