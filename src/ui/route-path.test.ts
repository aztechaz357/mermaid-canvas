import { describe, expect, it } from 'vitest';
import { routePath } from './route-path.ts';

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
