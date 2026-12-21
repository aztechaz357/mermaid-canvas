import type { EntityAttribute } from '../domain/graph.ts';
import { LINE_HEIGHT } from './text-lines.ts';

/** 表の枠と、中の文字との間 */
export const ENTITY_PADDING = 8;
/** 名前の上下の余白 */
const TITLE_PADDING = 10;
const ROW_HEIGHT = LINE_HEIGHT + 8;

export type EntityColumn = keyof EntityAttribute;
const COLUMNS: readonly EntityColumn[] = ['type', 'name', 'keys', 'comment'];

/** 図に出す列。型と名前はいつも出し、キーと説明は、どれかの属性に書いてあるときだけ出す */
export function entityColumns(attributes: readonly EntityAttribute[]): EntityColumn[] {
  if (attributes.length === 0) return [];
  return COLUMNS.filter((c) => c === 'type' || c === 'name' || attributes.some((a) => a[c] !== ''));
}

/** 箱の中の文字。`y` は、箱の上の端から行の中央まで。`x` は文字の左の端 */
export type EntityCell = { readonly text: string; readonly x: number; readonly y: number };

export type EntityCells = {
  /** 名前。真ん中にそろえる */
  readonly title: readonly Omit<EntityCell, 'x'>[];
  readonly cells: readonly EntityCell[];
  /** 横の区切りの線の、箱の上の端からの距離 */
  readonly dividers: readonly number[];
  /** 列の間の縦の線の、箱の左の端からの距離 */
  readonly columnLines: readonly number[];
  readonly height: number;
};

// @trace SPEC-ER-001
/** エンティティの箱の中の、文字と線の場所。`widths` は、列ごとのいちばん長い文字の幅。 */
export function entityCells(
  label: string,
  attributes: readonly EntityAttribute[],
  widths: readonly number[],
): EntityCells {
  const lines = label.split('\n');
  const title = lines.map((text, i) => ({ text, y: TITLE_PADDING + LINE_HEIGHT * (i + 0.5) }));
  let height = TITLE_PADDING * 2 + LINE_HEIGHT * lines.length;
  const columns = entityColumns(attributes);
  const starts = columns.map((_, i) =>
    widths.slice(0, i).reduce((sum, w) => sum + w + ENTITY_PADDING * 2, 0),
  );
  const cells: EntityCell[] = [];
  const dividers: number[] = [];
  for (const attribute of attributes) {
    dividers.push(height);
    const y = height + ROW_HEIGHT / 2;
    for (const [i, column] of columns.entries())
      cells.push({ text: attribute[column], x: (starts[i] ?? 0) + ENTITY_PADDING, y });
    height += ROW_HEIGHT;
  }
  return { title, cells, dividers, columnLines: starts.slice(1), height };
}

/** 箱の幅。表が名前より狭ければ、名前に合わせる */
export function entityWidth(titleWidth: number, widths: readonly number[]): number {
  const table = widths.reduce((sum, w) => sum + w + ENTITY_PADDING * 2, 0);
  return Math.max(titleWidth + TITLE_PADDING * 4, table);
}
