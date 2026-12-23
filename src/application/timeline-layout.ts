import type { TimelineDetails, TimelineItem, TimelinePeriod } from '../domain/graph.ts';
import { centerOf } from './geometry.ts';
import type { JourneyDrawing } from './journey-layout.ts';
import type { Box, GraphLayout, GraphSizes, Size } from './layout-engine.ts';

type Band = { box: Box; label: string; color: string };
export type TimelineCard = Band & { id: string; event: boolean };
export type TimelineLayout = {
  size: Size;
  title: string;
  titleHeight: number;
  sections: Band[];
  cards: TimelineCard[];
  axis: string;
  connectors: string[];
};

const colors = ['#52469e', '#10736e', '#9c4b25', '#286199', '#973d67', '#4b7033'];
const gap = 16;

// @trace SPEC-TIMELINE-001 SPEC-TIMELINE-002
/** 時間軸の方向と、出来事を積む方向で計算する。TD では座標だけを入れ替え、文字は回さない。 */
export function layoutTimeline(details: TimelineDetails, sizes: GraphSizes): GraphLayout {
  const { vertical, title, periods } = details;
  const measure = (s: string) => sizes.timelineText?.get(s) ?? { width: s.length * 14, height: 20 };
  const titleHeight = title ? measure(title).height + 20 : 0;
  const along = (s: string) => (vertical ? measure(s).height + 22 : measure(s).width + 36);
  const across = (s: string) => (vertical ? measure(s).width + 36 : measure(s).height + 22);
  const box = (u: number, v: number, length: number, depth: number): Box =>
    vertical
      ? { x: v, y: u + titleHeight, width: depth, height: length }
      : { x: u, y: v + titleHeight, width: length, height: depth };
  const line = (u: number, v: number, du: number, dv: number) =>
    vertical ? `M${v} ${u + titleHeight} l${dv} ${du}` : `M${u} ${v + titleHeight} l${du} ${dv}`;
  const groups: { label: string | null; periods: TimelinePeriod[] }[] = details.sections.map(
    (s) => ({ label: s.title, periods: [] }),
  );
  const early: TimelinePeriod[] = [];
  for (const p of periods) (groups[p.section]?.periods ?? early).push(p);
  if (early.length) groups.unshift({ label: null, periods: early });
  const min = vertical ? 48 : 132;
  const band = details.sections.reduce((size, s) => Math.max(size, across(s.title)), 0);
  const top = band ? band + gap : 0;
  const depth = periods.reduce((size, p) => Math.max(size, across(p.label)), vertical ? 112 : 48);
  const axisAt = top + depth + 22;
  const nodes = new Map<string, Box>();
  const sections: Band[] = [],
    cards: TimelineCard[] = [],
    connectors: string[] = [];
  let u = 0,
    extent = periods.length ? axisAt + 12 : band;
  for (const [i, group] of groups.entries()) {
    const color = colors[i % colors.length] ?? '#52469e';
    const lengths = group.periods.map((p) =>
      p.events.reduce((n, e) => Math.max(n, along(e.label)), Math.max(min, along(p.label))),
    );
    const natural = lengths.reduce((n, l) => n + l + gap, 0) - gap;
    const length = Math.max(min, natural, along(group.label ?? ''));
    const extra = (length - natural) / Math.max(1, lengths.length);
    if (group.label !== null)
      sections.push({ box: box(u, 0, length, band), label: group.label, color });
    const end = u + length;
    for (const [j, p] of group.periods.entries()) {
      const width = (lengths[j] ?? min) + extra;
      const paint = details.sections.length ? color : (colors[j % colors.length] ?? color);
      const place = (item: TimelineItem, v: number, h: number) => {
        const bounds = box(u, v, width, h);
        nodes.set(item.id, bounds);
        cards.push({
          id: item.id,
          label: item.label,
          box: bounds,
          color: paint,
          event: item !== p,
        });
      };
      place(p, top, depth);
      let v = axisAt + 22;
      for (const event of p.events) {
        const h = across(event.label);
        place(event, v, h);
        extent = Math.max(extent, v + h);
        v += h + 12;
      }
      const start = top + depth;
      connectors.push(line(u + width / 2, start, 0, (p.events.length ? v - 12 : axisAt) - start));
      u += width + gap;
    }
    u = end + gap;
  }
  const length = Math.max(1, u - gap);
  const axis = periods.length
    ? line(0, axisAt, length, 0) + (vertical ? ' m-5 -8 l5 8 5 -8' : ' m-8 -5 l8 5 -8 5')
    : '';
  const bounds = box(0, 0, length, extent);
  const size = {
    width: Math.max(bounds.width, measure(title).width + 32),
    height: Math.max(1, titleHeight + bounds.height),
  };
  return {
    nodes,
    edges: new Map(),
    frames: new Map(),
    timeline: { size, title, titleHeight, sections, cards, axis, connectors },
  };
}

// @trace SPEC-TIMELINE-002 SPEC-TIMELINE-008
export function drawTimeline<T>(chart: TimelineLayout, draw: JourneyDrawing<T>) {
  const parts: T[] = [];
  if (chart.title)
    parts.push(
      draw.text(chart.title, { x: chart.size.width / 2, y: chart.titleHeight / 2 }, 18, '#24243c'),
    );
  for (const { box, label, color } of chart.sections)
    parts.push(draw.rect(box, color, color), draw.text(label, centerOf(box), 14, '#fff'));
  for (const path of chart.connectors) parts.push(draw.path(path, '#8289a4', true));
  if (chart.axis) parts.push(draw.path(chart.axis, '#333755', false));
  return parts;
}
export function drawTimelineCard<T>(
  { box, label, color, event }: TimelineCard,
  draw: JourneyDrawing<T>,
) {
  return [
    draw.rect(box, event ? '#fff' : color, color),
    draw.text(label, centerOf(box), 14, event ? '#24243c' : '#fff'),
  ];
}
