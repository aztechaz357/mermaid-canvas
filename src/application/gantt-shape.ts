import { NODE_FILL, NODE_STROKE } from './frame-shape.ts';
import type { Box } from './layout-engine.ts';

export const BAND_FILLS = ['#f7f8fe', '#ffffff'] as const;
/** 目盛りの文字の大きさ。となりと重ならないように小さくする */
export const TICK_FONT = 11;
export const SHADE = '#e6e8ee';
export const GRID = '#d5d8e2';
export const TODAY = '#d92d20';
const CRIT = '#d92d20';

export type BarLook = {
  readonly fill: string;
  readonly stroke: string;
  readonly strokeWidth: number;
};

// @trace SPEC-GANTT-002
/**
 * 印に合わせた色。`crit` は枠で表し、`done`・`active` と一緒に付いても見分けられる。
 * `done` と `active` の両方があれば、Mermaid と同じく `active` の色にする
 */
export function barLook(tags: readonly string[]): BarLook {
  const isCrit = tags.includes('crit');
  const plain = isCrit ? '#ffe1de' : NODE_FILL;
  const isActive = tags.includes('active');
  const isDone = !isActive && tags.includes('done');
  const fill = isActive ? '#aeb8f8' : isDone ? '#d3d5db' : plain;
  const stroke = isCrit ? CRIT : isDone ? '#80838d' : NODE_STROKE;
  return { fill, stroke, strokeWidth: isCrit ? 3 : 2 };
}

/** 区切りの点の、ひし形の角 */
export const diamondPoints = ({ x, y, width, height }: Box) =>
  `${x + width / 2},${y} ${x + width},${y + height / 2} ${x + width / 2},${y + height} ${x},${y + height / 2}`;
