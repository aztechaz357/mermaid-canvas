import type { Point } from '../domain/graph.ts';
import type { Box, Size } from './layout-engine.ts';

/** 端のものが縁に付かないように、足す余白の割合 */
const MARGIN = 0.05;

// @trace SPEC-VIEW-028
/** 図の移動と拡大率 `[x, y, 倍率]` から、画面に見えている範囲を求める。 */
export function seenArea(
  [x, y, zoom]: readonly [number, number, number],
  { width, height }: Size,
): Box {
  // 0 から引いて、-0 にならないようにする
  return { x: 0 - x / zoom, y: 0 - y / zoom, width: width / zoom, height: height / zoom };
}

// @trace SPEC-VIEW-028
/** 図のすべてと見えている範囲を収め、ミニマップと同じ縦横比にした範囲。 */
export function minimapArea(boxes: readonly Box[], seen: Box, size: Size): Box {
  let [left, top, right, bottom] = [seen.x, seen.y, seen.x + seen.width, seen.y + seen.height];
  for (const { x, y, width, height } of boxes) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x + width);
    bottom = Math.max(bottom, y + height);
  }
  const scale = Math.max((right - left) / size.width, (bottom - top) / size.height, 0.01);
  const width = size.width * scale * (1 + MARGIN * 2);
  const height = size.height * scale * (1 + MARGIN * 2);
  return { x: (left + right - width) / 2, y: (top + bottom - height) / 2, width, height };
}

// @trace SPEC-VIEW-029
/** 画面での場所を、図の中の場所に直す。`map` は画面でのミニマップの場所。 */
export function minimapPoint(at: Point, map: Box, area: Box): Point {
  const ratio = (value: number, start: number, length: number) =>
    Math.min(1, Math.max(0, (value - start) / length));
  return {
    x: area.x + ratio(at.x, map.x, map.width) * area.width,
    y: area.y + ratio(at.y, map.y, map.height) * area.height,
  };
}
