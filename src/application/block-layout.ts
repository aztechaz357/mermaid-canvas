import type { BlockDetails, FlowGraph } from '../domain/graph.ts';
import { centerOf } from './geometry.ts';
import type { Box, EdgeRoute, FrameBox, GraphLayout, GraphSizes, Size } from './layout-engine.ts';
import { routeBetween } from './placement.ts';

type GridSize = Size & {
  rows: number;
  cols: number;
  band: number;
  positions: Map<string, { col: number; row: number }>;
};
const padding = 20;

/** 同じ行や列の箱を飛び越すときは、マスの間を通す。自分への線は右から上へ回す。 */
function detour(from: Box, to: Box, gap: number, labeled: boolean): EdgeRoute | null {
  const a = centerOf(from),
    b = centerOf(to);
  if (from === to) {
    const x = from.x + from.width + gap / 2,
      y = from.y - gap / 2;
    return {
      points: [
        { x: from.x + from.width, y: a.y },
        { x, y: a.y },
        { x, y },
        { x: a.x, y },
        { x: a.x, y: from.y },
      ],
      labelCenter: labeled ? { x: a.x, y } : null,
    };
  }
  if (a.y === b.y && Math.abs(a.x - b.x) > (from.width + to.width) / 2 + gap + 1) {
    const y = from.y - gap / 2;
    return {
      points: [
        { x: a.x, y: from.y },
        { x: a.x, y },
        { x: b.x, y },
        { x: b.x, y: to.y },
      ],
      labelCenter: labeled ? { x: (a.x + b.x) / 2, y } : null,
    };
  }
  if (a.x === b.x && Math.abs(a.y - b.y) > (from.height + to.height) / 2 + gap + 1) {
    const x = from.x - gap / 2;
    return {
      points: [
        { x: from.x, y: a.y },
        { x, y: a.y },
        { x, y: b.y },
        { x: to.x, y: b.y },
      ],
      labelCenter: labeled ? { x, y: (a.y + b.y) / 2 } : null,
    };
  }
  return null;
}

// @trace SPEC-BLOCK-001 SPEC-BLOCK-002
/** 内側の格子から必要な大きさを測り、外側から各マスに広げる。空きは箱を作らずに数える。 */
export function layoutBlocks(
  graph: FlowGraph,
  details: BlockDetails,
  sizes: GraphSizes,
): GraphLayout {
  const grids = new Map<string | null, GridSize>();
  const gap = Math.max(40, ...Array.from(sizes.edgeLabels.values(), (s) => s.width + 16));
  for (const grid of details.grids.toReversed()) {
    const positions = new Map<string, { col: number; row: number }>();
    let cols = 1,
      row = 0,
      col = 0,
      w = 40,
      h = 40;
    const limit = grid.columns > 0 ? grid.columns : Infinity;
    for (const cell of grid.cells) {
      const { id, span } = cell;
      if (!cell.space) {
        const size = grids.get(id) ?? sizes.nodes.get(id) ?? { width: 80, height: 40 };
        w = Math.max(w, (size.width - gap * (span - 1)) / span);
        h = Math.max(h, size.height);
        positions.set(id, { row, col });
      }
      col += span;
      cols = Math.max(cols, cell.space ? Math.min(limit, col) : col);
      if (col >= limit) {
        row += cell.space ? Math.floor(col / limit) : 1;
        col = cell.space ? col % limit : 0;
      }
    }
    const rows = Math.max(1, row + (col > 0 ? 1 : 0));
    const title = grid.parent === null ? undefined : sizes.frameTitles.get(grid.parent);
    const band = title ? title.height + 8 : 0;
    const width = Math.max(title?.width ?? 0, cols * (w + gap) - gap) + 2 * padding;
    const height = rows * (h + gap) - gap + band + 2 * padding;
    grids.set(grid.parent, { width, height, positions, cols, rows, band });
  }
  const nodes = new Map<string, Box>(),
    frames = new Map<string, FrameBox>();
  for (const { parent, cells } of details.grids) {
    const measured = grids.get(parent);
    if (!measured) continue;
    const box = parent === null ? { x: 500, y: 500, ...measured } : frames.get(parent);
    if (!box) continue;
    const { band, rows, cols, positions } = measured;
    const dx = (box.width - 2 * padding + gap) / cols;
    const dy = (box.height - 2 * padding - band + gap) / rows;
    for (const { id, span } of cells) {
      const pos = positions.get(id);
      if (!pos) continue;
      const x = box.x + padding + pos.col * dx,
        y = box.y + padding + band + pos.row * dy;
      const width = dx * span - gap,
        height = dy - gap;
      if (grids.has(id)) {
        const size = sizes.frameTitles.get(id);
        const title = size ? { ...size, x: x + (width - size.width) / 2, y: y + 8 } : null;
        frames.set(id, { x, y, width, height, title });
      } else nodes.set(id, { x, y, width, height });
    }
  }
  const edges = new Map<string, EdgeRoute>();
  const connect = routeBetween(graph, { nodes, frames });
  for (const edge of graph.edges) {
    const from = nodes.get(edge.from) ?? frames.get(edge.from);
    const to = nodes.get(edge.to) ?? frames.get(edge.to);
    if (!from || !to) continue;
    const labeled = edge.label !== '';
    const route = detour(from, to, gap, labeled) ?? connect(edge, labeled);
    if (route) edges.set(edge.id, route);
  }
  return { nodes, frames, edges };
}
