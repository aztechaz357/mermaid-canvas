import type { EdgeKind } from '../domain/graph.ts';
import type { Point } from './layout-engine.ts';

const middle = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const write = (p: Point) => `${p.x},${p.y}`;

// @trace SPEC-VIEW-008
/** 折れ線の途中の点を制御点にして、角の丸い SVG の線にする。 */
export function routePath(points: readonly Point[]): string {
  const [first] = points;
  const last = points.at(-1);
  if (!first || !last) return '';
  const parts = [`M${write(first)}`];
  for (let i = 1; i < points.length - 1; i++) {
    const [before, corner, after] = points.slice(i - 1, i + 2);
    if (!before || !corner || !after) continue;
    if (i === 1) parts.push(`L${write(middle(before, corner))}`);
    parts.push(`Q${write(corner)} ${write(middle(corner, after))}`);
  }
  parts.push(`L${write(last)}`);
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
