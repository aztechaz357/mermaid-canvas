import type { FlowEdge, FlowGraph, FlowNode, Frame, Paint, Point } from '../domain/graph.ts';
import { c4Caption } from './c4-caption.ts';
import { CLASS_PADDING, type ClassRow, classRows } from './class-box.ts';
import { entityCells } from './entity-box.ts';
import { frameRects, NODE_FILL, NODE_STROKE, paletteColors } from './frame-shape.ts';
import {
  BAND_FILLS,
  barLook,
  diamondPoints,
  GRID,
  SHADE,
  TICK_FONT,
  TODAY,
} from './gantt-shape.ts';
import { ACTOR_HEIGHT, actorPath, centerOf, cylinderPath } from './geometry.ts';
import { drawCard, drawJourney, type JourneyDrawing } from './journey-layout.ts';
import type {
  Box,
  EdgeRoute,
  FrameBox,
  GanttLayout,
  GraphLayout,
  NoteBox,
  SequenceFrameBox,
  Size,
} from './layout-engine.ts';
import { lineJumps } from './line-jumps.ts';
import {
  NOTE_FILL,
  NOTE_INK,
  NOTE_STROKE,
  type NoteLook,
  noteLines,
  noteLook,
} from './note-shape.ts';
import { requirementColors, requirementRows } from './requirement-box.ts';
import {
  ARROW_HEAD,
  endMarks,
  HEAD_PATHS,
  type HeadShape,
  type LineJump,
  lineStyle,
  middleOf,
  routePath,
} from './route-path.ts';
import { BOX_STROKE, boxFill, captionText, rectColor, tabPath } from './sequence-frame-shape.ts';
import { NUMBER_RADIUS, numberFont } from './sequence-number.ts';
import { textLines } from './text-lines.ts';
import { drawTimeline, drawTimelineCard } from './timeline-layout.ts';

export type SvgStyle = {
  readonly fontFamily: string;
  readonly edgeLabels: ReadonlyMap<string, Size>;
  readonly entityWidths?: ReadonlyMap<string, readonly number[]>;
  /** 折り返したノードの文字。なければ名前のまま */
  readonly nodeTexts?: ReadonlyMap<string, string>;
};
export type SvgImage = Size & { readonly svg: string };

const MARGIN = 16;
const BORDER = 2;
const NODE_FONT = 14;
const EDGE_FONT = 13;
const END_FONT = 12;
// 画面の配色（app.css）と同じもの
const INK = '#1f2430';
const LINE = '#1f2240';
const LIFELINE = '#a9b0c0';
const strokeWidth = `stroke-width="${BORDER}"`;

/** XML に書けない文字を除き、記号を置き換える。 */
function escapeXml(text: string): string {
  return (
    text
      .toWellFormed()
      // biome-ignore lint/suspicious/noControlCharactersInRegex: XML で禁じられた制御文字を除く
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
  );
}

function writeText(label: string, center: Point, fontSize: number, color?: string): string {
  if (label === '') return '';
  const lines = textLines(label, center, fontSize).map(
    ({ text, x, y }) => `<tspan x="${x}" y="${y}">${escapeXml(text)}</tspan>`,
  );
  const fill = color ? ` fill="${color}"` : '';
  return `<text font-size="${fontSize}"${fill} xml:space="preserve">${lines.join('')}</text>`;
}

const journeySvg: JourneyDrawing<string> = {
  rect: ({ x, y, width, height }, fill, stroke) =>
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="6" fill="${fill}" stroke="${stroke}"/>`,
  circle: (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`,
  path: (d, stroke, dash) =>
    `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="1.5"${dash ? ' stroke-dasharray="4 4"' : ''}/>`,
  text: (label, at, size, fill) => `<g fill="${fill}">${writeText(label, at, size)}</g>`,
};

