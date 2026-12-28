import {
  type LayoutModelGroup,
  type LayoutModelNode,
  type LayoutNode,
  layered,
} from '@mermaid-js/core/layout';
import { swimlane } from '@mermaid-js/core/layout/swimlane';
import { tree } from '@mermaid-js/core/layout/tree';
import { layoutBlocks } from '../application/block-layout.ts';
import { centerOf, edgeInset } from '../application/geometry.ts';
import type {
  Box,
  EdgeRoute,
  FrameBox,
  LayoutEngine,
  NoteBox,
  Point,
  Size,
} from '../application/layout-engine.ts';
import { notePadding } from '../application/note-shape.ts';
import type { Side } from '../application/right-angle-route.ts';
import { lineStyle, markRoom } from '../application/route-path.ts';
import type { FlowNode, Frame, NodeShape, Note } from '../domain/graph.ts';

/**
 * 自動配置の左上。Mermaid は負の位置を無視するので、原点から離して、
 * ノードを左や上にも動かせるようにする。
 */
const ORIGIN = 500;
const DEFAULT_SIZE: Size = { width: 80, height: 40 };

// Mermaid 13 の標準の値。`@mermaid-js/core/layout` の `pxProfile` と、図ごとの準備の処理に合わせる
const SPACING = { node: 50, rank: 50, edge: 20 };
/** マインドマップの間隔。`@mermaid-js/diagram-mindmap` の `MINDMAP_METRICS.spacing` に合わせる */
const MINDMAP_SPACING = { node: 20, rank: 40, edge: 20 };
const HEAD_ROOM = 7;
const FRAME_PADDING = 20;
const TITLE_PADDING = 16;
/** 入れ子の状態の、枠の上の端から題までの間。 */
const STATE_TITLE_TOP = 8;

/** レーンの外のノードのために、配置の計算が作るレーンの ID。 */
const LOOSE_LANE = '__swimlane_default__';
/** 斜めの辺につなぐ線を、頂点に寄せる形の、Mermaid での名前。 */
const LANE_SHAPES: Partial<Record<NodeShape, string>> = { diamond: 'diam' };

/** 枠の上の余白。題の高さは、配置の計算が足す。 */
function topPadding({ kind, title }: Frame): number {
  if (title === '') return FRAME_PADDING;
  return kind === 'state' ? STATE_TITLE_TOP * 1.5 + FRAME_PADDING : TITLE_PADDING;
}

