import type { Point } from '../domain/graph.ts';
import type { Box, Size } from './layout-engine.ts';

/** 選んだものとの間。ノードの縁の、線を引く点を覆わない幅にする */
const GAP = 12;
/** 図の欄の端との間 */
const MARGIN = 8;
/** 図の欄がこれより狭ければ、近くに置くと図をほとんど覆うので、下の端に置く */
const NARROW = 520;
/** これだけ離れるのは、要素を 1 つ隠すのと同じくらい困る */
const FAR = 300;
/** 離れた所を探すときに、よける相手の数。図が大きくても、動かすたびに調べられるようにする */
const MAX_AVOIDED = 24;
/** 選んだものを覆うのは、ほかの要素を覆うよりずっと悪い */
const OWN_WEIGHT = 20;

/** 覆いたくないもの。`isOwn` は、選んだものと一緒に使うもの */
export type Obstacle = Box & { readonly isOwn?: boolean };

export const isNarrow = (width: number): boolean => width < NARROW;

const overlap = (a: Box, b: Box): number =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

/** 覆われる割合。小さい文字も、大きなノードも、隠れて困るのは同じなので、面積では比べない */
const covered = (bar: Box, b: Box): number => overlap(bar, b) / Math.max(1, b.width * b.height);

/** `at` を、図の欄からはみ出さない所へずらす。 */
export function keepInside(at: Point, bar: Size, area: Box): Point {
  const fit = (v: number, from: number, length: number, size: number) =>
    Math.max(from + MARGIN, Math.min(v, from + length - size - MARGIN));
  return {
    x: fit(at.x, area.x, area.width, bar.width),
    y: fit(at.y, area.y, area.height, bar.height),
  };
}

// @trace SPEC-VIEW-033
/**
 * 選んだものへの操作の欄の、左上の位置。上・右・左・下と、その先のほかの要素の外側から、
 * 要素をなるべく隠さず、近い所を選ぶ。どれも画面の座標で、`area` は図の欄のうち、上の欄を除いた所。
 */
export function placeBar(anchor: Box, others: readonly Obstacle[], bar: Size, area: Box): Point {
  if (isNarrow(area.width)) {
    const x = area.x + (area.width - bar.width) / 2;
    return keepInside({ x, y: area.y + area.height }, bar, area);
  }
  const x = anchor.x + (anchor.width - bar.width) / 2;
  const y = anchor.y + (anchor.height - bar.height) / 2;
  const distance = (b: Box) =>
    Math.hypot(
      Math.max(0, anchor.x - b.x - b.width, b.x - anchor.x - anchor.width),
      Math.max(0, anchor.y - b.y - b.height, b.y - anchor.y - anchor.height),
    );
  const near = others.toSorted((a, b) => distance(a) - distance(b)).slice(0, MAX_AVOIDED);
  const kept: readonly Obstacle[] = [{ ...anchor, isOwn: true }, ...others];
  let best: { readonly at: Point; readonly cost: number } | null = null;
  for (const b of [anchor, ...near]) {
    for (const side of [
      { x, y: b.y - bar.height - GAP },
      { x: b.x + b.width + GAP, y },
      { x: b.x - bar.width - GAP, y },
      { x, y: b.y + b.height + GAP },
    ]) {
      const at = keepInside(side, bar, area);
      const placed = { ...at, ...bar };
      const cost = kept.reduce(
        (sum, o) => sum + covered(placed, o) * (o.isOwn ? OWN_WEIGHT : 1),
        distance(placed) / FAR,
      );
      if (!best || cost < best.cost) best = { at, cost };
    }
  }
  return best?.at ?? keepInside({ x, y }, bar, area);
}