function writeShape(
  { x, y, width, height }: Box,
  shape: FlowNode['shape'],
  { fill = NODE_FILL, stroke = NODE_STROKE }: Paint = {},
): string {
  const paint = `fill="${fill}" stroke="${stroke}" ${strokeWidth}`;
  if (shape === 'diamond') {
    const [cx, cy] = [x + width / 2, y + height / 2];
    return `<polygon points="${cx},${y} ${x + width},${cy} ${cx},${y + height} ${x},${cy}" ${paint}/>`;
  }
  // 画面の枠線は箱の内側に付くので、線の太さの半分だけ内側に描く
  const half = BORDER / 2;
  const inner = { x: x + half, y: y + half, width: width - BORDER, height: height - BORDER };
  if (shape === 'circle') {
    const { x: cx, y: cy } = centerOf(inner);
    return `<ellipse cx="${cx}" cy="${cy}" rx="${inner.width / 2}" ry="${inner.height / 2}" ${paint}/>`;
  }
  if (shape === 'start' || shape === 'end') {
    const { x: cx, y: cy } = centerOf(inner);
    const circle = (r: number, style: string) =>
      `<ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${r}" ${style}/>`;
    const r = inner.width / 2;
    if (shape === 'start') return circle(r, `fill="${INK}"`);
    const ring = `fill="#fff" stroke="${INK}" stroke-width="${BORDER}"`;
    return circle(r, ring) + circle(r - 4, `fill="${INK}"`);
  }
  if (shape === 'bar') {
    return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="2" fill="${INK}"/>`;
  }
  if (shape === 'actor') return `<path d="${actorPath(inner)}" ${paint}/>`;
  if (shape === 'cylinder') return `<path d="${cylinderPath(inner)}" ${paint}/>`;
  const rect = `x="${inner.x}" y="${inner.y}" width="${inner.width}" height="${inner.height}"`;
  const extra = {
    rectangle: '',
    rounded: ' rx="11"',
    class: '',
    entity: '',
    requirement: '',
    element: '',
    other: ' stroke-dasharray="4 3"',
    // ガントチャートの棒は `writeTask` で描く
    task: '',
    milestone: '',
    vert: '',
  }[shape];
  return `<rect ${rect}${extra} ${paint}/>`;
}

const LOOKS: Readonly<Record<ClassRow['look'], string>> = {
  normal: '',
  bold: ' font-weight="700"',
  italic: ' font-style="italic"',
  underline: ' text-decoration="underline"',
};

type Rows = {
  readonly rows: readonly Omit<ClassRow, 'member'>[];
  readonly dividers: readonly number[];
};

/** 行と区切りの線のある箱。 */
function writeRows(
  box: Box,
  { rows, dividers }: Rows,
  { fill, stroke }: { readonly fill: string; readonly stroke: string },
): string {
  const lines = dividers.map((y) => {
    const at = `y1="${box.y + y}" y2="${box.y + y}"`;
    return `<line x1="${box.x}" x2="${box.x + box.width}" ${at} stroke="${stroke}"/>`;
  });
  const texts = rows.map(({ text, y, align, look }) => {
    const x = align === 'middle' ? box.x + box.width / 2 : box.x + CLASS_PADDING;
    const place = `x="${x}" y="${box.y + y + NODE_FONT * 0.35}" font-size="${NODE_FONT}"`;
    const style = `text-anchor="${align}"${LOOKS[look]} xml:space="preserve"`;
    return `<text ${place} ${style}>${escapeXml(text)}</text>`;
  });
  const half = BORDER / 2;
  const place = `x="${box.x + half}" y="${box.y + half}"`;
  const size = `width="${box.width - BORDER}" height="${box.height - BORDER}"`;
  const rect = `<rect ${place} ${size} fill="${fill}" stroke="${stroke}" ${strokeWidth}/>`;
  return rect + lines.join('') + texts.join('');
}

function writeEntity(box: Box, node: FlowNode, widths: readonly number[], index: number): string {
  const { fill, stroke } = paletteColors(index);
  const { title, cells, dividers, columnLines, height } = entityCells(
    node.label,
    node.attributes ?? [],
    widths,
  );
  const half = BORDER / 2;
  const line = (x1: number, y1: number, x2: number, y2: number) =>
    `<line x1="${box.x + x1}" y1="${box.y + y1}" x2="${box.x + x2}" y2="${box.y + y2}" stroke="${stroke}"/>`;
  const top = dividers[0] ?? height;
  const text = (x: number, y: number, written: string, extra: string) =>
    `<text x="${x}" y="${box.y + y + NODE_FONT * 0.35}" font-size="${NODE_FONT}" ${extra} xml:space="preserve">${escapeXml(written)}</text>`;
  const place = `x="${box.x + half}" y="${box.y + half}"`;
  const size = `width="${box.width - BORDER}" height="${box.height - BORDER}"`;
  return [
    // 名前の欄を箱の色、表を白で塗り、縁はその上に描く
    `<rect ${place} ${size} fill="#fff"/>`,
    `<rect ${place} width="${box.width - BORDER}" height="${top - half}" fill="${fill}"/>`,
    ...dividers.map((y) => line(0, y, box.width, y)),
    ...columnLines.map((x) => line(x, top, x, height)),
    `<rect ${place} ${size} fill="none" stroke="${stroke}" ${strokeWidth}/>`,
    ...title.map((t) =>
      text(box.x + box.width / 2, t.y, t.text, 'text-anchor="middle" font-weight="700"'),
    ),
    ...cells.map((c) => text(box.x + c.x, c.y, c.text, 'text-anchor="start"')),
  ].join('');
}

function labelBox(center: Point, { width, height }: Size): Box {
  return { x: center.x - width / 2, y: center.y - height / 2, width, height };
}

function writeFrame(
  { kind, title, paint }: Pick<Frame, 'kind' | 'title' | 'paint'>,
  index: number,
  frame: FrameBox,
): string {
  const rects = frameRects(kind, index, frame, paint).map((r) => {
    const place = `x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" rx="${r.radius}"`;
    const dash = r.dash ? ' stroke-dasharray="4 4"' : '';
    return `<rect ${place} fill="${r.fill}" stroke="${r.stroke}" stroke-width="${r.strokeWidth}"${dash}/>`;
  });
  if (!frame.title) return rects.join('');
  const center = centerOf(frame.title);
  const written = writeText(title, center, NODE_FONT, paint?.color);
  return (
    rects.join('') +
    (frame.turned ? `<g transform="rotate(-90 ${center.x} ${center.y})">${written}</g>` : written)
  );
}

