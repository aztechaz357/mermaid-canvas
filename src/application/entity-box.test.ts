import { describe, expect, it } from 'vitest';
import { ENTITY_PADDING, entityCells, entityColumns } from './entity-box.ts';

const attribute = (type: string, name: string, keys = '', comment = '') => ({
  type,
  name,
  keys,
  comment,
});

// @verifies SPEC-ER-001
describe('UT-ERBOX エンティティの箱の中の並び', () => {
  it('書かれている列だけを、型・名前・キー・説明の順に並べる', () => {
    expect(entityColumns([attribute('int', 'id', 'PK')])).toEqual(['type', 'name', 'keys']);
    expect(entityColumns([attribute('int', 'id', '', '番号')])).toEqual([
      'type',
      'name',
      'comment',
    ]);
    expect(entityColumns([])).toEqual([]);
  });

  it('名前の下に、属性を 1 行ずつ、列の幅をそろえて並べる', () => {
    const attributes = [attribute('int', 'id', 'PK'), attribute('string', 'name')];
    const { title, cells, dividers, columnLines, height } = entityCells(
      '客',
      attributes,
      [30, 40, 20],
    );
    expect(title.map((t) => t.text)).toEqual(['客']);
    expect(cells.map((c) => c.text)).toEqual(['int', 'id', 'PK', 'string', 'name', '']);
    const [type, name, keys] = cells;
    expect(name?.x).toBe((type?.x ?? 0) + 30 + ENTITY_PADDING * 2);
    expect(keys?.x).toBe((name?.x ?? 0) + 40 + ENTITY_PADDING * 2);
    expect(columnLines).toEqual([30 + ENTITY_PADDING * 2, 30 + 40 + ENTITY_PADDING * 4]);
    // 行は名前より下で、行ごとに区切る
    const [first = 0] = dividers;
    expect(title[0]?.y).toBeLessThan(first);
    expect(cells.every((c) => c.y > first && c.y < height)).toBe(true);
    expect(cells[3]?.y).toBeGreaterThan(cells[0]?.y ?? 0);
    expect(dividers).toHaveLength(2);
  });

  it('属性がなければ、名前だけの箱にする', () => {
    const { title, cells, dividers, columnLines, height } = entityCells('a\nb', [], []);
    expect(title.map((t) => t.text)).toEqual(['a', 'b']);
    expect([cells, dividers, columnLines]).toEqual([[], [], []]);
    expect(height).toBeGreaterThan(title[1]?.y ?? 0);
  });
});
