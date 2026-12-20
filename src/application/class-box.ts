import type { ClassBox, ClassMember } from '../domain/graph.ts';
import { LINE_HEIGHT } from './text-lines.ts';

/** 箱の縁と中の文字との間。Mermaid の標準の値 */
export const CLASS_PADDING = 12;

/** 箱の中の 1 行。`y` は、箱の上の端から行の中央まで */
export type ClassRow = {
  readonly text: string;
  readonly y: number;
  readonly align: 'middle' | 'start';
  readonly look: ClassMember['look'] | 'bold';
  /** 属性か操作の行なら、その ID */
  readonly member?: string;
};

export type ClassRows = {
  readonly rows: readonly ClassRow[];
  /** 区切りの線の、箱の上の端からの距離 */
  readonly dividers: readonly number[];
  readonly height: number;
};

// @trace SPEC-CLASS-001
/** クラスの箱の中の、文字と区切りの線の場所。 */
export function classRows(label: string, box: ClassBox): ClassRows {
  const { annotation, type, attributes, methods } = box;
  const rows: ClassRow[] = [];
  const dividers: number[] = [];
  let height = CLASS_PADDING;
  const add = (row: Omit<ClassRow, 'y'>) => {
    rows.push({ ...row, y: height + LINE_HEIGHT / 2 });
    height += LINE_HEIGHT;
  };
  if (annotation) add({ text: `«${annotation}»`, align: 'middle', look: 'normal' });
  const title = type ? `${label}<${type}>` : label;
  for (const text of title.split('\n')) add({ text, align: 'middle', look: 'bold' });
  height += CLASS_PADDING;

  const isEmpty = attributes.length + methods.length === 0;
  for (const members of [attributes, methods]) {
    dividers.push(height);
    height += CLASS_PADDING;
    for (const { text, look, id } of members) add({ text, align: 'start', look, member: id });
    height += isEmpty ? CLASS_PADDING / 2 : CLASS_PADDING;
  }
  return { rows, dividers, height };
}
