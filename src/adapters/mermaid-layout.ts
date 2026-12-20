import { type LayoutModelNode, type LayoutNode, layered } from '@mermaid-js/core/layout';
import { centerOf, edgeInset } from '../application/geometry.ts';
import type {
  Box,
  EdgeRoute,
  FrameBox,
  LayoutEngine,
  Point,
  Size,
} from '../application/layout-engine.ts';
import { lineStyle, markRoom } from '../application/route-path.ts';
import type { Frame, NodeShape } from '../domain/graph.ts';

/**
 * 自動配置の左上。Mermaid は負の位置を無視するので、原点から離して、
 * ノードを左や上にも動かせるようにする。
 */
const ORIGIN = 500;
const DEFAULT_SIZE: Size = { width: 80, height: 40 };

// Mermaid 13 の標準の値。`@mermaid-js/core/layout` の `pxProfile` と、図ごとの準備の処理に合わせる
const SPACING = { node: 50, rank: 50, edge: 20 };
const HEAD_ROOM = 7;
const FRAME_PADDING = 20;
const TITLE_PADDING = 16;
/** 入れ子の状態の、枠の上の端から題までの間。 */
const STATE_TITLE_TOP = 8;

/** 枠の上の余白。題の高さは、配置の計算が足す。 */
function topPadding({ kind, title }: Frame): number {
  if (title === '') return FRAME_PADDING;
  return kind === 'state' ? STATE_TITLE_TOP * 1.5 + FRAME_PADDING : TITLE_PADDING;
}

/** 縁が外枠より内側にある形で、線をつなげる幅。`sideways` は左右の辺につなぐとき。 */
function spanOf(shape: NodeShape, { width, height }: Size, sideways: boolean): number | undefined {
  if (shape === 'start' || shape === 'end') return 0;
  if (shape === 'diamond' || shape === 'circle') return (sideways ? height : width) * 0.6;
  if (shape === 'cylinder') return sideways ? height - 22 : width * 0.6;
  return undefined;
}

const toBox = ({ x, y, width, height }: LayoutModelNode): Box => ({
  x: x - width / 2 + ORIGIN,
  y: y - height / 2 + ORIGIN,
  width,
  height,
});
const shifted = (p: Point): Point => ({ x: p.x + ORIGIN, y: p.y + ORIGIN });

/** 外枠の辺で止まる線を、形の縁まで伸ばす。 */
function reachShape(points: Point[], end: 0 | -1, box: Box, shape: NodeShape): void {
  const last = points.at(end);
  const before = points.at(end === 0 ? 1 : -2);
  if (!last || !before) return;
  const side = last.x === before.x ? 'vertical' : 'horizontal';
  const center = centerOf(box);
  const inset = edgeInset(box, shape, side, last);
  points.splice(
    end,
    1,
    side === 'vertical'
      ? { x: last.x, y: last.y + Math.sign(center.y - last.y) * inset }
      : { x: last.x + Math.sign(center.x - last.x) * inset, y: last.y },
  );
}

// @trace SPEC-VIEW-006 SPEC-VIEW-007 SPEC-VIEW-016 SPEC-CLASS-002
/** Mermaid が標準で使う配置の計算を、そのまま使う。 */
export const mermaidLayout: LayoutEngine = {
  layout(graph, sizes) {
    const sideways = graph.direction === 'LR' || graph.direction === 'RL';
    const parents = new Map(graph.frames.flatMap((f) => f.nodeIds.map((id) => [id, f.id])));
    const known = new Set([...graph.nodes, ...graph.frames].map(({ id }) => id));
    const model = layered({
      direction: graph.direction,
      spacing: SPACING,
      diagramPadding: 0,
      headRoom: HEAD_ROOM,
      routing: 'stepped',
      nodes: graph.nodes.map(({ id, shape }): LayoutNode => {
        const { width, height } = sizes.nodes.get(id) ?? DEFAULT_SIZE;
        const parent = parents.get(id);
        const span = spanOf(shape, { width, height }, sideways);
        return {
          ...{ id, width, height },
          ...(parent === undefined ? {} : { parent }),
          ...(span === undefined ? {} : { span }),
        };
      }),
      groups: graph.frames.map((f) => {
        const title = sizes.frameTitles.get(f.id);
        return {
          id: f.id,
          padding: {
            top: topPadding(f),
            right: FRAME_PADDING,
            bottom: FRAME_PADDING,
            left: FRAME_PADDING,
          },
          ...(title ? { title: { ...title } } : {}),
          ...(f.parent === null ? {} : { parent: f.parent }),
          ...(f.direction ? { direction: f.direction } : {}),
        };
      }),
      edges: graph.edges
        .filter((e) => known.has(e.from) && known.has(e.to))
        .map((e) => {
          const label = sizes.edgeLabels.get(e.id);
          const ends = sizes.endLabels?.get(e.id);
          const { start = 'none', end = 'none' } = e.relation ?? {};
          const [startMarker, endMarker] = [markRoom(start), markRoom(end)];
          const heads = e.relation
            ? { source: start !== 'none', target: end !== 'none' }
            : { source: false, target: lineStyle(e.kind).head };
          return {
            ...{ id: e.id, source: e.from, target: e.to, minLen: e.length ?? 1 },
            ...(label ? { label: { width: label.width, height: label.height } } : {}),
            ...(ends?.start ? { startLabel: { ...ends.start } } : {}),
            ...(ends?.end ? { endLabel: { ...ends.end } } : {}),
            ...(startMarker ? { startMarker } : {}),
            ...(endMarker ? { endMarker } : {}),
            // 終わりの側だけに先があるのが、はじめからの決まり
            ...(!heads.source && heads.target ? {} : { heads }),
          };
        }),
    });

    const nodes = new Map<string, Box>();
    for (const { id } of graph.nodes) {
      const placed = model.nodes.get(id);
      if (placed) nodes.set(id, toBox(placed));
    }

    const frames = new Map<string, FrameBox>();
    for (const { id, kind } of graph.frames) {
      const placed = model.groups.get(id);
      if (!placed) continue;
      const box = toBox(placed);
      const size = sizes.frameTitles.get(id);
      if (!size) {
        frames.set(id, { ...box, title: null });
        continue;
      }
      const title = toBox({ ...placed.title, ...size });
      frames.set(id, {
        ...box,
        title: kind === 'state' ? { ...title, y: box.y + STATE_TITLE_TOP } : title,
      });
    }

    const shapes = new Map(graph.nodes.map((n) => [n.id, n.shape]));
    const edges = new Map<string, EdgeRoute>();
    for (const e of graph.edges) {
      const placed = model.edges.get(e.id);
      if (!placed) continue;
      const points = placed.points.map(shifted);
      for (const [id, end] of [[e.from, 0] as const, [e.to, -1] as const]) {
        const [box, shape] = [nodes.get(id), shapes.get(id)];
        if (box && shape) reachShape(points, end, box, shape);
      }
      const { label, startLabel, endLabel } = placed;
      edges.set(e.id, {
        points,
        labelCenter: label && sizes.edgeLabels.has(e.id) ? shifted(label) : null,
        ...(startLabel ? { startLabel: shifted(startLabel) } : {}),
        ...(endLabel ? { endLabel: shifted(endLabel) } : {}),
      });
    }
    return { nodes, edges, frames };
  },
};
