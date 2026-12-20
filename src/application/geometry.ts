import type { NodeShape, Point } from '../domain/graph.ts';
import type { Box } from './layout-engine.ts';

export function centerOf(box: Box): Point {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** 中心から `toward` へ向かう半直線が、ノードの辺と交わる点。 */
export function borderPoint(box: Box, shape: NodeShape, toward: Point): Point {
  const center = centerOf(box);
  const dx = toward.x - center.x;
  const dy = toward.y - center.y;
  const across = Math.abs(dx) / (box.width / 2);
  const down = Math.abs(dy) / (box.height / 2);
  const distance =
    shape === 'diamond'
      ? across + down
      : shape === 'circle' || shape === 'start' || shape === 'end'
        ? Math.hypot(across, down)
        : Math.max(across, down);
  if (distance === 0) return center;
  return { x: center.x + dx / distance, y: center.y + dy / distance };
}

/** 円柱の、上と下の丸みの高さの半分。 */
export const CYLINDER_RIM = 6;

// @trace SPEC-VIEW-015
/** 円柱の輪郭と、手前に見えるふたの線。 */
export function cylinderPath({ x, y, width, height }: Box): string {
  const [right, top, bottom] = [x + width, y + CYLINDER_RIM, y + height - CYLINDER_RIM];
  // 輪郭とふたの線を同じ回り方で描く。逆にすると、重なる所が塗られない
  const arc = `A${width / 2},${CYLINDER_RIM} 0 0`;
  return `M${x},${top} ${arc} 1 ${right},${top} V${bottom} ${arc} 1 ${x},${bottom} Z M${right},${top} ${arc} 1 ${x},${top}`;
}
