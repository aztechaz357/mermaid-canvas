import { appendLine } from './append-line.ts';
import type { BlockDetails, FlowGraph, Range } from './graph.ts';
import { BRACKETS, encodeLabel, normalizeLabel } from './label.ts';
import type { EditPlan, GraphOperation } from './plan-edit.ts';
import { text } from './text.ts';
import { eolOf, indentAt, type TextEdit, wholeLine } from './text-edit.ts';

export type BlockOperation =
  | { readonly kind: 'moveBlock'; readonly nodeId: string; readonly by: -1 | 1 }
  | { readonly kind: 'resizeBlock'; readonly nodeId: string; readonly width: number }
  | { readonly kind: 'setColumns'; readonly parent: string | null; readonly columns: number };

const unsafe = text(
  'Change this block diagram in the code to keep the other blocks intact',
  'ほかの箱に影響するため、コードで変えてください',
);
const refuse = (reason = unsafe): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });
const replace = (range: Range, insert: string) => accept({ range, insert });
const at = (start: number) => ({ start, end: start });
const empty = text('A label cannot be empty', 'ラベルを空にはできません');

/** 線だけの行は両端の参照も消す。線と一緒に宣言された箱や、残る線の端は保つ。 */
function remove(
  source: string,
  graph: FlowGraph,
  details: BlockDetails,
  op: Extract<GraphOperation, { kind: 'remove' }>,
): EditPlan {
  const nodes = new Set(op.nodeIds);
  const edges = new Set(op.edgeIds);
  if (
    op.nodeIds.some((id) => !graph.nodes.some((n) => n.id === id)) ||
    op.edgeIds.some((id) => !graph.edges.some((e) => e.id === id))
  )
    return refuse();
  if (details.references.some((id) => nodes.has(id)))
    return refuse(
      text(
        'Check the style or class references before deleting this block',
        'この箱の style や class の指定をコードで確認してください',
      ),
    );
  for (const e of graph.edges) if (nodes.has(e.from) || nodes.has(e.to)) edges.add(e.id);
  const seen = new Set<string>();
  const ranges: Range[] = [];
  const { parts } = details;
  for (const [i, p] of parts.entries()) {
    let drop = p.kind === 'edge' ? edges.has(p.id) : nodes.has(p.id);
    if (p.kind === 'node') {
      const links = [parts[i - 1], parts[i + 1]].filter((q) => q?.kind === 'edge');
      if (p.bare && seen.has(p.id) && links.length && links.every((q) => q && edges.has(q.id)))
        drop = true;
      seen.add(p.id);
    }
    if (!drop) continue;
    const last = ranges.at(-1);
    if (last && /^[ \t]*$/.test(source.slice(last.end, p.range.start)))
      ranges[ranges.length - 1] = { start: last.start, end: p.range.end };
    else ranges.push(p.range);
  }
  return accept(
    ...ranges.map((r) => {
      const line = wholeLine(source, r);
      if (line) return { range: line, insert: '' };
      const right = /^[ \t]+/.exec(source.slice(r.end))?.[0].length ?? 0;
      const left = right ? 0 : (/[ \t]+$/.exec(source.slice(0, r.start))?.[0].length ?? 0);
      return { range: { start: r.start - left, end: r.end + right }, insert: '' };
    }),
  );
}

