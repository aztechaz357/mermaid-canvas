import type { Frame, Paint } from '../domain/graph.ts';
import type { Box, FrameBox } from './layout-engine.ts';

/** 枠を描く四角。 */
export type FrameRect = Box & {
  readonly fill: string;
  readonly stroke: string;
  readonly strokeWidth: number;
  readonly radius: number;
  readonly dash: boolean;
};

// Mermaid の標準の配色で、枠の順番ごとに決まる色
const FILLS =
  '#fdf4ff #f0fdfa #fff7ed #ecfeff #f0fdf4 #f5f3ff #fef2f2 #fefce8 #eef2ff #f7fee7 #f0f9ff #fff1f2';
const STROKES =
  '#e879f9 #2dd4bf #fb923c #22d3ee #4ade80 #a78bfa #f87171 #facc15 #818cf8 #a3e635 #38bdf8 #fb7185';
const PALETTE = FILLS.split(' ').map((fill, i) => ({
  fill,
  stroke: STROKES.split(' ')[i] ?? fill,
}));

// @trace SPEC-CLASS-001 SPEC-SEQ-014
/** クラス、エンティティ、シーケンス図の参加者に、本文に現れた順で色を割り当てる。 */
export const paletteColors = (index: number) =>
  PALETTE[index % PALETTE.length] ?? { fill: NODE_FILL, stroke: NODE_STROKE };

export const NODE_FILL = '#f0f1fe';
export const NODE_STROKE = '#6a6fdc';

// @trace SPEC-VIEW-016
/** 枠の見た目。`index` は、外側から数えた順番。後ろの四角から並べる。 */
export function frameRects(
  kind: Frame['kind'],
  index: number,
  frame: FrameBox,
  paint: Paint = {},
): FrameRect[] {
  const { x, y, width, height, title } = frame;
  const box = { x, y, width, height };
  if (kind === 'region') {
    const style = { fill: 'none', stroke: NODE_STROKE, strokeWidth: 1, radius: 0, dash: true };
    return [{ ...box, ...style }];
  }
  if (kind === 'c4')
    return [
      { ...box, fill: '#f6f9ff', stroke: '#46658a', strokeWidth: 1.5, radius: 8, dash: true },
    ];
  if (kind === 'namespace') {
    const style = { fill: '#f9f9fb', stroke: '#d4d4de', strokeWidth: 1, radius: 0, dash: false };
    return [{ ...box, ...style }];
  }
  if (kind === 'state') {
    const outer = { stroke: NODE_STROKE, strokeWidth: 2, dash: false };
    // 題の帯の下を白くする
    const strip = title ? title.y + title.height + 4 - y : 0;
    return [
      { ...box, ...outer, fill: NODE_FILL, radius: 12 },
      { ...box, ...outer, y: y + strip, height: height - strip, fill: '#fff', radius: 0 },
    ];
  }
  const standard = PALETTE[index % PALETTE.length] ?? { fill: '#fff', stroke: '#000' };
  const { fill, stroke } = { ...standard, ...paint };
  const look = { fill, stroke, strokeWidth: 1, radius: 0, dash: false };
  // @trace SPEC-SWIMLANE-001
  return [{ ...box, ...look }, ...(frame.band ? [{ ...frame.band, ...look }] : [])];
}
