import { decodeEntities } from '@mermaid-js/core/parser-kit';
import type { FramePlace, LabelPlace, Range, TextPlace } from '../domain/graph.ts';
import { normalizeLabel } from '../domain/label.ts';
import { text } from '../domain/text.ts';

export function copyRange({ start, end }: Range): Range {
  return { start, end };
}

/** 枠の始まりと終わりの場所。書き方が思ったものと違えば `null` */
export function framePlace(
  source: string,
  range: Range,
  open: RegExp,
  closing: string,
  children: readonly { readonly type: string; readonly range: Range }[],
): Omit<FramePlace, 'title'> | null {
  const written = source.slice(range.start, range.end);
  const header = open.exec(written)?.[0].trimEnd();
  if (header === undefined || !written.endsWith(closing)) return null;
  const last = children.at(-1);
  return {
    header: { start: range.start, end: range.start + header.length },
    close: { start: range.end - closing.length, end: range.end },
    directions: children.filter((c) => c.type === 'Direction').map((c) => copyRange(c.range)),
    last: last ? copyRange(last.range) : null,
  };
}

/** Mermaid が返すラベルを、図に出る文字に直す。 */
export function toPlainLabel(written: string): string {
  return decodeEntities(written.replace(/<[bB][rR]\s*\/?>|\\n/g, '\n'));
}

/** メモの文字。行の前後の空白と空の行は、Mermaid が除く。 */
export const toNoteLabel = (written: string) =>
  normalizeLabel(toPlainLabel(written.replace(/\n\s*\n/g, '\n')));

/** 書式の付いたメモなら、書き換えない理由。 */
export function lockedNote(isMarkdown: boolean, label: string): TextPlace | null {
  const place = lockedLabel(isMarkdown, label);
  return place?.kind === 'locked' ? place : null;
}

const HTML_TAG = /<(?!br\s*\/?>)[a-z/!][^>]*>/i;

/** 書式の付いたラベルなら、書き換えない理由。 */
export function lockedLabel(isMarkdown: boolean, label: string): LabelPlace | null {
  if (isMarkdown) {
    return {
      kind: 'locked',
      reason: text(
        'Change Markdown labels in the code',
        'Markdown のラベルは、コードで変えてください',
      ),
    };
  }
  if (HTML_TAG.test(label)) {
    return {
      kind: 'locked',
      reason: text(
        'Change labels that contain HTML in the code',
        'HTML を含むラベルは、コードで変えてください',
      ),
    };
  }
  return null;
}
