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
  const distance = shape === 'diamond' ? across + down : Math.max(across, down);
  if (distance === 0) return center;
  return { x: center.x + dx / distance, y: center.y + dy / distance };
}
