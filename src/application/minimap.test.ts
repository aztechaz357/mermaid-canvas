import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { minimapArea, minimapPoint, seenArea } from './minimap.ts';

const size = { width: 200, height: 150 };
const box = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });

// @verifies SPEC-VIEW-028 SPEC-VIEW-029
describe('UT-MINIMAP ミニマップに出す範囲と、押した場所を決める', () => {
  it('移動と拡大率から、画面に見えている範囲を求める', () => {
    expect(seenArea([0, 0, 1], size)).toEqual(box(0, 0, 200, 150));
    expect(seenArea([-100, 50, 2], size)).toEqual(box(50, -25, 100, 75));
  });

  it('図のすべてと見えている範囲を、縦横比を変えずに収める', async () => {
    const area = fc.record({
      x: fc.integer({ min: -5000, max: 5000 }),
      y: fc.integer({ min: -5000, max: 5000 }),
      width: fc.integer({ min: 0, max: 9000 }),
      height: fc.integer({ min: 0, max: 9000 }),
    });
    await fc.assert(
      fc.property(fc.array(area, { maxLength: 6 }), area, (boxes, seen) => {
        const shown = minimapArea(boxes, seen, size);
        expect(shown.width / shown.height).toBeCloseTo(size.width / size.height);
        for (const b of [...boxes, seen]) {
          expect(shown.x).toBeLessThan(b.x);
          expect(shown.y).toBeLessThan(b.y);
          expect(shown.x + shown.width).toBeGreaterThan(b.x + b.width);
          expect(shown.y + shown.height).toBeGreaterThan(b.y + b.height);
        }
      }),
    );
  });

  it('ミニマップの中の場所を、図の中の場所に直す', () => {
    const map = box(10, 20, 200, 100);
    expect(minimapPoint({ x: 10, y: 20 }, map, box(-400, 0, 800, 400))).toEqual({ x: -400, y: 0 });
    expect(minimapPoint({ x: 110, y: 95 }, map, box(-400, 0, 800, 400))).toEqual({ x: 0, y: 300 });
  });

  it('外まで引いても、ミニマップの端で止める', () => {
    const map = box(10, 20, 200, 100);
    expect(minimapPoint({ x: 900, y: -50 }, map, box(0, 0, 800, 400))).toEqual({ x: 800, y: 0 });
  });
});
