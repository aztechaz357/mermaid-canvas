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

// 画面の配色（app.css の `.shape`）と同じもの
export const NODE_FILL = '#f0f1fe';
export const NODE_STROKE = '#6a6fdc';

// @trace SPEC-VIEW-052
/** どの図の箱も、標準の色を使い、本文で指定した色だけを重ねる。順番や種類では色を変えない。 */
export const boxColors = ({ fill = NODE_FILL, stroke = NODE_STROKE }: Paint = {}) => ({
  fill,
  stroke,
});

// @trace SPEC-VIEW-016
/** 枠の見た目。本文で指定した色を、標準の色に重ねる。後ろの四角から並べる。 */
export function frameRects(kind: Frame['kind'], frame: FrameBox, paint: Paint = {}): FrameRect[] {
  const { x, y, width, height, title } = frame;
  const box = { x, y, width, height };
  if (kind === 'region') {
    const style = { fill: 'none', stroke: NODE_STROKE, strokeWidth: 1, radius: 0, dash: true };
    return [{ ...box, ...style }];
  }
  if (kind === 'c4')
    return [
      {
        ...box,
        fill: paint.fill ?? '#f6f9ff',
        stroke: paint.stroke ?? '#46658a',
        strokeWidth: 1.5,
        radius: 8,
        dash: true,
      },
    ];
  if (kind === 'state') {
    const { fill, stroke } = boxColors(paint);
    const outer = { stroke, strokeWidth: 2, dash: false };
    // 題の帯の下を白くする
    const strip = title ? title.y + title.height + 4 - y : 0;
    return [
      { ...box, ...outer, fill, radius: 12 },
      {
        ...box,
        ...outer,
        y: y + strip,
        height: height - strip,
        fill: paint.fill ?? '#fff',
        radius: 0,
      },
    ];
  }
  const { fill = '#f9f9fb', stroke = '#d4d4de' } = paint;
  const look = { fill, stroke, strokeWidth: 1, radius: 0, dash: false };
  // @trace SPEC-SWIMLANE-001
  return [{ ...box, ...look }, ...(frame.band ? [{ ...frame.band, ...look }] : [])];
}