// @trace SPEC-BLOCK-003 SPEC-BLOCK-004 SPEC-BLOCK-005 SPEC-BLOCK-006
export function planBlockEdit(
  source: string,
  graph: FlowGraph,
  details: BlockDetails,
  op: GraphOperation,
): EditPlan {
  const append = (line: string, parent: string | null = null) => {
    const grid = details.grids.find((g) => g.parent === parent);
    if (!grid) return refuse();
    const edit = appendLine(source, { ...graph, lastStatement: grid.last }, line);
    return edit ? accept(edit) : refuse();
  };
  const read = (range: Range) => source.slice(range.start, range.end);
  const known = (id: string) => graph.nodes.some((n) => n.id === id);
  switch (op.kind) {
    case 'addNode': {
      const { shape, nodeId } = op;
      if (
        shape === 'entity' ||
        shape === 'class' ||
        shape === 'actor' ||
        shape === 'requirement' ||
        shape === 'element' ||
        known(nodeId) ||
        graph.frames.some((f) => f.id === nodeId)
      )
        return refuse();
      const label = normalizeLabel(op.label);
      if (!label) return refuse(empty);
      const [open, close] = BRACKETS[shape];
      return append(nodeId + open + encodeLabel(label, true) + close, op.parent);
    }
    case 'connect':
      if (op.from === op.to || !known(op.from) || !known(op.to)) return refuse();
      return append(`${op.from} --> ${op.to}`);
    case 'relabelFrame':
    case 'renameLabel': {
      const node =
        op.kind === 'renameLabel' ? graph.nodes.find((n) => n.id === op.nodeId) : undefined;
      const frame =
        op.kind === 'relabelFrame' ? graph.frames.find((f) => f.id === op.frameId) : undefined;
      const place = node?.labelPlace ?? details.grids.find((g) => g.parent === frame?.id)?.title;
      if (!place) return refuse();
      if (place.kind === 'locked') return refuse(place.reason);
      const label = normalizeLabel(op.label);
      if ((node?.label ?? frame?.title) === label) return accept();
      if (!label) return refuse(empty);
      const insert = encodeLabel(label, true);
      return place.kind === 'absent'
        ? replace(at(place.insertAt), `[${insert}]`)
        : replace(place.range, insert);
    }
    case 'relabelEdge': {
      const edge = graph.edges.find((e) => e.id === op.edgeId);
      if (!edge) return refuse();
      const place = edge.labelPlace;
      if (place.kind === 'locked') return refuse(place.reason);
      const label = normalizeLabel(op.label);
      if (edge.label === label) return accept();
      if (label && place.kind === 'written') return replace(place.range, encodeLabel(label, true));
      const links = {
        arrow: ['--', '-->', '-->'],
        line: ['--', '---', '---'],
        dotted: ['-.', '.->', '-.->'],
        dottedLine: ['-.', '.-', '-.-'],
      } as const;
      if (!(edge.kind in links)) return refuse();
      const [prefix, tail, plain] = links[edge.kind as keyof typeof links];
      return replace(
        edge.arrowRange,
        label ? `${prefix} ${encodeLabel(label, true)} ${tail}` : plain,
      );
    }
    case 'remove':
      return remove(source, graph, details, op);
    case 'setColumns': {
      const grid = details.grids.find((g) => g.parent === op.parent);
      if (!grid || !Number.isSafeInteger(op.columns) || op.columns < 1) return refuse();
      if (grid.columns === op.columns) return accept();
      if (grid.count) return replace(grid.count, String(op.columns));
      const line = `columns ${op.columns}`;
      if (!grid.first) return append(line, op.parent);
      const pos = grid.first.start;
      return replace(at(pos), line + eolOf(source) + indentAt(source, pos));
    }
    case 'resizeBlock':
    case 'moveBlock': {
      const grid = details.grids.find((g) => g.cells.some((c) => c.id === op.nodeId));
      if (!grid) return refuse();
      const i = grid.cells.findIndex((c) => c.id === op.nodeId);
      const cell = grid.cells[i];
      if (!cell || cell.space || cell.linked) return refuse();
      if (op.kind === 'resizeBlock') {
        if (!Number.isInteger(op.width) || op.width < 1 || op.width > 1000)
          return refuse(
            text(
              'Width must be between 1 and 1000',
              '幅には 1 から 1000 までの整数を指定してください',
            ),
          );
        if (cell.span === op.width) return accept();
        const r = cell.width;
        return r ? replace(r, (r.start === r.end ? ':' : '') + op.width) : refuse();
      }
      const other = grid.cells[i + op.by];
      if (!other || other.linked) return refuse();
      return accept(
        { range: cell.range, insert: read(other.range) },
        { range: other.range, insert: read(cell.range) },
      );
    }
    default:
      return refuse();
  }
}
