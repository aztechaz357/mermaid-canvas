import type { Point } from '../application/layout-engine.ts';

const middle = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const write = (p: Point) => `${p.x},${p.y}`;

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
