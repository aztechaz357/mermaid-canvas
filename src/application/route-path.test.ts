import { describe, expect, it } from 'vitest';
import { middleOf, routePath } from './route-path.ts';

// @verifies SPEC-VIEW-008
describe('UT-PATH 折れ線を、角の丸い線にする', () => {
  it('2 点なら直線', () => {
    expect(
      routePath([
        { x: 0, y: 0 },
        { x: 0, y: 10 },
      ]),
    ).toBe('M0,0 L0,10');
  });

  it('途中の点は、曲線の制御点になる', () => {
    expect(
      routePath([
        { x: 0, y: 0 },
        { x: 0, y: 10 },
        { x: 10, y: 10 },
      ]),
    ).toBe('M0,0 L0,5 Q0,10 5,10 L10,10');
  });

  it('点がなければ空', () => {
    expect(routePath([])).toBe('');
  });
});

// @verifies SPEC-VIEW-008
describe('UT-MIDDLE 線の中ほど', () => {
  it('長さの半分の点を返す', () => {
    expect(
      middleOf([
        { x: 0, y: 0 },
        { x: 0, y: 10 },
        { x: 30, y: 10 },
      ]),
    ).toEqual({ x: 10, y: 10 });
  });

  it('長さがなくても失敗しない', () => {
    const p = { x: 3, y: 4 };
    expect(middleOf([p, p])).toEqual(p);
    expect(middleOf([])).toEqual({ x: 0, y: 0 });
  });
});
