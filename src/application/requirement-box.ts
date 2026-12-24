import type { FlowNode, RequirementBox, RequirementField } from '../domain/graph.ts';
import { CLASS_PADDING, type ClassRow } from './class-box.ts';
import { paletteColors } from './frame-shape.ts';
import { LINE_HEIGHT } from './text-lines.ts';

/** 箱の中の 1 行。項目の行なら、その項目を持つ */
export type RequirementRow = Omit<ClassRow, 'member'> & { readonly field?: RequirementField };

/** Mermaid と同じ、種類と項目の名前 */
const KINDS: Readonly<Record<RequirementBox['kind'], string>> = {
  requirement: 'Requirement',
  functionalRequirement: 'Functional Requirement',
  interfaceRequirement: 'Interface Requirement',
  performanceRequirement: 'Performance Requirement',
  physicalRequirement: 'Physical Requirement',
  designConstraint: 'Design Constraint',
  element: 'Element',
};
const FIELDS: readonly (readonly [RequirementField, string])[] = [
  ['id', 'ID'],
  ['text', 'Text'],
  ['risk', 'Risk'],
  ['verifyMethod', 'Verification'],
  ['type', 'Type'],
  ['docRef', 'Doc Ref'],
];
const capitalize = (word: string) => word.slice(0, 1).toUpperCase() + word.slice(1);

/** 要求と要素を、色でも区別する */
export const requirementColors = ({ kind }: RequirementBox) =>
  paletteColors(kind === 'element' ? 1 : 8);

// @trace SPEC-REQUIREMENT-001
/** 要求か要素の箱の中の、文字と区切りの線の場所。 */
export function requirementRows({ label }: Pick<FlowNode, 'label'>, box: RequirementBox) {
  const rows: RequirementRow[] = [];
  const dividers: number[] = [];
  let height = CLASS_PADDING;
  const add = (row: Omit<RequirementRow, 'y'>) => {
    rows.push({ ...row, y: height + LINE_HEIGHT / 2 });
    height += LINE_HEIGHT;
  };
  add({ text: `«${KINDS[box.kind]}»`, align: 'middle', look: 'normal' });
  for (const text of label.split('\n')) add({ text, align: 'middle', look: 'bold' });
  height += CLASS_PADDING;
  const written = FIELDS.flatMap(([field, name]) => {
    const value = box.fields[field];
    if (value === undefined) return [];
    const isWord = field === 'risk' || field === 'verifyMethod';
    return [{ field, lines: `${name}: ${isWord ? capitalize(value) : value}`.split('\n') }];
  });
  if (written.length > 0) {
    dividers.push(height);
    height += CLASS_PADDING;
    for (const { field, lines } of written)
      for (const text of lines) add({ text, align: 'start', look: 'normal', field });
    height += CLASS_PADDING;
  }
  return { rows, dividers, height };
}
