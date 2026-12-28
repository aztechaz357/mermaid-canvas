import { barsIn, depthAt } from '../domain/activation.ts';
import type { FlowEdge, FlowGraph, Note, SequenceStatement } from '../domain/graph.ts';
import { isBox, TITLE_KEY } from '../domain/sequence-box.ts';
import { type MessagePlace, resolvePlace } from '../domain/sequence-edit.ts';
import { alignedLayout } from './decision-layout.ts';
import { layoutGantt } from './gantt-layout.ts';
import { layoutJourney } from './journey-layout.ts';
import type {
  Box,
  EdgeRoute,
  GraphLayout,
  GraphSizes,
  LayoutEngine,
  MessageSlot,
  NoteBox,
  SequenceBoxPlace,
  SequenceCaption,
  SequenceFrameBox,
  Size,
} from './layout-engine.ts';
import { canJump } from './line-jumps.ts';
import { notePadding } from './note-shape.ts';
import { NUMBER_RADIUS } from './sequence-number.ts';
import { layoutTimeline } from './timeline-layout.ts';
import { USUAL_VIEW, type ViewSettings } from './view-settings.ts';

/** となりの参加者との、最小の間隔。 */
const COLUMN_GAP = 40;
/** メッセージの文字の左右に残す、線の長さ。 */
const LABEL_MARGIN = 16;
const ROW_GAP = 18;
/** 自分へのメッセージの、折り返しの大きさ。 */
export const LOOP = { width: 36, height: 24 };
/** 折り返しと、その文字の間隔。 */
const LOOP_GAP = 6;

/** 活性の帯の幅と、いちばん短い長さ。 */
export const BAR = { width: 10, height: 18 };
/** 短い帯を、最後の線から上に伸ばす長さ。 */
const BAR_LEAD = 6;

/** 枠と中身の間隔。入れ子では、この分ずつ外側に広がる。 */
const FRAME_GAP = 10;
/** 枠の種類を書く札と、題の行の高さ。 */
const TAB = { width: 50, height: 22 };
const CAPTION_GAP = 10;

/** 参加者の囲みと、中の参加者の間隔。 */
const BOX_PAD = 12;
/** となりの囲みや参加者との、囲みの外側の間隔。 */
const BOX_GAP = 16;

/** 番号の丸どうしの、縦の間隔。 */
const NUMBER_STEP = NUMBER_RADIUS * 2 + 2;

/** 縦の線と、その横に置くメモの間隔。2 人にかかるメモは、この分だけ外にはみ出す。 */
const NOTE_GAP = 25;
/** メモと、となりの縦の線の間隔。 */
const NOTE_MARGIN = 10;