/** シーケンス図の枠。`rect` は、ほかの枠と違って色の付いた四角だけ。 */
function writeSequenceFrame({ box, word, tab, captions }: SequenceFrameBox): string {
  if (word === 'rect') return '';
  const stroke = `stroke="${NODE_STROKE}" stroke-width="2"`;
  const place = `x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}"`;
  const lines = captions.slice(1).map(({ y }) => {
    const ends = `x1="${box.x}" y1="${y}" x2="${box.x + box.width}" y2="${y}"`;
    return `<line ${ends} ${stroke} stroke-dasharray="3 3"/>`;
  });
  const titles = captions.flatMap(({ title, text }) =>
    title ? [writeText(captionText(text), centerOf(title), NODE_FONT)] : [],
  );
  return [
    `<rect ${place} fill="none" ${stroke} stroke-dasharray="2 2"/>`,
    ...lines,
    `<path d="${tabPath(tab)}" fill="${NODE_FILL}" stroke="${NODE_STROKE}"/>`,
    writeText(word === 'par_over' ? 'par' : word, centerOf(tab), NODE_FONT),
    ...titles,
  ].join('');
}

/** ガントチャートの、棒の後ろに描くもの。 */
function writeChart(chart: GanttLayout): string {
  const { plot, bands, shaded, ticks, tickRows, today, titles } = chart;
  const rect = ({ x, y, width, height }: Box, fill: string) =>
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;
  const line = (x: number, stroke: string, width: number) =>
    `<line x1="${x}" x2="${x}" y1="${plot.y}" y2="${plot.y + plot.height}" stroke="${stroke}" stroke-width="${width}"/>`;
  return [
    ...bands.map((b) => rect(b, BAND_FILLS[b.slot % 2] ?? '#fff')),
    ...shaded.map((s) => rect(s, SHADE)),
    ...ticks.map(({ x }) => line(x, GRID, 1)),
    ...tickRows.flatMap((y) => ticks.map(({ x, label }) => writeText(label, { x, y }, TICK_FONT))),
    ...(today === null ? [] : [line(today, TODAY, 2)]),
    ...titles.map(({ text, at }) => writeText(text, at, NODE_FONT)),
  ].join('');
}

