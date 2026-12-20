import type { EdgeKind } from '../domain/graph.ts';
import type { EdgeRoute, Point } from './layout-engine.ts';

const write = (p: Point) => `${p.x},${p.y}`;

const RADIUS = 5;
/** 矢印の先の三角。`gap` は、つなぐ相手との間 */
export const ARROW_HEAD = { length: 10, width: 12, gap: 4 };

/** `from` から `to` へ、`length` だけ進んだ点。半分より先へは進まない。 */
function toward(from: Point, to: Point, length: number): Point {
  const whole = Math.hypot(to.x - from.x, to.y - from.y);
  const t = whole === 0 ? 0 : Math.min(length / whole, 0.5);
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
}

// @trace SPEC-VIEW-008
/** 折れ線を、角だけを丸めた SVG の線にする。`hasHead` なら、矢印の先の分だけ手前で終える。 */
export function routePath({ points, smooth = false }: EdgeRoute, hasHead: boolean): string {
  const [first] = points;
  const last = points.at(-1);
  const beforeLast = points.at(-2);
  if (!first || !last || !beforeLast) return '';
  const parts = [`M${write(first)}`];
  for (let i = 1; i < points.length - 1; i++) {
    const [before, corner, after] = points.slice(i - 1, i + 2);
    if (!before || !corner || !after) continue;
    // となりの角と重ならないように、短いほうの半分までにする
    const half = (to: Point) => Math.hypot(to.x - corner.x, to.y - corner.y) / 2;
    const radius = smooth ? Number.POSITIVE_INFINITY : Math.min(RADIUS, half(before), half(after));
    parts.push(`L${write(toward(corner, before, radius))}`);
    parts.push(`Q${write(corner)} ${write(toward(corner, after, radius))}`);
  }
  // 先の三角と 1px 重ねて、すき間を作らない
  const { length, gap } = ARROW_HEAD;
  parts.push(`L${write(hasHead ? toward(last, beforeLast, gap + length - 1) : last)}`);
  return parts.join(' ');
}

/** 線を点線にするか、先に矢印を付けるか。 */
export function lineStyle(kind: EdgeKind): { readonly dash: boolean; readonly head: boolean } {
  return {
    dash: kind !== 'arrow' && kind !== 'line',
    head: kind !== 'line' && kind !== 'dottedLine',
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
