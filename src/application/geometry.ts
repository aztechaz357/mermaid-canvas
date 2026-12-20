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
      : isRound(shape)
        ? Math.hypot(across, down)
        : Math.max(across, down);
  if (distance === 0) return center;
  return { x: center.x + dx / distance, y: center.y + dy / distance };
}

const isRound = (shape: NodeShape) => shape === 'circle' || shape === 'start' || shape === 'end';

// @trace SPEC-VIEW-007
/** 外枠の辺の上の点 `at` から、まっすぐ中へ進んで、形の縁に着くまでの長さ。 */
export function edgeInset(
  box: Box,
  shape: NodeShape,
  side: 'vertical' | 'horizontal',
  at: Point,
): number {
  const center = centerOf(box);
  const [off, along, deep] =
    side === 'vertical'
      ? [Math.abs(at.x - center.x), box.width / 2, box.height / 2]
      : [Math.abs(at.y - center.y), box.height / 2, box.width / 2];
  const ratio = Math.min(1, off / along);
  const arc = 1 - Math.sqrt(1 - ratio * ratio);
  if (shape === 'diamond') return deep * ratio;
  if (isRound(shape)) return deep * arc;
  if (shape === 'cylinder' && side === 'vertical') return CYLINDER_RIM * arc;
  return 0;
}

/** 人の絵の高さ。名前はその下に書く。 */
export const ACTOR_HEIGHT = 34;

// @trace SPEC-SEQ-002
/** 箱の上の端に描く、人の絵。 */
export function actorPath({ x, y, width }: Box): string {
  const cx = x + width / 2;
  const head = `M${cx - 5},${y + 6} a5,5 0 1 1 10,0 a5,5 0 1 1 -10,0`;
  const body = `M${cx},${y + 11} V${y + 22} M${cx - 9},${y + 15} H${cx + 9}`;
  const legs = `M${cx},${y + 22} L${cx - 7},${y + 32} M${cx},${y + 22} L${cx + 7},${y + 32}`;
  return `${head} ${body} ${legs}`;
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