/** ガントチャートの棒と文字。 */
function writeTask(
  box: Box,
  shape: FlowNode['shape'],
  tags: readonly string[],
  text: string,
  side: 'inside' | 'right' | 'below',
): string {
  const { fill, stroke, strokeWidth } = barLook(tags);
  const paint = `fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"`;
  const center = centerOf(box);
  if (shape === 'vert') {
    const ends = `y1="${box.y}" y2="${box.y + box.height}"`;
    const below = { x: center.x, y: box.y + box.height + 40 };
    return `<line x1="${center.x}" x2="${center.x}" ${ends} stroke="${stroke}" stroke-width="3"/>${writeText(text, below, NODE_FONT)}`;
  }
  const { x, y, width, height } = box;
  const bar =
    shape === 'milestone'
      ? `<polygon points="${diamondPoints(box)}" ${paint}/>`
      : `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="4" ${paint}/>`;
  if (side === 'inside') return bar + writeText(text, center, NODE_FONT);
  const at = `x="${x + width + 6}" y="${center.y + NODE_FONT * 0.35}"`;
  return `${bar}<text ${at} font-size="${NODE_FONT}" text-anchor="start" xml:space="preserve">${escapeXml(text)}</text>`;
}

/** 線の始まりに置く、番号の丸。 */
function writeNumber(number: string, { x, y }: Point): string {
  const size = numberFont(number);
  const at = `x="${x}" y="${y + size * 0.35}" font-size="${size}"`;
  return `<circle cx="${x}" cy="${y}" r="${NUMBER_RADIUS}" fill="${LINE}"/><text ${at} fill="#fff">${number}</text>`;
}

function writeHead(head: HeadShape): string {
  const { length, width } = ARROW_HEAD;
  const paint =
    head === 'arrow' ? `fill="${LINE}"` : `fill="none" stroke="${LINE}" stroke-width="2"`;
  return `<marker id="${head}" markerUnits="userSpaceOnUse" markerWidth="${length}" markerHeight="${width}" refX="1" refY="${width / 2}" orient="auto"><path d="${HEAD_PATHS[head]}" ${paint}/></marker>`;
}

function writeEdge(
  edge: FlowEdge,
  route: EdgeRoute,
  label: Box | null,
  hasBorder: boolean,
  jumps: readonly LineJump[] | undefined,
): string {
  const style = lineStyle(edge.kind);
  const dash = style.dash ? ' stroke-dasharray="4 4"' : '';
  const head = style.head ? ` marker-end="url(#${style.head})"` : '';
  const { relation } = edge;
  const path = routePath(route, style.head !== null, relation, jumps);
  const marks = (relation ? endMarks(route, relation) : []).map(
    (m) =>
      `<path d="${m.path}" fill="${m.hollow ? '#fff' : LINE}" stroke="${LINE}" stroke-width="${m.hollow ? 2 : 1}"/>`,
  );
  const ends = [
    [relation?.startText, route.startLabel] as const,
    [relation?.endText, route.endLabel] as const,
  ].map(([text, at]) => (text && at ? writeText(text, at, END_FONT) : ''));
  const badge = edge.number && route.badge ? writeNumber(edge.number, route.badge) : '';
  const line = `<path d="${path}" fill="none" stroke="${LINE}" stroke-width="${style.width}"${dash}${head}/>${marks.join('')}${ends.join('')}${badge}`;
  if (!label) return line;
  const { x, y, width, height } = label;
  const border = hasBorder ? ` rx="6" stroke="${LINE}"` : '';
  const back = `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="#fff"${border}/>`;
  return `${line}\n${back}${writeText(c4Caption(edge), centerOf(label), EDGE_FONT)}`;
}

