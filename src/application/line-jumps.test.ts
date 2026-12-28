import { describe, expect, it } from 'vitest';
import type { EdgeRoute, Point } from './layout-engine.ts';
import { lineJumps } from './line-jumps.ts';
import { routePath } from './route-path.ts';

const route = (points: readonly (readonly [number, number])[], smooth = false): EdgeRoute => ({
  points: points.map(([x, y]): Point => ({ x, y })),
  labelCenter: null,
  smooth,
});
const DOWN = route([
  [100, 0],
  [100, 200],
]);
const ACROSS = route([
  [0, 100],
  [200, 100],
]);
const jumpsOf = (routes: Readonly<Record<string, EdgeRoute>>) =>
  Object.fromEntries(lineJumps(new Map(Object.entries(routes))));
const pathOf = (routes: Readonly<Record<string, EdgeRoute>>, id: string) =>
  routes[id] && routePath(routes[id], false, undefined, jumpsOf(routes)[id]);

// @verifies SPEC-VIEW-044
describe('UT-JUMP 線のジャンプ', () => {
  it('横の線が、書いた順によらず、上へふくらんで縦の線を飛び越える', () => {
    const arc = 'M0,100 L94,100 A6,6 0 0 1 100,94 L100,94 A6,6 0 0 1 106,100 L200,100';
    for (const routes of [
      { DOWN, ACROSS },
      { ACROSS, DOWN },
    ]) {
      expect(pathOf(routes, 'ACROSS')).toBe(arc);
      expect(pathOf(routes, 'DOWN')).toBe('M100,0 L100,200');
    }
  });

  it('右から左へ進む線も、上へふくらむ', () => {
    const back = route([
      [200, 100],
      [0, 100],
    ]);
    expect(pathOf({ DOWN, back }, 'back')).toContain('L106,100 A6,6 0 0 0 100,94');
  });

  it('まっすぐな途中に点があっても、そこを飛び越える', () => {
    const split = route([
      [0, 100],
      [99, 100],
      [200, 100],
    ]);
    expect(jumpsOf({ DOWN, split })).toEqual(jumpsOf({ DOWN, split: ACROSS }));
  });

  it('近い線は、1 つの円弧でまとめて飛び越える', () => {
    const beside = route([
      [110, 0],
      [110, 200],
    ]);
    expect(jumpsOf({ DOWN, beside, ACROSS })).toEqual({
      ACROSS: [{ segment: 0, from: expect.closeTo(94), to: expect.closeTo(116), radius: 6 }],
    });
  });

  it('横の線の曲がり角や矢印の先に近ければ、縦の線が飛び越える', () => {
    const turning = route([
      [0, 100],
      [103, 100],
      [103, 300],
    ]);
    const ending = route([
      [0, 100],
      [110, 100],
    ]);
    for (const near of [turning, ending])
      expect(Object.keys(jumpsOf({ near, DOWN }))).toEqual(['DOWN']);
  });

  it('斜めの線と曲線も飛び越え、曲線の曲がった所では、相手が飛び越える', () => {
    const slanted = route([
      [0, 60],
      [200, 140],
    ]);
    expect(Object.keys(jumpsOf({ DOWN, slanted }))).toEqual(['slanted']);
    const curve = route(
      [
        [0, 80],
        [100, 120],
        [200, 80],
      ],
      true,
    );
    expect(Object.keys(jumpsOf({ curve, DOWN }))).toEqual(['DOWN']);
  });

  it('触れるだけの線、重なる線、離れた線は、飛び越えない', () => {
    const touching = route([
      [100, 100],
      [200, 100],
    ]);
    const parallel = route([
      [100, 50],
      [100, 150],
    ]);
    const away = route([
      [120, 100],
      [200, 100],
    ]);
    for (const other of [parallel, away]) expect(jumpsOf({ DOWN, other })).toEqual({});
    expect(jumpsOf({ DOWN, touching })).not.toHaveProperty('touching');
  });
});
