import { describe, expect, it } from 'vitest';
import { middleOf, routePath } from './route-path.ts';

// @verifies SPEC-VIEW-008
describe('UT-PATH 折れ線を、角の丸い線にする', () => {
  const bent = [
    { x: 0, y: 0 },
    { x: 0, y: 40 },
    { x: 40, y: 40 },
  ];

  it('2 点なら直線', () => {
    expect(routePath({ points: bent.slice(0, 2), labelCenter: null }, false)).toBe('M0,0 L0,40');
  });

  it('途中の点は、角だけを丸める', () => {
    expect(routePath({ points: bent, labelCenter: null }, false)).toBe(
      'M0,0 L0,35 Q0,40 5,40 L40,40',
    );
  });

  it('短い線では、となりの角と重ならない', () => {
    const points = [...bent, { x: 40, y: 44 }, { x: 80, y: 44 }];
    expect(routePath({ points, labelCenter: null }, false)).toContain('L38,40 Q40,40 40,42');
  });

  it('滑らかな線では、途中の点を曲線の制御点にする', () => {
    expect(routePath({ points: bent, labelCenter: null, smooth: true }, false)).toBe(
      'M0,0 L0,20 Q0,40 20,40 L40,40',
    );
  });

  it('矢印の先を付ける線は、先の分だけ短くする', () => {
    expect(routePath({ points: bent, labelCenter: null }, true)).toBe(
      'M0,0 L0,35 Q0,40 5,40 L27,40',
    );
    const short = [bent[0], { x: 0, y: 6 }].filter((p) => p !== undefined);
    expect(routePath({ points: short, labelCenter: null }, true)).toBe('M0,0 L0,3');
  });

  it('点がなければ空', () => {
    expect(routePath({ points: [], labelCenter: null }, true)).toBe('');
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
