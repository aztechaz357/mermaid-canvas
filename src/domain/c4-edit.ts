import { appendLine } from './append-line.ts';
import { type C4BoundaryOperation, planC4Boundary } from './c4-boundary-edit.ts';
import type { C4Details, C4Field, C4Item, FlowGraph } from './graph.ts';
import { encodeLabel, normalizeLabel } from './label.ts';
import type { EditPlan, GraphOperation } from './plan-edit.ts';
import { text } from './text.ts';
import { eolOf, indentAt, type TextEdit, wholeLine } from './text-edit.ts';

export type C4Macro = 'Person' | 'System' | 'Container' | 'ContainerDb' | 'ContainerQueue';
export type C4Operation =
  | C4BoundaryOperation
  | {
      readonly kind: 'addC4';
      readonly macro: C4Macro;
      readonly nodeId: string;
      readonly label: string;
      readonly parent?: string;
    }
  | {
      readonly kind: 'setC4Field';
      readonly nodeId: string;
      readonly field: 'techn' | 'descr';
      readonly value: string;
    };

const refuse = (
  reason = text(
    'Check duplicate definitions, references and comments in the code',
    '重複した定義・参照・コメントをコードで確認してください',
  ),
): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });
function change(
  source: string,
  item: C4Item,
  field: C4Field,
  before: string,
  value: string,
): EditPlan {
  if (item.locked) return refuse();
  const label = normalizeLabel(value);
  if (before === label) return accept();
  const range = item.places[field];
  if (range) return accept({ range, insert: encodeLabel(label, source[range.start] === '"') });
  const at = item.range.end - 1;
  if (source[at] !== ')' || before) return refuse();
  return accept({
    range: { start: at, end: at },
    insert: `, $${field}=${encodeLabel(label, true)}`,
  });
}

// @trace SPEC-C4-003 SPEC-C4-004 SPEC-C4-005 SPEC-C4-006
export function planC4Edit(
  source: string,
  graph: FlowGraph,
  details: C4Details,
  op: GraphOperation,
): EditPlan {
  const node = (id: string) => graph.nodes.find((n) => n.id === id);
  const append = (statement: string) => {
    const edit = appendLine(source, graph, statement);
    return edit ? accept(edit) : refuse();
  };
  switch (op.kind) {
    case 'renameLabel':
    case 'setC4Field': {
      const n = node(op.nodeId);
      if (!n?.c4) return refuse();
      if (op.kind === 'setC4Field') return change(source, n.c4, op.field, n.c4[op.field], op.value);
      if (!normalizeLabel(op.label))
        return refuse(text('Enter an element name', '要素の名前を入れてください'));
      return change(source, n.c4, 'label', n.label, op.label);
    }
    case 'relabelEdge': {
      const e = graph.edges.find((e) => e.id === op.edgeId);
      return e?.c4 ? change(source, e.c4, 'label', e.label, op.label) : refuse();
    }
    case 'addC4': {
      if (
        node(op.nodeId) ||
        graph.frames.some((f) => f.id === op.nodeId) ||
        !/^\w+$/.test(op.nodeId)
      )
        return refuse();
      const statement = `${op.macro}(${op.nodeId}, ${encodeLabel(normalizeLabel(op.label), true)})`;
      if (!op.parent) return append(statement);
      const frame = details.boundaries.find((b) => b.id === op.parent);
      if (!frame || frame.locked) return refuse();
      const close = frame.range.end - 1;
      if (source[close] !== '}') return refuse();
      const start = source.lastIndexOf('\n', close) + 1;
      if (source.slice(start, close).trim())
        return refuse(
          text(
            'Place the closing brace on its own line',
            '境界の閉じかっこを独立した行に置いてください',
          ),
        );
      const child = graph.frames.find((f) => f.id === op.parent)?.nodeIds[0];
      const first = child && node(child)?.c4;
      const indent = first ? indentAt(source, first.range.start) : `${indentAt(source, close)}  `;
      return accept({ range: { start, end: start }, insert: indent + statement + eolOf(source) });
    }
    case 'connect': {
      if (!node(op.from) || !node(op.to)) return refuse();
      return append(
        `Rel(${op.from}, ${op.to}, ${encodeLabel(normalizeLabel(op.label ?? ''), true)})`,
      );
    }
    case 'remove': {
      const gone = new Set(op.nodeIds);
      const edges = new Set(op.edgeIds);
      const edits: TextEdit[] = [];
      for (const n of graph.nodes) {
        if (!gone.has(n.id)) continue;
        if (!n.c4 || n.c4.locked || details.references.includes(n.id)) return refuse();
        const range = wholeLine(source, n.c4.range);
        if (!range) return refuse();
        edits.push({ range, insert: '' });
      }
      if (edits.length !== gone.size) return refuse();
      for (const e of graph.edges) {
        if (!edges.delete(e.id) && !gone.has(e.from) && !gone.has(e.to)) continue;
        if (
          !e.c4 ||
          e.c4.locked ||
          details.styledRelations.some((r) => r.from === e.from && r.to === e.to)
        )
          return refuse();
        const range = wholeLine(source, e.c4.range);
        if (!range) return refuse();
        edits.push({ range, insert: '' });
      }
      return edges.size ? refuse() : accept(...edits);
    }
    case 'wrapNodes':
    case 'relabelFrame':
    case 'removeFrame':
    case 'setC4Boundary':
      return planC4Boundary(source, graph, details, op);
    default:
      return refuse(
        text('Change this in the code', 'この操作は使えません。コードで変更してください'),
      );
  }
}
