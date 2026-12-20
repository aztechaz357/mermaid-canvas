import type { FlowGraph } from '../domain/graph.ts';
import type { Box, EdgeRoute, GraphLayout, GraphSizes, LayoutEngine } from './layout-engine.ts';
import { NUMBER_RADIUS } from './sequence-number.ts';

/** となりの参加者との、最小の間隔。 */
const COLUMN_GAP = 40;
/** メッセージの文字の左右に残す、線の長さ。 */
const LABEL_MARGIN = 16;
const ROW_GAP = 18;
/** 自分へのメッセージの、折り返しの大きさ。 */
const LOOP = { width: 36, height: 24 };
/** 折り返しと、その文字の間隔。 */
const LOOP_GAP = 6;

/** 番号の丸どうしの、縦の間隔。 */
const NUMBER_STEP = NUMBER_RADIUS * 2 + 2;

// @trace SPEC-SEQ-002 SPEC-SEQ-009
/** 参加者を左から、メッセージを上から順に並べる。文字が収まるように、間を広げる。 */
export function layoutSequence(graph: FlowGraph, sizes: GraphSizes): GraphLayout {
  const columns = new Map(graph.nodes.map((n, i) => [n.id, i]));
  const sizeOf = (id: string) => sizes.nodes.get(id) ?? { width: 0, height: 0 };
  const top = Math.max(0, ...graph.nodes.map((n) => sizeOf(n.id).height));

  const centers: number[] = [];
  graph.nodes.forEach(({ id }, column) => {
    const previous = graph.nodes[column - 1];
    let x = sizeOf(id).width / 2;
    if (previous) x += (centers[column - 1] ?? 0) + sizeOf(previous.id).width / 2 + COLUMN_GAP;
    for (const { id: edgeId, from, to } of graph.edges) {
      const ends = [columns.get(from) ?? 0, columns.get(to) ?? 0];
      const [left, right] = [Math.min(...ends), Math.max(...ends)];
      const isLoop = left === right;
      if (isLoop ? left !== column - 1 : right !== column) continue;
      const label = (sizes.edgeLabels.get(edgeId)?.width ?? 0) + LABEL_MARGIN * 2;
      x = Math.max(x, (centers[left] ?? 0) + label + (isLoop ? LOOP.width : 0));
    }
    centers.push(x);
  });

  const nodes = new Map(
    graph.nodes.map(({ id }, i): [string, Box] => {
      const size = sizeOf(id);
      // 高さが違っても、下の端をそろえる
      return [id, { x: (centers[i] ?? 0) - size.width / 2, y: top - size.height, ...size }];
    }),
  );

  let y = top + ROW_GAP;
  let width = Math.max(0, ...[...nodes.values()].map((b) => b.x + b.width));
  const edges = new Map<string, EdgeRoute>();
  let lastNumber = Number.NEGATIVE_INFINITY;
  /** 番号の丸が前の丸と重ならないように、線を下げる量。`line` は線の始まりの高さ */
  const dropFor = (number: string | undefined, line: number) => {
    if (number === undefined) return 0;
    const drop = Math.max(0, lastNumber + NUMBER_STEP - line);
    lastNumber = line + drop;
    return drop;
  };
  for (const edge of graph.edges) {
    const from = centers[columns.get(edge.from) ?? -1];
    const to = centers[columns.get(edge.to) ?? -1];
    if (from === undefined || to === undefined) continue;
    const label = sizes.edgeLabels.get(edge.id);
    if (edge.from === edge.to) {
      const height = Math.max(LOOP.height, label?.height ?? 0);
      y += dropFor(edge.number, y + (height - LOOP.height) / 2);
      const middle = y + height / 2;
      const [upper, lower] = [middle - LOOP.height / 2, middle + LOOP.height / 2];
      const turn = from + LOOP.width;
      const labelWidth = label ? LOOP_GAP + label.width : 0;
      edges.set(edge.id, {
        points: [
          { x: from, y: upper },
          { x: turn, y: upper },
          { x: turn, y: lower },
          { x: from, y: lower },
        ],
        labelCenter: label ? { x: turn + LOOP_GAP + label.width / 2, y: middle } : null,
      });
      width = Math.max(width, turn + labelWidth);
      y += height + ROW_GAP;
    } else {
      const toLine = (label?.height ?? 0) + 4;
      y += dropFor(edge.number, y + toLine);
      const labelCenter = label ? { x: (from + to) / 2, y: y + label.height / 2 } : null;
      y += toLine;
      const points = [from, to].map((x) => ({ x, y }));
      edges.set(edge.id, { points, labelCenter });
      y += ROW_GAP;
    }
  }
  const height = y + ROW_GAP;
  const lifelines = centers.map((x) => ({ x, top, bottom: height }));
  return { nodes, edges, frames: new Map(), sequence: { lifelines, size: { width, height } } };
}

/** 図の種類に合った配置をする。 */
export function layoutDiagram(
  engine: LayoutEngine,
  graph: FlowGraph,
  sizes: GraphSizes,
): GraphLayout {
  return graph.sequence ? layoutSequence(graph, sizes) : engine.layout(graph, sizes);
}
