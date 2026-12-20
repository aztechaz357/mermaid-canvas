import type { Frame } from './graph.ts';

/** 外側の枠が先に来るように並べる。同じ枠の中では、もとの順のまま。 */
export function outerFirst(frames: readonly Frame[]): Frame[] {
  const inside = Map.groupBy(frames, (f) => f.parent);
  const walk = (parent: string | null): Frame[] =>
    (inside.get(parent) ?? []).flatMap((f) => [f, ...walk(f.id)]);
  return walk(null);
}