function writeNote(note: NoteBox, look: NoteLook): string {
  const { x, y, width, height } = note.box;
  const path = note.line && routePath(note.line, false);
  const line = path
    ? `<path d="${path}" fill="none" stroke="${LINE}" stroke-width="2" stroke-dasharray="${look.dash}"/>`
    : '';
  const place = `x="${x}" y="${y}" width="${width}" height="${height}"`;
  const box = `<rect ${place} fill="${NOTE_FILL}" stroke="${NOTE_STROKE}" stroke-width="${look.borderWidth}"/>`;
  const spans = noteLines(note, look).map(
    (l) => `<tspan x="${l.x}" y="${l.y}">${escapeXml(l.text)}</tspan>`,
  );
  const style = `font-size="${NODE_FONT}" fill="${NOTE_INK}" text-anchor="${look.align}"`;
  return `${line}${box}<text ${style}>${spans.join('')}</text>`;
}

// @trace SPEC-EXPORT-001 SPEC-SEQ-014 SPEC-SEQ-017 SPEC-CLASS-008 SPEC-NOTE-006 SPEC-ER-008 SPEC-MIND-008 SPEC-GANTT-008 SPEC-JOURNEY-008 SPEC-TIMELINE-008
/** 画面と同じ配置と見た目の、単独で開ける SVG を作る。 */
export function toSvg(graph: FlowGraph, layout: GraphLayout, style: SvgStyle): SvgImage {
  const covered: Box[] = [];
  const parts: string[] = [];
  if (layout.timeline) {
    covered.push({ x: 0, y: 0, ...layout.timeline.size });
    parts.push(drawTimeline(layout.timeline, journeySvg).join(''));
    for (const card of layout.timeline.cards)
      parts.push(drawTimelineCard(card, journeySvg).join(''));
  }
  if (layout.journey) {
    covered.push({ x: 0, y: 0, ...layout.journey.size });
    parts.push(drawJourney(layout.journey, journeySvg).join(''));
    for (const card of layout.journey.cards) parts.push(drawCard(card, journeySvg).join(''));
  }
  if (layout.gantt) {
    covered.push({ x: 0, y: 0, ...layout.gantt.size });
    parts.push(writeChart(layout.gantt));
  }
  const tagsOf = new Map(graph.gantt?.tasks.map((t) => [t.id, t.tags]));
  for (const { box, color, caption } of layout.sequence?.boxes ?? []) {
    covered.push(box);
    const place = `x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}"`;
    parts.push(`<rect ${place} fill="${boxFill(color)}" stroke="${BOX_STROKE}"/>`);
    if (caption.title) parts.push(writeText(caption.text, centerOf(caption.title), NODE_FONT));
  }
  const heading = layout.sequence?.title;
  if (heading?.title) {
    covered.push(heading.title);
    parts.push(writeText(heading.text, centerOf(heading.title), NODE_FONT));
  }
  const frames = layout.sequence?.frames ?? [];
  for (const { box, word, color } of frames) {
    covered.push(box);
    if (word !== 'rect') continue;
    const { x, y, width, height } = box;
    const place = `x="${x}" y="${y}" width="${width}" height="${height}"`;
    parts.push(`<rect ${place} fill="${rectColor(color)}"/>`);
  }
  for (const { x, top, bottom } of layout.sequence?.lifelines ?? []) {
    covered.push({ x, y: top, width: 0, height: bottom - top });
    parts.push(`<line x1="${x}" y1="${top}" x2="${x}" y2="${bottom}" stroke="${LIFELINE}"/>`);
  }
  for (const bar of layout.sequence?.bars ?? []) {
    const { x, y, width, height } = bar;
    covered.push(bar);
    const { fill, stroke } = paletteColors(bar.participantIndex);
    parts.push(
      `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}" stroke="${stroke}"/>`,
    );
  }
  parts.push(...frames.map(writeSequenceFrame));
  if (layout.looseLane) {
    covered.push(layout.looseLane);
    parts.push(writeFrame({ kind: 'lane', title: '' }, graph.frames.length, layout.looseLane));
  }
  graph.frames.forEach((frame, i) => {
    const box = layout.frames.get(frame.id);
    if (!box) return;
    covered.push(box);
    parts.push(writeFrame(frame, i, box));
  });
  const jumps = layout.hasJumps ? lineJumps(layout.edges) : null;
  for (const edge of graph.edges) {
    const route = layout.edges.get(edge.id);
    if (!route) continue;
    const size = style.edgeLabels.get(edge.id);
    const label = size ? labelBox(route.labelCenter ?? middleOf(route.points), size) : null;
    covered.push(...route.points.map((p) => ({ ...p, width: 0, height: 0 })));
    if (label) covered.push(label);
    if (route.badge) {
      covered.push(labelBox(route.badge, { width: NUMBER_RADIUS * 2, height: NUMBER_RADIUS * 2 }));
    }
    parts.push(writeEdge(edge, route, label, !graph.sequence, jumps?.get(edge.id)));
  }
  for (const [i, node] of graph.nodes.entries()) {
    if (layout.journey || layout.timeline) continue;
    const { id, label, shape, classBox, requirement } = node;
    const box = layout.nodes.get(id);
    if (!box) continue;
    covered.push(box);
    const side = layout.gantt?.labels.get(id);
    if (side) {
      const text = style.nodeTexts?.get(id) ?? label;
      parts.push(writeTask(box, shape, tagsOf.get(id) ?? [], text, side));
      continue;
    }
    if (shape === 'entity') {
      parts.push(writeEntity(box, node, style.entityWidths?.get(id) ?? [], i));
      continue;
    }
    if (requirement) {
      const colors = requirementColors(requirement);
      parts.push(writeRows(box, requirementRows(node, requirement), colors));
      continue;
    }
    if (classBox) {
      parts.push(writeRows(box, classRows(label, classBox), paletteColors(i)));
      continue;
    }
    // 人の名前は、絵の下に書く
    const drop = shape === 'actor' ? ACTOR_HEIGHT : 0;
    const place = { ...box, y: box.y + drop, height: box.height - drop };
    const shown = style.nodeTexts?.get(id) ?? c4Caption(node);
    parts.push(
      writeShape(box, shape, graph.sequence ? paletteColors(i) : node.paint) +
        writeText(shown, centerOf(place), NODE_FONT, node.paint?.color),
    );
  }
  for (const note of layout.notes?.values() ?? []) {
    covered.push(note.box);
    for (const p of note.line?.points ?? []) covered.push({ ...p, width: 0, height: 0 });
    parts.push(writeNote(note, noteLook(graph)));
  }
  if (covered.length === 0) covered.push({ x: 0, y: 0, width: 0, height: 0 });

  const edgeOf = (pick: (b: Box) => number, choose: (a: number, b: number) => number) =>
    covered.map(pick).reduce(choose);
  const min = (a: number, b: number) => Math.min(a, b);
  const max = (a: number, b: number) => Math.max(a, b);
  const x = Math.floor(edgeOf((b) => b.x, min)) - MARGIN;
  const y = Math.floor(edgeOf((b) => b.y, min)) - MARGIN;
  const width = Math.ceil(edgeOf((b) => b.x + b.width, max)) + MARGIN - x;
  const height = Math.ceil(edgeOf((b) => b.y + b.height, max)) + MARGIN - y;
  const font = escapeXml(style.fontFamily).replaceAll('"', '&quot;');
  const used = new Set(graph.edges.map((e) => lineStyle(e.kind).head));
  const heads = (['arrow', 'cross', 'open'] as const).filter((h) => h === 'arrow' || used.has(h));
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${width} ${height}">`,
    `<defs>${heads.map(writeHead).join('')}</defs>`,
    // 暗い背景に貼っても読めるように、白で塗る
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="#fff"/>`,
    `<g font-family="${font}" fill="${INK}" text-anchor="middle">`,
    ...parts,
    '</g>',
    '</svg>',
    '',
  ].join('\n');
  return { svg, width, height };
}