/** マインドマップの枝の線。本物と同じく、横に出て横から入る曲線にする */
function branchCurve(points: Point[]): { points: Point[]; smooth: true } {
  const [a, b] = [points[0], points.at(-1)];
  if (!a || !b) return { points, smooth: true };
  const middle = (a.x + b.x) / 2;
  return { points: [a, { x: middle, y: a.y }, { x: middle, y: b.y }, b], smooth: true };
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

/** メモを相手につなぐ線の両端。`left` なら相手の前に、`right` なら後ろに並ぶ。 */
function noteEnds({ id, targets: [target], side }: Note): readonly [string, string] | null {
  if (target === undefined) return null;
  return side === 'left' ? [id, target] : [target, id];
}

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

// @trace SPEC-VIEW-006 SPEC-VIEW-007 SPEC-VIEW-016 SPEC-CLASS-002 SPEC-NOTE-001
/** Mermaid が標準で使う配置の計算を、そのまま使う。 */
export const mermaidLayout: LayoutEngine = {
  layout(graph, sizes, sides) {
    if (graph.block) return layoutBlocks(graph, graph.block, sizes);
    const sideways = graph.direction === 'LR' || graph.direction === 'RL';
    const parents = new Map(graph.frames.flatMap((f) => f.nodeIds.map((id) => [id, f.id])));
    const known = new Set([...graph.nodes, ...graph.frames].map(({ id }) => id));
    const notes = graph.notes ?? [];
    const padding = notePadding(graph) * 2;
    const noteNodes = notes.map(({ id, parent }): LayoutNode => {
      const { width = 0, height = 0 } = sizes.notes?.get(id) ?? {};
      const size = { width: width + padding, height: height + padding };
      return { id, ...size, ...(parent === null ? {} : { parent }) };
    });
    const noteEdges = notes.flatMap((note) => {
      const ends = noteEnds(note);
      if (!ends) return [];
      const heads = { source: false, target: false };
      return [{ id: note.id, source: ends[0], target: ends[1], minLen: 1, heads }];
    });
    const toNode = ({ id, shape }: FlowNode): LayoutNode => {
      const { width, height } = sizes.nodes.get(id) ?? DEFAULT_SIZE;
      const parent = parents.get(id);
      const span = spanOf(shape, { width, height }, sideways);
      return {
        ...{ id, width, height },
        ...(parent === undefined ? {} : { parent }),
        ...(span === undefined ? {} : { span }),
        ...(graph.swimlane && LANE_SHAPES[shape] ? { shape: LANE_SHAPES[shape] } : {}),
      };
    };
    /** 辺の真ん中に付ける端 */
    const portAt = (end: 'source' | 'target', id: string, side: Side | undefined) => {
      if (!side) return {};
      const { width, height } = sizes.nodes.get(id) ?? DEFAULT_SIZE;
      const length = side === 'top' || side === 'bottom' ? width : height;
      return { [end]: { side, offset: length / 2 } };
    };
    // 並べる順番で配置が変わるので、Mermaid と同じ順番にする
    const interfaces = graph.classes ? graph.nodes.filter((n) => n.shape === 'other') : [];
    const others = graph.nodes.filter((n) => !interfaces.includes(n));
    // @trace SPEC-MIND-001
    // マインドマップは、本物と同じく根を真ん中に置いて左右に枝を広げる
    const engine = graph.mindmap ? tree : graph.swimlane ? swimlane : layered;
    const model = engine({
      direction: graph.direction,
      spacing: graph.mindmap ? MINDMAP_SPACING : SPACING,
      diagramPadding: 0,
      headRoom: HEAD_ROOM,
      routing: 'stepped',
      nodes: [...others.map(toNode), ...noteNodes, ...interfaces.map(toNode)],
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
      edges: [
        ...(graph.classes ? noteEdges : []),
        ...graph.edges
          .filter((e) => known.has(e.from) && known.has(e.to))
          .map((e) => {
            const label = sizes.edgeLabels.get(e.id);
            const ends = sizes.endLabels?.get(e.id);
            const { start = 'none', end = 'none' } = e.relation ?? {};
            const [startMarker, endMarker] = [markRoom(start), markRoom(end)];
            const heads = e.relation
              ? { source: start !== 'none', target: end !== 'none' }
              : { source: false, target: lineStyle(e.kind).head !== null };
            const { source, target } = sides?.get(e.id) ?? {};
            return {
              ...{ id: e.id, source: e.from, target: e.to, minLen: e.length ?? 1 },
              ...(source || target
                ? {
                    ports: {
                      ...portAt('source', e.from, source),
                      ...portAt('target', e.to, target),
                    },
                  }
                : {}),
              ...(label ? { label: { width: label.width, height: label.height } } : {}),
              ...(ends?.start ? { startLabel: { ...ends.start } } : {}),
              ...(ends?.end ? { endLabel: { ...ends.end } } : {}),
              ...(startMarker ? { startMarker } : {}),
              ...(endMarker ? { endMarker } : {}),
              // 終わりの側だけに先があるのが、はじめからの決まり
              ...(!heads.source && heads.target ? {} : { heads }),
            };
          }),
        ...(graph.classes ? [] : noteEdges),
      ],
    });

    const nodes = new Map<string, Box>();
    for (const { id } of graph.nodes) {
      const placed = model.nodes.get(id);
      if (placed) nodes.set(id, toBox(placed));
    }

    // @trace SPEC-SWIMLANE-001 SPEC-SWIMLANE-002
    /** レーン。題の中心は、帯の真ん中にある */
    const toLane = (placed: LayoutModelGroup, size: Size | undefined): FrameBox => {
      const box = toBox(placed);
      const center = shifted(placed.title);
      const band = sideways
        ? { ...box, width: Math.min(box.width, 2 * (center.x - box.x)) }
        : { ...box, height: Math.min(box.height, 2 * (center.y - box.y)) };
      if (!size) return { ...box, band, title: null };
      const { width, height } = sideways ? { width: size.height, height: size.width } : size;
      const title = { x: center.x - width / 2, y: center.y - height / 2, width, height };
      return { ...box, band, title, ...(sideways ? { turned: true } : {}) };
    };
    const loose = graph.swimlane && model.groups.get(LOOSE_LANE);

    const frames = new Map<string, FrameBox>();
    for (const { id, kind } of graph.frames) {
      const placed = model.groups.get(id);
      if (!placed) continue;
      const size = sizes.frameTitles.get(id);
      if (kind === 'lane') {
        frames.set(id, toLane(placed, size));
        continue;
      }
      const box = toBox(placed);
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
        ...(graph.mindmap ? branchCurve(points) : { points }),
        labelCenter: label && sizes.edgeLabels.has(e.id) ? shifted(label) : null,
        ...(startLabel ? { startLabel: shifted(startLabel) } : {}),
        ...(endLabel ? { endLabel: shifted(endLabel) } : {}),
      });
    }

    const noteBoxes = new Map<string, NoteBox>();
    for (const note of notes) {
      const placed = model.nodes.get(note.id);
      if (!placed) continue;
      const points = model.edges.get(note.id)?.points.map(shifted);
      const [target = ''] = note.targets;
      const [box, shape] = [nodes.get(target), shapes.get(target)];
      if (points && box && shape) reachShape(points, note.side === 'left' ? -1 : 0, box, shape);
      noteBoxes.set(note.id, {
        box: toBox(placed),
        text: sizes.notes?.get(note.id)?.text ?? note.label,
        line: points ? { points, labelCenter: null } : null,
      });
    }
    return {
      ...{ nodes, edges, frames },
      ...(loose ? { looseLane: toLane(loose, undefined) } : {}),
      ...(graph.notes ? { notes: noteBoxes } : {}),
    };
  },
};
