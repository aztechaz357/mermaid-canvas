import { c4Caption } from '../application/c4-caption.ts';
import { CLASS_PADDING, classRows } from '../application/class-box.ts';
import { entityCells, entityColumns, entityWidth } from '../application/entity-box.ts';
import { TICK_FONT } from '../application/gantt-shape.ts';
import { ACTOR_HEIGHT, CYLINDER_RIM } from '../application/geometry.ts';
import type { GraphSizes, Size } from '../application/layout-engine.ts';
import { STATE_NOTE_WIDTH, WRAP_WIDTH, wrapLines } from '../application/note-shape.ts';
import { requirementRows } from '../application/requirement-box.ts';
import { shownTitle } from '../application/sequence-frame-shape.ts';
import { LINE_HEIGHT } from '../application/text-lines.ts';
import type { EntityAttribute, FlowGraph, FlowNode, Note } from '../domain/graph.ts';

const MIN_WIDTH = 60;
/** Mermaid が、文字の短いノードにも取る幅。丸には使わない */
const MIN_TEXT = 120;
let context: CanvasRenderingContext2D | null = null;

function textSize(label: string, font = '14px'): Size {
  context ??= document.createElement('canvas').getContext('2d');
  const lines = label.split('\n');
  if (context) context.font = `${font} ${getComputedStyle(document.body).fontFamily}`;
  const width = Math.max(...lines.map((l) => context?.measureText(l).width ?? l.length * 14));
  return { width: Math.ceil(width), height: lines.length * LINE_HEIGHT };
}

/** エンティティの表の、列ごとのいちばん長い文字の幅 */
export function entityWidths(attributes: readonly EntityAttribute[] = []): number[] {
  return entityColumns(attributes).map((c) =>
    Math.max(0, ...attributes.map((a) => textSize(a[c]).width)),
  );
}

/** Mermaid がマインドマップの文字を折り返す幅（`MINDMAP_METRICS.maxNodeWidth`） */
const MINDMAP_WRAP = 200;

// @trace SPEC-MIND-001
/** ノードに出す文字。マインドマップは、本物と同じ幅で折り返す */
export function shownLabel(graph: FlowGraph, node: FlowNode): string {
  const label = c4Caption(node);
  if (graph.gantt) return label.replaceAll('\n', ' ');
  return graph.mindmap ? wrapLines(label, MINDMAP_WRAP, (s) => textSize(s).width) : label;
}

/** マインドマップの枝の大きさ。文字のまわりの余白は、本物の値に近づける */
function branchSize(graph: FlowGraph, node: FlowNode): Size {
  const text = textSize(shownLabel(graph, node));
  if (node.shape === 'circle') {
    const diameter = Math.ceil(Math.hypot(text.width, text.height)) + 20;
    return { width: diameter, height: diameter };
  }
  return { width: text.width + 40, height: text.height + 20 };
}

/** 文字の上下左右に余白を取った、四角いノード */
const boxSize = (text: Size, minText: number): Size => ({
  width: Math.max(MIN_WIDTH, Math.max(text.width, minText) + 32),
  height: text.height + 20,
});
/** フローチャートの四角いノードの大きさ */
export const plainNodeSize = (label: string): Size => boxSize(textSize(label), MIN_TEXT);

function nodeSize(graph: FlowGraph, node: FlowNode): Size {
  const { direction, sequence } = graph;
  if (graph.mindmap) return branchSize(graph, node);
  if (graph.gantt) return textSize(shownLabel(graph, node));
  const { label, shape, classBox, requirement, attributes = [] } = node;
  if (shape === 'entity') {
    const widths = entityWidths(attributes);
    const { height } = entityCells(label, attributes, widths);
    return { width: entityWidth(textSize(label, 'bold 14px').width, widths), height };
  }
  if (requirement) {
    const { rows, height } = requirementRows(node, requirement);
    const widths = rows.map(
      (r) => textSize(r.text, r.look === 'bold' ? 'bold 14px' : '14px').width,
    );
    return { width: Math.max(MIN_WIDTH, ...widths) + CLASS_PADDING * 2, height };
  }
  if (classBox) {
    const { rows, height } = classRows(label, classBox);
    const fonts = { normal: '14px', underline: '14px', bold: 'bold 14px', italic: 'italic 14px' };
    const widths = rows.map((r) => textSize(r.text, fonts[r.look]).width);
    return { width: Math.max(MIN_WIDTH, ...widths) + CLASS_PADDING * 2, height };
  }
  // 文字のない形
  if (shape === 'start' || shape === 'end') return { width: 22, height: 22 };
  // 流れの向きに対して、横向きに置く
  if (shape === 'bar')
    return direction === 'TB' || direction === 'BT'
      ? { width: 72, height: 10 }
      : { width: 10, height: 72 };
  if (shape === 'diamond' && label === '') return { width: 32, height: 32 };
  const text = textSize(c4Caption(node));
  const wide = sequence ? text.width : Math.max(text.width, MIN_TEXT);
  // 中の長方形は、幅と高さの和が外枠の幅を超えなければ収まる
  if (shape === 'diamond') {
    const side = wide + text.height + 24;
    return { width: side, height: side };
  }
  if (shape === 'actor') {
    return { width: Math.max(MIN_WIDTH, text.width + 8), height: ACTOR_HEIGHT + text.height + 4 };
  }
  // 楕円は、文字の四角がちょうど収まる大きさにする
  if (shape === 'circle' && graph.usecase) {
    return {
      width: Math.max(MIN_TEXT, Math.ceil(text.width * Math.SQRT2) + 16),
      height: Math.ceil(text.height * Math.SQRT2) + 16,
    };
  }
  if (shape === 'circle') {
    const diameter = Math.max(MIN_WIDTH, Math.ceil(Math.hypot(text.width, text.height)) + 16);
    return { width: diameter, height: diameter };
  }
  // 円柱は、文字を真ん中に置いたまま、上下の丸みの分だけ高くする
  const rims = shape === 'cylinder' ? CYLINDER_RIM * 2 : 0;
  const box = boxSize(text, sequence ? 0 : MIN_TEXT);
  return { ...box, height: box.height + rims };
}

