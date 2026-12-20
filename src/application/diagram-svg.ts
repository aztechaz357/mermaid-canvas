import type { FlowEdge, FlowGraph, FlowNode, Point } from '../domain/graph.ts';
import { ACTOR_HEIGHT, actorPath, centerOf, cylinderPath } from './geometry.ts';
import type { Box, EdgeRoute, GraphLayout, Size } from './layout-engine.ts';
import { lineStyle, middleOf, routePath } from './route-path.ts';
import { textLines } from './text-lines.ts';

export type SvgStyle = {
  readonly fontFamily: string;
  readonly edgeLabels: ReadonlyMap<string, Size>;
};
export type SvgImage = Size & { readonly svg: string };

const MARGIN = 16;
const BORDER = 1.5;
const NODE_FONT = 14;
const EDGE_FONT = 13;
// 画面の配色（app.css）と同じもの
const INK = '#1f2430';
const LINE = '#555d70';
const LIFELINE = '#a9b0c0';
const SHAPE = `fill="#eef0fb" stroke="#4a5bb0" stroke-width="${BORDER}"`;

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

function writeText(label: string, center: Point, fontSize: number): string {
  if (label === '') return '';
  const lines = textLines(label, center, fontSize).map(
    ({ text, x, y }) => `<tspan x="${x}" y="${y}">${escapeXml(text)}</tspan>`,
  );
  return `<text font-size="${fontSize}" xml:space="preserve">${lines.join('')}</text>`;
}

function writeShape({ x, y, width, height }: Box, shape: FlowNode['shape']): string {
  if (shape === 'diamond') {
    const [cx, cy] = [x + width / 2, y + height / 2];
    return `<polygon points="${cx},${y} ${x + width},${cy} ${cx},${y + height} ${x},${cy}" ${SHAPE}/>`;
  }
  // 画面の枠線は箱の内側に付くので、線の太さの半分だけ内側に描く
  const half = BORDER / 2;
  const inner = { x: x + half, y: y + half, width: width - BORDER, height: height - BORDER };
  if (shape === 'circle') {
    const { x: cx, y: cy } = centerOf(inner);
    return `<ellipse cx="${cx}" cy="${cy}" rx="${inner.width / 2}" ry="${inner.height / 2}" ${SHAPE}/>`;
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
  if (shape === 'actor') return `<path d="${actorPath(inner)}" ${SHAPE}/>`;
  if (shape === 'cylinder') return `<path d="${cylinderPath(inner)}" ${SHAPE}/>`;
  const rect = `x="${inner.x}" y="${inner.y}" width="${inner.width}" height="${inner.height}"`;
  const extra = { rectangle: '', rounded: ' rx="11.25"', other: ' stroke-dasharray="4 3"' }[shape];
  return `<rect ${rect}${extra} ${SHAPE}/>`;
}

function labelBox(center: Point, { width, height }: Size): Box {
  return { x: center.x - width / 2, y: center.y - height / 2, width, height };
}

function writeEdge(edge: FlowEdge, route: EdgeRoute, label: Box | null): string {
  const style = lineStyle(edge.kind);
  const dash = style.dash ? ' stroke-dasharray="4 4"' : '';
  const head = style.head ? ' marker-end="url(#arrow)"' : '';
  const line = `<path d="${routePath(route.points)}" fill="none" stroke="${LINE}"${dash}${head}/>`;
  if (!label) return line;
  const { x, y, width, height } = label;
  const back = `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="#fff"/>`;
  return `${line}\n${back}${writeText(edge.label, centerOf(label), EDGE_FONT)}`;
}

// @trace SPEC-EXPORT-001
/** 画面と同じ配置と見た目の、単独で開ける SVG を作る。 */
export function toSvg(graph: FlowGraph, layout: GraphLayout, style: SvgStyle): SvgImage {
  const covered: Box[] = [];
  const parts: string[] = [];
  for (const { x, top, bottom } of layout.sequence?.lifelines ?? []) {
    covered.push({ x, y: top, width: 0, height: bottom - top });
    parts.push(`<line x1="${x}" y1="${top}" x2="${x}" y2="${bottom}" stroke="${LIFELINE}"/>`);
  }
  for (const edge of graph.edges) {
    const route = layout.edges.get(edge.id);
    if (!route) continue;
    const size = style.edgeLabels.get(edge.id);
    const label = size ? labelBox(route.labelCenter ?? middleOf(route.points), size) : null;
    covered.push(...route.points.map((p) => ({ ...p, width: 0, height: 0 })));
    if (label) covered.push(label);
    parts.push(writeEdge(edge, route, label));
  }
  for (const { id, label, shape } of graph.nodes) {
    const box = layout.nodes.get(id);
    if (!box) continue;
    covered.push(box);
    // 人の名前は、絵の下に書く
    const drop = shape === 'actor' ? ACTOR_HEIGHT : 0;
    const place = { ...box, y: box.y + drop, height: box.height - drop };
    parts.push(writeShape(box, shape) + writeText(label, centerOf(place), NODE_FONT));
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
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${width} ${height}">`,
    '<defs><marker id="arrow" markerWidth="18" markerHeight="18" viewBox="-10 -10 20 20" orient="auto">',
    `<path d="M-5,-4 L0,0 L-5,4 Z" fill="${LINE}" stroke="${LINE}" stroke-linejoin="round"/></marker></defs>`,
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
