import type { FlowGraph } from './graph.ts';
import { eolOf, indentAt, type TextEdit } from './text-edit.ts';

/** その位置の行の終わり。改行は含まない。 */
export function lineEndAt(source: string, at: number): number {
  return at + (/\r?\n|$/.exec(source.slice(at))?.index ?? 0);
}

/**
 * 最後の文の次に、1 行ずつ足す。途中に挟むと、`linkStyle 0` のように順番で決まる指定がずれるため、
 * いつも最後に足す。見出しがなければ `null`。
 */
export function appendLine(
  source: string,
  graph: FlowGraph,
  ...statements: readonly string[]
): TextEdit | null {
  const last = graph.lastStatement ?? graph.header;
  if (!last) return null;
  const indent = indentAt(source, last.start);
  const at = lineEndAt(source, last.end);
  const start = eolOf(source) + indent + (graph.lastStatement ? '' : '  ');
  const insert = statements.map((s) => start + s).join('');
  return { range: { start: at, end: at }, insert };
}