/** 多重度の大きさ。線からの間は、配置の計算が空ける */
function endSize(text: string) {
  return { width: textSize(text, '12px').width + 4, height: 16 };
}

/** Mermaid が折り返すメモは、同じように折り返してから測る */
function noteSize(graph: FlowGraph, { label, wraps }: Note) {
  const limit = graph.state ? STATE_NOTE_WIDTH : wraps ? WRAP_WIDTH : null;
  const text = limit === null ? label : wrapLines(label, limit, (s) => textSize(s).width);
  return { ...textSize(text), text };
}

export function measureGraph(graph: FlowGraph): GraphSizes {
  return {
    nodes: new Map(graph.nodes.map((n) => [n.id, nodeSize(graph, n)])),
    edgeLabels: new Map(
      graph.edges
        .filter((e) => c4Caption(e) !== '')
        .map((e) => {
          const { width, height } = textSize(c4Caption(e));
          return [e.id, { width: width + 16, height: height + 4 }];
        }),
    ),
    endLabels: new Map(
      graph.edges.flatMap(({ id, relation }) => {
        if (!relation) return [];
        const { startText, endText } = relation;
        const start = startText ? { start: endSize(startText) } : {};
        return [[id, { ...start, ...(endText ? { end: endSize(endText) } : {}) }] as const];
      }),
    ),
    notes: new Map((graph.notes ?? []).map((n) => [n.id, noteSize(graph, n)])),
    ...(graph.timeline
      ? {
          timelineText: new Map([
            ...graph.timeline.sections.map((s) => [s.title, textSize(s.title)] as const),
            ...graph.nodes.map((n) => [n.label, textSize(n.label)] as const),
            [graph.timeline.title, textSize(graph.timeline.title, '18px')] as const,
          ]),
        }
      : {}),
    ...(graph.journey
      ? {
          journeyText: new Map([
            ...graph.journey.rows.map((r) => [r.title, textSize(r.title)] as const),
            ...graph.journey.tasks.flatMap((t) => t.actors.map((a) => [a, textSize(a)] as const)),
            [graph.journey.title, textSize(graph.journey.title, '18px')] as const,
          ]),
        }
      : {}),
    ...(graph.gantt
      ? {
          sectionWidth: Math.max(
            0,
            ...graph.gantt.rows.filter((r) => r.id === null).map((r) => textSize(r.title).width),
          ),
          tickWidth: Math.max(
            0,
            ...graph.gantt.ticks.map((t) => textSize(t.label, `${TICK_FONT}px`).width),
          ),
        }
      : {}),
    ...(graph.mindmap || graph.gantt
      ? { nodeTexts: new Map(graph.nodes.map((n) => [n.id, shownLabel(graph, n)])) }
      : {}),
    entityWidths: new Map(
      graph.nodes.flatMap((n) => (n.attributes ? [[n.id, entityWidths(n.attributes)]] : [])),
    ),
    frameTitles: new Map([
      ...graph.frames.filter((f) => f.title !== '').map((f) => [f.id, textSize(f.title)] as const),
      ...(graph.sequence?.statements ?? []).flatMap(({ key, frame }) =>
        key !== null && frame?.title ? [[key, textSize(shownTitle(frame))] as const] : [],
      ),
    ]),
  };
}
