import { barsIn } from '../domain/activation.ts';
import type { FlowEdge, FlowGraph } from '../domain/graph.ts';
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

/** 活性の帯の幅と、いちばん短い長さ。 */
const BAR = { width: 10, height: 18 };
/** 短い帯を、最後の線から上に伸ばす長さ。 */
const BAR_LEAD = 6;

/** 番号の丸どうしの、縦の間隔。 */
const NUMBER_STEP = NUMBER_RADIUS * 2 + 2;

// @trace SPEC-SEQ-002 SPEC-SEQ-009 SPEC-SEQ-010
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
  const statements = graph.sequence?.statements ?? [];
  // 終わりのない帯は、Mermaid と同じく描かない
  const spans = barsIn(statements).filter((b) => b.end !== null);
  const barX = ({ id, depth }: (typeof spans)[number]) =>
    (centers[columns.get(id) ?? -1] ?? 0) + ((depth - 1) * BAR.width) / 2;
  /** 文ごとの、その文が終わった所の線の高さ */
  const ends: number[] = [];
  let line = top;
  statements.forEach(({ edgeId }, index) => {
    const edge = graph.edges.find((e) => e.id === edgeId);
    if (edge) place(edge, index);
    ends.push(line);
  });
  function place(edge: FlowEdge, index: number) {
    const fromCenter = centers[columns.get(edge.from) ?? -1];
    const toCenter = centers[columns.get(edge.to) ?? -1];
    if (fromCenter === undefined || toCenter === undefined) return;
    /** 縦の線と、この文の前から続いている帯の、左右の端 */
    const boundsOf = (id: string, center: number) => {
      const open = spans.filter((b) => b.id === id && b.start < index && (b.end ?? 0) >= index);
      const lefts = open.map(barX);
      return [Math.min(center, ...lefts), Math.max(center, ...lefts.map((x) => x + BAR.width))];
    };
    const [fromLeft = 0, fromRight = 0] = boundsOf(edge.from, fromCenter);
    const [toLeft = 0, toRight = 0] = boundsOf(edge.to, toCenter);
    const isRight = fromCenter <= toCenter;
    const from = isRight ? fromRight : fromLeft;
    let to = isRight ? toLeft : toRight;
    // このメッセージで始まる帯の縁で止める
    const starts = spans.some((b) => b.id === edge.to && b.start === index);
    if (starts && toLeft === toRight) to += ((isRight ? -1 : 1) * BAR.width) / 2;
    const badge = (y: number) => (edge.number === undefined ? {} : { badge: { x: fromCenter, y } });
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
        ...badge(upper),
      });
      line = lower;
      width = Math.max(width, turn + labelWidth);
      y += height + ROW_GAP;
    } else {
      const toLine = (label?.height ?? 0) + 4;
      y += dropFor(edge.number, y + toLine);
      const labelCenter = label ? { x: (from + to) / 2, y: y + label.height / 2 } : null;
      y += toLine;
      const points = [from, to].map((x) => ({ x, y }));
      edges.set(edge.id, { points, labelCenter, ...badge(y) });
      line = y;
      y += ROW_GAP;
    }
  }
  const bars = spans.map((b) => {
    const [start, end] = [ends[b.start] ?? top, ends[b.end ?? -1] ?? top];
    const place = { x: barX(b), width: BAR.width };
    // すぐに終わる活性も見えるようにする
    if (end - start < BAR.height) return { ...place, y: end - BAR_LEAD, height: BAR.height };
    return { ...place, y: start, height: end - start };
  });
  const height = y + ROW_GAP;
  const lifelines = centers.map((x) => ({ x, top, bottom: height }));
  return {
    nodes,
    edges,
    frames: new Map(),
    sequence: { lifelines, bars, size: { width, height } },
  };
}

/** 図の種類に合った配置をする。 */
export function layoutDiagram(
  engine: LayoutEngine,
  graph: FlowGraph,
  sizes: GraphSizes,
): GraphLayout {
  return graph.sequence ? layoutSequence(graph, sizes) : engine.layout(graph, sizes);
}
