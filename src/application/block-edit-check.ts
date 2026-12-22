import type { BlockDetails, FlowGraph } from '../domain/graph.ts';
import { normalizeLabel } from '../domain/label.ts';
import type { GraphOperation } from '../domain/plan-edit.ts';

/** 本文の範囲や、削除で振り直される線の番号は比較しない。 */
function snapshot(graph: FlowGraph, details: BlockDetails) {
  const nodes = new Map(graph.nodes.map((n) => [n.id, n]));
  const frames = new Map(graph.frames.map((f) => [f.id, f]));
  const grids = details.grids
    .map((g) => ({
      parent: g.parent,
      columns: g.columns,
      cells: g.cells.map(({ id, space, span, traits }) => ({
        id: space ? '' : id,
        span,
        traits,
        shape: nodes.get(id)?.shape ?? null,
        label: nodes.get(id)?.label ?? frames.get(id)?.title ?? '',
      })),
    }))
    .sort((a, b) => (a.parent ?? '').localeCompare(b.parent ?? ''));
  const edges = graph.edges.map(({ from, to, kind, label }) => ({ from, to, kind, label }));
  return { grids, edges, settings: details.settings };
}

// @trace SPEC-BLOCK-006
export function isExpectedBlockEdit(
  before: FlowGraph,
  after: FlowGraph,
  op: GraphOperation,
): boolean {
  if (!before.block || !after.block) return false;
  const expected = snapshot(before, before.block);
  const { grids, edges } = expected;
  switch (op.kind) {
    case 'addNode': {
      const grid = grids.find((g) => g.parent === (op.parent ?? null));
      if (!grid) return false;
      grid.cells.push({
        id: op.nodeId,
        span: 1,
        traits: '',
        shape: op.shape,
        label: normalizeLabel(op.label),
      });
      break;
    }
    case 'connect':
      edges.push({ from: op.from, to: op.to, kind: 'arrow', label: '' });
      break;
    case 'relabelEdge': {
      const edge = edges[before.edges.findIndex((e) => e.id === op.edgeId)];
      if (!edge) return false;
      edge.label = normalizeLabel(op.label);
      break;
    }
    case 'remove': {
      const gone = new Set(op.nodeIds);
      for (const g of grids) g.cells = g.cells.filter((c) => !gone.has(c.id));
      expected.edges = edges.filter(
        (e, i) =>
          !gone.has(e.from) && !gone.has(e.to) && !op.edgeIds.includes(before.edges[i]?.id ?? ''),
      );
      break;
    }
    case 'setColumns': {
      const grid = grids.find((g) => g.parent === op.parent);
      if (!grid) return false;
      grid.columns = op.columns;
      break;
    }
    case 'relabelFrame':
    case 'renameLabel':
    case 'moveBlock':
    case 'resizeBlock': {
      const id = op.kind === 'relabelFrame' ? op.frameId : op.nodeId;
      const grid = grids.find((g) => g.cells.some((c) => c.id === id));
      if (!grid) return false;
      const i = grid.cells.findIndex((c) => c.id === id);
      const cell = grid.cells[i];
      if (!cell) return false;
      if (op.kind === 'renameLabel' || op.kind === 'relabelFrame')
        cell.label = normalizeLabel(op.label);
      else if (op.kind === 'resizeBlock') cell.span = op.width;
      else {
        const other = grid.cells[i + op.by];
        if (!other) return false;
        grid.cells[i] = other;
        grid.cells[i + op.by] = cell;
      }
      break;
    }
    default:
      return false;
  }
  return JSON.stringify(expected) === JSON.stringify(snapshot(after, after.block));
}
