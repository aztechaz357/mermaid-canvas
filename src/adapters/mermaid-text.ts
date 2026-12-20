import { decodeEntities } from '@mermaid-js/core/parser-kit';
import type { LabelPlace, Range } from '../domain/graph.ts';

export function copyRange({ start, end }: Range): Range {
  return { start, end };
}

/** Mermaid が返すラベルを、図に出る文字に直す。 */
export function toPlainLabel(text: string): string {
  return decodeEntities(text.replace(/<[bB][rR]\s*\/?>|\\n/g, '\n'));
}

const HTML_TAG = /<(?!br\s*\/?>)[a-z/!][^>]*>/i;

/** 書式の付いたラベルなら、書き換えない理由。 */
export function lockedLabel(isMarkdown: boolean, text: string): LabelPlace | null {
  if (isMarkdown) {
    return { kind: 'locked', reason: 'Markdown のラベルは、コードで変えてください' };
  }
  if (HTML_TAG.test(text)) {
    return { kind: 'locked', reason: 'HTML を含むラベルは、コードで変えてください' };
  }
  return null;
}
