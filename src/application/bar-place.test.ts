import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { placeBar } from './bar-place.ts';

const box = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });
const area = box(0, 40, 800, 560);
const bar = { width: 200, height: 100 };

// @verifies SPEC-VIEW-033
describe('UT-BAR 選んだものへの操作の欄を置く場所を決める', () => {
  it('まわりが空いていれば、すぐ上の中央に置く', () => {
    expect(placeBar(box(300, 300, 100, 50), [], bar, area)).toEqual({ x: 250, y: 188 });
  });

  it('上にほかの要素があれば、空いている横に置く', () => {
    const above = box(300, 200, 100, 50);
    expect(placeBar(box(300, 300, 100, 50), [above], bar, area)).toEqual({ x: 412, y: 275 });
  });

  it('まわりがふさがっていれば、少し離れた空いている所に置く', () => {
    const anchor = box(380, 300, 40, 20);
    const around = [box(250, 240, 300, 40), box(250, 340, 300, 40)];
    const at = placeBar(
      anchor,
      [...around, box(200, 290, 100, 40), box(500, 290, 100, 40)],
      bar,
      area,
    );
    expect(at).toEqual({ x: 300, y: 128 });
  });

  it('上に入らなければ、選んだものを覆わない側に置く', () => {
    const at = placeBar(box(0, 40, 800, 50), [], bar, area);
    expect(at).toEqual({ x: 300, y: 102 });
  });

  it('どこにあっても、図の欄からはみ出さない', async () => {
    const any = fc.record({
      x: fc.integer({ min: -2000, max: 2000 }),
      y: fc.integer({ min: -2000, max: 2000 }),
      width: fc.integer({ min: 0, max: 1500 }),
      height: fc.integer({ min: 0, max: 1500 }),
    });
    await fc.assert(
      fc.property(any, fc.array(any, { maxLength: 5 }), (anchor, others) => {
        const at = placeBar(anchor, others, bar, area);
        expect(at.x).toBeGreaterThanOrEqual(area.x);
        expect(at.y).toBeGreaterThanOrEqual(area.y);
        expect(at.x + bar.width).toBeLessThanOrEqual(area.x + area.width);
        expect(at.y + bar.height).toBeLessThanOrEqual(area.y + area.height);
      }),
    );
  });

  it('図の欄が狭ければ、下の端の中央に置く', () => {
    const narrow = box(0, 40, 400, 560);
    expect(placeBar(box(100, 300, 100, 50), [], bar, narrow)).toEqual({ x: 100, y: 492 });
  });
});
