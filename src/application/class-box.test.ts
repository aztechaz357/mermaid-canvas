import { describe, expect, it } from 'vitest';
import { classRows } from './class-box.ts';

const NOWHERE = { start: 0, end: 0 };
const member = (text: string) =>
  ({ id: text, text, look: 'normal', written: text, range: NOWHERE, statement: null }) as const;
const empty = { annotation: '', type: '', attributes: [], methods: [] };

// @verifies SPEC-CLASS-001
describe('UT-CLBOX クラスの箱の中の並び', () => {
  it('種類・名前・属性・操作を上から並べ、間を線で区切る', () => {
    const { rows, dividers, height } = classRows('犬', {
      annotation: 'interface',
      type: 'T',
      attributes: [member('+a'), member('+b')],
      methods: [member('+c()')],
    });
    expect(rows.map((r) => [r.text, r.align, r.look])).toEqual([
      ['«interface»', 'middle', 'normal'],
      ['犬<T>', 'middle', 'bold'],
      ['+a', 'start', 'normal'],
      ['+b', 'start', 'normal'],
      ['+c()', 'start', 'normal'],
    ]);
    const marks = [...rows.map((r) => r.y), ...dividers, height];
    expect(new Set(marks).size).toBe(marks.length);
    const [first = 0, second = 0] = dividers;
    const at = (text: string) => rows.find((r) => r.text === text)?.y ?? Number.NaN;
    expect(at('犬<T>')).toBeLessThan(first);
    expect(at('+a')).toBeGreaterThan(first);
    expect(at('+b')).toBeLessThan(second);
    expect(at('+c()')).toBeGreaterThan(second);
    expect(at('+c()')).toBeLessThan(height);
  });

  it('属性も操作もなくても、区切りの線を出す', () => {
    const { dividers, height } = classRows('A', empty);
    expect(dividers).toHaveLength(2);
    expect(dividers[1]).toBeLessThan(height);
  });

  it('改行のある名前は、行の分だけ高くする', () => {
    expect(classRows('A\nB', empty).rows.map((r) => r.text)).toEqual(['A', 'B']);
    expect(classRows('A\nB', empty).height).toBeGreaterThan(classRows('A', empty).height);
  });
});
