import type { Point } from '../domain/graph.ts';

export const LINE_HEIGHT = 20;

export type TextLine = Point & { readonly text: string };

/** 中央そろえの文字の、各行の中央と、文字の下端の線。 */
export function textLines(text: string, center: Point, fontSize: number): TextLine[] {
  const lines = text.split('\n');
  const first = center.y - ((lines.length - 1) / 2) * LINE_HEIGHT + fontSize * 0.35;
  return lines.map((line, i) => ({ text: line, x: center.x, y: first + i * LINE_HEIGHT }));
}
