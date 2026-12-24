import { lineEndAt } from './append-line.ts';
import type { C4Boundary, C4Details, FlowGraph } from './graph.ts';
import { encodeLabel, normalizeLabel } from './label.ts';
import type { EditPlan, GraphOperation } from './plan-edit.ts';
import { type Text, text } from './text.ts';
import { eolOf, indentAt, removeLines, type TextEdit } from './text-edit.ts';

/** 図から選べる境界の種類。本文に書く言葉 */
export const C4_BOUNDARIES = [
  'Boundary',
  'Enterprise_Boundary',
  'System_Boundary',
  'Container_Boundary',
] as const;
export type C4BoundaryMacro = (typeof C4_BOUNDARIES)[number];
export const isBoundaryMacro = (macro: string): macro is C4BoundaryMacro =>
  C4_BOUNDARIES.some((m) => m === macro);

export type C4BoundaryOperation = {
  readonly kind: 'setC4Boundary';
  readonly frameId: string;
  readonly macro: C4BoundaryMacro;
};
type Wrap = Extract<GraphOperation, { kind: 'wrapNodes' }>;

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });

const MISSING = text('This is not in the code', '本文にありません');
const EMPTY = text('Enter a name for the boundary', '境界の名前を入れてください');
const TWICE = text(
  'This boundary is defined in two places. Change it in the code',
  '2 か所で定義した境界は、コードで変えてください',
);
const IN_CODE = text(
  'Change the first line of this boundary in the code',
  'この境界の 1 行目は、コードで変えてください',
);

function wrap(source: string, graph: FlowGraph, details: C4Details, op: Wrap): EditPlan {
  const { nodeIds, frameId } = op;
  const title = normalizeLabel(op.title);
  if (title === '') return refuse(EMPTY);
  if (
    graph.nodes.some((n) => n.id === frameId) ||
    details.boundaries.some((b) => b.alias === frameId) ||
    details.references.includes(frameId)
  )
    return refuse(
      text(`The alias ${frameId} is already used`, `別名 ${frameId} は、もう使われています`),
    );
  const items = graph.nodes.flatMap((n) => (nodeIds.includes(n.id) && n.c4 ? [n.c4.range] : []));
  items.sort((a, b) => a.start - b.start);
  const [first, last] = [items[0], items.at(-1)];
  if (!first || !last || items.length < nodeIds.length) return refuse(MISSING);
  if (nodeIds.some((id) => details.duplicates.includes(id)))
    return refuse(
      text(
        'An element with a duplicate definition cannot be wrapped. Check the code',
        '定義が重複した要素は囲めません。コードで確認してください',
      ),
    );
  const parents = new Set(nodeIds.map((id) => graph.frames.find((f) => f.nodeIds.includes(id))));
  if (parents.size > 1)
    return refuse(
      text(
        'Only elements in the same boundary can be wrapped together',
        '一緒に囲めるのは、同じ境界にある要素だけです',
      ),
    );

  const eol = eolOf(source);
  const indent = indentAt(source, first.start);
  const step = indent.includes('\t') ? '\t' : '  ';
  const lineStart = first.start - indent.length;
  const header = `${indent}System_Boundary(${frameId}, ${encodeLabel(title, true)}) {${eol}`;
  const footer = `${eol}${indent}}`;
  const isApart = details.statements.some(
    (s) => s.start > first.start && s.start < last.start && !items.some((r) => r.start === s.start),
  );
  if (!isApart) {
    // 間のコメントや空行ごと囲む
    const end = lineEndAt(source, last.end);
    const inside = source.slice(lineStart, end);
    return accept(
      { range: { start: lineStart, end: lineStart }, insert: header + step },
      ...[...inside.matchAll(/(?<=\n)(?=[^\r\n])/g)].map(({ index }): TextEdit => {
        const at = lineStart + index;
        return { range: { start: at, end: at }, insert: step };
      }),
      { range: { start: end, end }, insert: footer },
    );
  }
  const lines = items.map((r) => ({ start: r.start, end: lineEndAt(source, r.end) }));
  const moved = lines.map((r) => indent + step + source.slice(r.start, r.end));
  const [head, ...rest] = lines;
  return accept(
    {
      range: { start: lineStart, end: head?.end ?? lineStart },
      insert: header + moved.join(eol) + footer,
    },
    ...rest.map(({ start, end }): TextEdit => {
      const before = /\r?\n[ \t]*$/.exec(source.slice(0, start));
      return { range: { start: before?.index ?? start, end }, insert: '' };
    }),
  );
}

function unwrap(source: string, details: C4Details, boundary: C4Boundary, title: string): EditPlan {
  const { header, range, usedAt } = boundary;
  if (usedAt) {
    const line = source.slice(0, usedAt.start).split('\n').length;
    return refuse(
      text(
        `The boundary "${title}" is used on line ${line}. Change that line in the code first`,
        `境界「${title}」は、${line} 行目で使われています。先にコードでその行を直してください`,
      ),
    );
  }
  if (!header) return refuse(IN_CODE);
  const close = { start: range.end - 1, end: range.end };
  const inner = Math.min(
    ...details.statements.map((s) => s.start).filter((at) => at > header.end && at < range.end),
  );
  const depth = Number.isFinite(inner)
    ? indentAt(source, inner).length - indentAt(source, header.start).length
    : 0;
  const body = { start: header.end, end: close.start };
  return accept(...removeLines(source, [header, close], body, Math.max(0, depth)));
}

// @trace SPEC-C4-009 SPEC-C4-010
/** 境界で囲む、名前と種類を変える、境界だけを外す。 */
export function planC4Boundary(
  source: string,
  graph: FlowGraph,
  details: C4Details,
  op:
    | Wrap
    | C4BoundaryOperation
    | Extract<GraphOperation, { kind: 'relabelFrame' | 'removeFrame' }>,
): EditPlan {
  if (op.kind === 'wrapNodes') return wrap(source, graph, details, op);
  const title = graph.frames.find((f) => f.id === op.frameId)?.title;
  const boundary = details.boundaries.find((b) => b.id === op.frameId);
  if (!boundary || title === undefined) return refuse(MISSING);
  if (boundary.locked) return refuse(TWICE);
  if (op.kind === 'removeFrame') return unwrap(source, details, boundary, title);
  const { label, range, macro } = boundary;
  if (op.kind === 'relabelFrame') {
    if (label.kind === 'locked') return refuse(label.reason);
    const name = normalizeLabel(op.label);
    if (name === '') return refuse(EMPTY);
    if (label.kind === 'absent')
      return accept({
        range: { start: label.insertAt, end: label.insertAt },
        insert: `, ${encodeLabel(name, true)}`,
      });
    if (name === title) return accept();
    return accept({
      range: label.range,
      insert: encodeLabel(name, source[label.range.start] === '"'),
    });
  }
  if (!isBoundaryMacro(macro))
    return refuse(
      text(
        `${macro} takes other arguments than a boundary. Change it in the code`,
        `${macro} は境界と引数が違うので、コードで変えてください`,
      ),
    );
  // 名前を省くと、種類の言葉が名前の代わりに出る
  if (label.kind === 'absent')
    return refuse(text('Name the boundary first', '先に境界の名前を付けてください'));
  if (macro === op.macro) return accept();
  const { start } = range;
  return accept({ range: { start, end: start + macro.length }, insert: op.macro });
}