// @trace SPEC-SEQ-002 SPEC-SEQ-009 SPEC-SEQ-010 SPEC-SEQ-012 SPEC-SEQ-014 SPEC-NOTE-001
/** 参加者を左から、メッセージを上から順に並べる。文字が収まるように、間を広げる。 */
export function layoutSequence(graph: FlowGraph, sizes: GraphSizes): GraphLayout {
  const columns = new Map(graph.nodes.map((n, i) => [n.id, i]));
  const sizeOf = (id: string) => sizes.nodes.get(id) ?? { width: 0, height: 0 };
  const statements = graph.sequence?.statements ?? [];
  const captionSize = (id: string) => sizes.frameTitles.get(id);
  const rowHeight = (id: string) => Math.max(TAB.height, (captionSize(id)?.height ?? 0) + 6);

  /** 参加者のいる囲みと、その左右の端の列 */
  const boxes = (graph.sequence?.boxes ?? []).flatMap(({ key, members, isDrawn }) => {
    const at = members.map((id) => columns.get(id) ?? 0);
    if (!isDrawn || at.length === 0) return [];
    const [first, last] = [Math.min(...at), Math.max(...at)];
    const inside = graph.nodes.slice(first, last + 1).map((n) => sizeOf(n.id).width);
    const least = inside.reduce((sum, w) => sum + w, COLUMN_GAP * (last - first) + BOX_PAD * 2);
    const needs = (captionSize(key)?.width ?? 0) + BOX_PAD * 2;
    // 見出しのほうが広ければ、左右に同じだけ広げる
    return [{ key, first, last, needs, spare: Math.max(0, (needs - least) / 2) }];
  });
  const title = statements.find((s) => s.key === TITLE_KEY)?.frame?.title;
  const titleHeight = title ? rowHeight(TITLE_KEY) + CAPTION_GAP : 0;
  const headHeight = Math.max(0, ...boxes.map((b) => rowHeight(b.key)));
  const top =
    titleHeight +
    (boxes.length > 0 ? headHeight + BOX_PAD : 0) +
    Math.max(0, ...graph.nodes.map((n) => sizeOf(n.id).height));

  const parents = new Map(statements.flatMap((s) => (s.key === null ? [] : [[s.key, s]])));
  /** 文が入っている枠を、内側から。区切りは除く */
  const framesAround = (s: SequenceStatement): SequenceStatement[] => {
    const parent = parents.get(s.parent);
    if (!parent) return [];
    return [
      ...(parent.kind === 'block' && parent.frame && !isBox(parent) ? [parent] : []),
      ...framesAround(parent),
    ];
  };
  const deepest = Math.max(0, ...statements.map((s) => framesAround(s).length));

  /** 左右の端の参加者の中心から、メモの左右の端までの長さ。`needs` は、文字に要る幅 */
  const noteReach = (note: Note) => {
    const at = note.targets.map((id) => columns.get(id) ?? 0);
    const [left, right] = [Math.min(...at), Math.max(...at)];
    const text = sizes.notes?.get(note.id);
    const padding = notePadding(graph) * 2;
    const needs = (text?.width ?? 0) + padding;
    const common = { left, right, needs, height: (text?.height ?? 0) + padding };
    if (left !== right) return { ...common, before: NOTE_GAP, after: NOTE_GAP };
    const width = Math.max(needs, sizeOf(note.targets[0] ?? '').width);
    if (note.side === 'left') return { ...common, before: NOTE_GAP + width, after: -NOTE_GAP };
    if (note.side === 'right') return { ...common, before: -NOTE_GAP, after: NOTE_GAP + width };
    return { ...common, before: width / 2, after: width / 2 };
  };
  const reaches = (graph.notes ?? []).map(noteReach);

  const centers: number[] = [];
  /** 囲みの左右の端。右端の参加者の場所が決まってから使う */
  const spanOf = ({ first, last, needs, spare }: (typeof boxes)[number]) => {
    const half = (column: number) => sizeOf(graph.nodes[column]?.id ?? '').width / 2;
    const left = (centers[first] ?? 0) - half(first) - BOX_PAD - spare;
    return { left, right: Math.max((centers[last] ?? 0) + half(last) + BOX_PAD, left + needs) };
  };
  graph.nodes.forEach(({ id }, column) => {
    const previous = graph.nodes[column - 1];
    let x = sizeOf(id).width / 2;
    // 入れ子の枠が、左にはみ出さないようにする
    if (column === 0) x = Math.max(x, NUMBER_RADIUS + FRAME_GAP * deepest);
    if (previous) x += (centers[column - 1] ?? 0) + sizeOf(previous.id).width / 2 + COLUMN_GAP;
    for (const { id: edgeId, from, to } of graph.edges) {
      const ends = [columns.get(from) ?? 0, columns.get(to) ?? 0];
      const [left, right] = [Math.min(...ends), Math.max(...ends)];
      const isLoop = left === right;
      if (isLoop ? left !== column - 1 : right !== column) continue;
      const label = (sizes.edgeLabels.get(edgeId)?.width ?? 0) + LABEL_MARGIN * 2;
      x = Math.max(x, (centers[left] ?? 0) + label + (isLoop ? LOOP.width : 0));
    }
    const before = centers[column - 1] ?? 0;
    const opening = boxes.filter((b) => b.first === column);
    const reach = sizeOf(id).width / 2 + Math.max(0, ...opening.map((b) => BOX_PAD + b.spare));
    if (opening.length > 0)
      x = Math.max(x, reach + (previous ? before + sizeOf(previous.id).width / 2 + BOX_GAP : 0));
    for (const b of boxes) if (b.last < column) x = Math.max(x, spanOf(b).right + BOX_GAP + reach);
    for (const note of reaches) {
      if (note.left === column) {
        const room = previous ? before + NOTE_MARGIN : FRAME_GAP * deepest;
        x = Math.max(x, room + note.before);
      }
      if (note.right === column - 1) x = Math.max(x, before + note.after + NOTE_MARGIN);
      if (note.left < column && note.right === column) {
        x = Math.max(x, (centers[note.left] ?? 0) + note.needs - NOTE_GAP * 2);
      }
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
  let width = Math.max(
    0,
    ...[...nodes.values()].map((b) => b.x + b.width),
    ...boxes.map((b) => spanOf(b).right),
  );
  const edges = new Map<string, EdgeRoute>();
  let lastNumber = Number.NEGATIVE_INFINITY;
  /** 番号の丸が前の丸と重ならないように、線を下げる量。`line` は線の始まりの高さ */
  const dropFor = (number: string | undefined, line: number) => {
    if (number === undefined) return 0;
    const drop = Math.max(0, lastNumber + NUMBER_STEP - line);
    lastNumber = line + drop;
    return drop;
  };
  // 終わりのない帯は、Mermaid と同じく描かない
  const spans = barsIn(statements).filter((b) => b.end !== null);
  const barX = ({ id, depth }: (typeof spans)[number]) =>
    (centers[columns.get(id) ?? -1] ?? 0) + ((depth - 1) * BAR.width) / 2;
  /** 文ごとの、その文が終わった所の線の高さ */
  const ends: number[] = [];
  let line = top;
  const notes = new Map<string, NoteBox>();
  const slots: MessageSlot[] = [];
  const frames: FrameDraft[] = [];
  const open: FrameDraft[] = [];
  /** 開いている枠を、中身が収まるまで左右に広げる。外側ほど広くする */
  const cover = (left: number, right: number) => {
    open.forEach((frame, i) => {
      const gap = FRAME_GAP * (open.length - i);
      frame.left = Math.min(frame.left, left - gap);
      frame.right = Math.max(frame.right, right + gap);
    });
  };
  const addCaption = (frame: FrameDraft, statement: SequenceStatement) => {
    const size = sizes.frameTitles.get(statement.key ?? '');
    const height = Math.max(TAB.height, (size?.height ?? 0) + 6);
    const text = statement.frame?.title ?? '';
    frame.captions.push({ id: statement.key ?? '', text, y, height, size });
    y += height + CAPTION_GAP;
  };
  const close = () => {
    const frame = open.pop();
    if (!frame) return;
    // 中身がなくても、札と題が収まる大きさにする
    const needs = frame.captions.map(({ size }, i) =>
      size ? size.width + FRAME_GAP * 2 + (i === 0 ? frame.tabWidth : 0) : frame.tabWidth,
    );
    if (frame.right < frame.left) {
      frame.left = (centers[0] ?? 0) - FRAME_GAP;
      frame.right = frame.left;
    }
    frame.right = Math.max(frame.right, frame.left + Math.max(frame.tabWidth, ...needs));
    frame.bottom = y - ROW_GAP + FRAME_GAP;
    cover(frame.left, frame.right);
    width = Math.max(width, frame.right);
    y = frame.bottom + ROW_GAP;
    slots.push({ y: frame.bottom, place: { id: frame.key, side: 'after' } });
  };
  statements.forEach((statement, index) => {
    const { edgeId, frame, kind } = statement;
    const around = framesAround(statement).length;
    while (open.length > around) close();
    const inside = open.at(-1);
    const into = { y, place: { id: statement.key ?? '', side: 'into' } } as const;
    if (frame && kind === 'section' && inside) {
      slots.push(into);
      addCaption(inside, statement);
    } else if (frame && kind === 'block' && !isBox(statement)) {
      const tabWidth = Math.max(TAB.width, frame.word.length * 8 + 12);
      const draft: FrameDraft = {
        ...{ key: statement.key ?? '', word: frame.word, color: '', tabWidth, captions: [] },
        ...{ top: y, bottom: y, left: Number.POSITIVE_INFINITY, right: Number.NEGATIVE_INFINITY },
      };
      slots.push(into);
      frames.push(draft);
      open.push(draft);
      if (frame.word === 'rect') {
        draft.color = frame.title;
        y += FRAME_GAP;
      } else addCaption(draft, statement);
    }
    const edge = graph.edges.find((e) => e.id === edgeId);
    if (edge) {
      place(edge, index);
      slots.push({ y: line, place: { id: edge.id, side: 'after' } });
    }
    if (statement.note) placeNote(statement.note);
    ends.push(line);
  });
  while (open.length > 0) close();
  function placeNote(note: Note) {
    const { left, right, before, after, height } = noteReach(note);
    const x = (centers[left] ?? 0) - before;
    const end = (centers[right] ?? 0) + after;
    const box = { x, y, width: end - x, height };
    notes.set(note.id, { box, text: sizes.notes?.get(note.id)?.text ?? note.label, line: null });
    cover(x, end);
    width = Math.max(width, end);
    slots.push({ y: y + height / 2, place: { id: note.id, side: 'after' } });
    line = y + height;
    y = line + ROW_GAP;
  }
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
      cover(fromCenter - NUMBER_RADIUS, turn + labelWidth);
      y += height + ROW_GAP;
    } else {
      const toLine = (label?.height ?? 0) + 4;
      y += dropFor(edge.number, y + toLine);
      const labelCenter = label ? { x: (from + to) / 2, y: y + label.height / 2 } : null;
      y += toLine;
      const points = [from, to].map((x) => ({ x, y }));
      edges.set(edge.id, { points, labelCenter, ...badge(y) });
      line = y;
      cover(Math.min(fromCenter, toCenter), Math.max(fromCenter, toCenter));
      y += ROW_GAP;
    }
  }
  const bars = spans.map((b) => {
    const [start, end] = [ends[b.start] ?? top, ends[b.end ?? -1] ?? top];
    const place = { x: barX(b), width: BAR.width, participantIndex: columns.get(b.id) ?? 0 };
    // すぐに終わる活性も見えるようにする
    if (end - start < BAR.height) return { ...place, y: end - BAR_LEAD, height: BAR.height };
    return { ...place, y: start, height: end - start };
  });
  const height = y + ROW_GAP;
  /** 題や見出しを、その行の真ん中に置く */
  const captionOf = (id: string, row: Box): SequenceCaption => {
    const size = captionSize(id);
    const text = statements.find((s) => s.key === id)?.frame?.title ?? '';
    if (!size) return { id, text, ...row, title: null };
    const x = row.x + (row.width - size.width) / 2;
    return { id, text, ...row, title: { x, y: row.y + (row.height - size.height) / 2, ...size } };
  };
  const places = boxes.map((b): SequenceBoxPlace => {
    const { left: x, right } = spanOf(b);
    const row = { x, y: titleHeight, width: right - x };
    return {
      box: { ...row, height: height + BOX_PAD - titleHeight },
      color: statements.find((s) => s.key === b.key)?.frame?.color ?? '',
      caption: captionOf(b.key, { ...row, height: headHeight }),
    };
  });
  // 題が図より広ければ、左右に同じだけはみ出す
  const titleWidth = Math.max(width, captionSize(TITLE_KEY)?.width ?? 0);
  const titleRow = { x: (width - titleWidth) / 2, y: 0, width: titleWidth };
  const lifelines = centers.map((x) => ({ x, top, bottom: height }));
  return {
    nodes,
    edges,
    frames: new Map(),
    notes,
    sequence: {
      lifelines,
      bars,
      frames: frames.map(toFrameBox),
      boxes: places,
      ...(title
        ? { title: captionOf(TITLE_KEY, { ...titleRow, height: rowHeight(TITLE_KEY) }) }
        : {}),
      slots,
      size: { width, height: height + (boxes.length > 0 ? BOX_PAD : 0) },
    },
  };
}

// @trace SPEC-SEQ-022
/** その高さから足すメッセージの場所。最後のものより下なら `undefined` で、本文の最後に足す。 */
export function messagePlaceAt(slots: readonly MessageSlot[], y: number): MessagePlace | undefined {
  const at = slots.findLastIndex((s) => s.y <= y);
  if (at === slots.length - 1) return undefined;
  return slots[at]?.place ?? 'top';
}

/** これより短く引いたときは、押しただけと同じにする。 */
const MIN_PULL = 10;

// @trace SPEC-SEQ-024
/** 自分のライフラインの上を引いた範囲。上へ引いても、上を始まりにする。短すぎれば `null`。 */
export function selfPull(from: number, to: number): { top: number; bottom: number } | null {
  if (Math.abs(to - from) < MIN_PULL) return null;
  return { top: Math.min(from, to), bottom: Math.max(from, to) };
}

/** その高さから足すとき、続いている参加者の活性の数。 */
export function activationDepthAt(
  { sequence }: FlowGraph,
  layout: GraphLayout,
  id: string,
  y: number,
): number {
  const statements = sequence?.statements ?? [];
  const place = messagePlaceAt(layout.sequence?.slots ?? [], y);
  const slot = place && resolvePlace(statements, place);
  return slot ? depthAt(statements, id, slot.index) : 0;
}

/** 大きさを決めている途中の枠。 */
type FrameDraft = {
  readonly key: string;
  readonly word: string;
  color: string;
  readonly tabWidth: number;
  readonly top: number;
  bottom: number;
  left: number;
  right: number;
  readonly captions: {
    readonly id: string;
    readonly text: string;
    readonly y: number;
    readonly height: number;
    readonly size: Size | undefined;
  }[];
};

function toFrameBox(draft: FrameDraft): SequenceFrameBox {
  const { word, color, tabWidth, top, bottom, left: x, right } = draft;
  const width = right - x;
  return {
    word,
    color,
    box: { x, y: top, width, height: bottom - top },
    tab: { x, y: top, width: tabWidth, height: TAB.height },
    captions: draft.captions.map(({ id, text, y, height, size }, i) => {
      // 枠の題は、札の右の残りの真ん中に置く
      const start = i === 0 ? x + tabWidth : x;
      const center = (start + right) / 2;
      const place = {
        x: center - (size?.width ?? 0) / 2,
        y: y + (height - (size?.height ?? 0)) / 2,
      };
      return { id, text, x, y, width, height, title: size ? { ...place, ...size } : null };
    }),
  };
}

/** 図の種類に合った配置をする。 */
export function layoutDiagram(
  engine: LayoutEngine,
  graph: FlowGraph,
  sizes: GraphSizes,
  settings: ViewSettings = USUAL_VIEW,
): GraphLayout {
  if (graph.timeline) return layoutTimeline(graph.timeline, sizes);
  if (graph.journey) return layoutJourney(graph.journey, sizes);
  if (graph.gantt) return layoutGantt(graph, graph.gantt, sizes);
  if (graph.sequence) return layoutSequence(graph, sizes);
  const { toCorners, toFlow, hasJumps } = settings;
  const layout =
    toCorners || toFlow
      ? alignedLayout(engine, graph, sizes, settings)
      : engine.layout(graph, sizes);
  return hasJumps && canJump(graph) ? { ...layout, hasJumps } : layout;
}
