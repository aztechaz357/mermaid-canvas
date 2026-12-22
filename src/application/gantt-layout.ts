import { addDays, hasTime, wholeDays, writeDate } from '../domain/gantt-date.ts';
import type { FlowGraph, GanttDetails, GanttTask } from '../domain/graph.ts';
import type { Box, GanttLayout, GraphLayout, GraphSizes } from './layout-engine.ts';

const PLOT_WIDTH = 1050;
const ROW = 36;
const BAR = 26;
const AXIS = 28;
const TITLE = 40;
const MILESTONE = 22;
/** 縦の線の、押せる幅 */
const VERT = 10;
const LABEL_GAP = 6;
const DAY = 86_400_000;

type Scale = Pick<GanttLayout, 'plot' | 'start' | 'end'>;

/** 時刻の、横の位置。 */
export const xAt = ({ plot, start, end }: Scale, time: number) =>
  plot.x + ((time - start) / (end - start)) * plot.width;

/** 横の長さが、どれだけの時間か。 */
export const timeOf = ({ plot, start, end }: Scale, width: number) =>
  (width / plot.width) * (end - start);

/** 日付だけの図か。時刻まで使っていれば `false` */
function isDaily({ dateFormat, tasks }: GanttDetails): boolean {
  if (!hasTime(dateFormat)) return true;
  const first = tasks.find((t) => t.start !== null)?.start;
  return tasks.every(
    ({ start, end }) =>
      start === null ||
      end === null ||
      (wholeDays(first ?? start, start) !== null && wholeDays(start, end) !== null),
  );
}

// @trace SPEC-GANTT-004
/** `time` を、図の細かさに合わせて `by` ミリ秒だけ動かす。日付だけの図では、1 日ずつ動く */
export function moveTime(details: GanttDetails, scale: Scale, time: number, by: number): number {
  const span = scale.end - scale.start;
  if (isDaily(details) || span > 14 * DAY) return addDays(time, Math.round(by / DAY));
  const step = span > 2 * DAY ? 3_600_000 : 900_000;
  return time + Math.round(by / step) * step;
}

/** タスクの始まりと終わりを、読める文字にする。 */
export function spanText(details: GanttDetails, start: number, end: number): string {
  const format = isDaily(details) ? 'YYYY-MM-DD' : 'YYYY-MM-DD HH:mm';
  const [from, to] = [start, end].map((t) => writeDate(t, format));
  return start === end ? `${from}` : `${from} → ${to}`;
}

// @trace SPEC-GANTT-001
/** タスクを 1 行に 1 つ、時刻に合わせて横に並べる。 */
export function layoutGantt(
  graph: FlowGraph,
  details: GanttDetails,
  sizes: GraphSizes,
): GraphLayout {
  const { rows, title, topAxis } = details;
  const tasks = new Map(details.tasks.map((t) => [t.id, t]));
  const shapes = new Map(graph.nodes.map((n) => [n.id, n.shape]));
  const times = details.tasks.flatMap((t) =>
    t.start === null || t.end === null ? [] : [t.start, t.end],
  );
  const start = times.reduce((a, b) => Math.min(a, b), times[0] ?? details.midnight);
  const latest = times.reduce((a, b) => Math.max(a, b), start);
  const end = latest === start ? addDays(start, 1) : latest;

  const left = (sizes.sectionWidth ?? 0) + 24;
  const top = (title === '' ? 0 : TITLE) + (topAxis ? AXIS : 0);
  const bands: { x: number; y: number; width: number; height: number; slot: number }[] = [];
  const titles: { text: string; at: { x: number; y: number } }[] = [];
  const placed: { task: GanttTask; y: number }[] = [];
  let y = top;
  let section = '';
  let isNew = true;
  for (const row of rows) {
    if (row.id === null) {
      section = row.title;
      isNew = true;
      continue;
    }
    const task = tasks.get(row.id);
    if (!task || shapes.get(row.id) === 'vert') continue;
    const last = bands.at(-1);
    if (last && !isNew) last.height += ROW;
    else {
      bands.push({ x: 0, y, width: left + PLOT_WIDTH, height: ROW, slot: bands.length });
      titles.push({ text: section, at: { x: left / 2, y } });
    }
    isNew = false;
    placed.push({ task, y });
    y += ROW;
  }
  for (const [i, band] of bands.entries()) {
    const heading = titles[i];
    if (heading) heading.at.y = band.y + band.height / 2;
  }
  const plot = { x: left, y: top, width: PLOT_WIDTH, height: Math.max(ROW, y - top) };
  const bottom = plot.y + plot.height;
  const scale = { plot, start, end };

  const nodes = new Map<string, Box>();
  const labels = new Map<string, 'inside' | 'right' | 'below'>();
  let right = plot.x + plot.width;
  for (const { task, y: at } of placed) {
    if (task.start === null || task.drawnEnd === null) continue;
    const text = sizes.nodes.get(task.id)?.width ?? 0;
    const from = xAt(scale, task.start);
    const to = xAt(scale, task.drawnEnd);
    const isPoint = shapes.get(task.id) === 'milestone';
    const width = isPoint ? MILESTONE : Math.max(6, to - from);
    const height = isPoint ? MILESTONE : BAR;
    const box = {
      x: isPoint ? (from + to) / 2 - width / 2 : from,
      y: at + (ROW - height) / 2,
      width,
      height,
    };
    nodes.set(task.id, box);
    const isInside = !isPoint && text + LABEL_GAP * 2 <= width;
    labels.set(task.id, isInside ? 'inside' : 'right');
    if (!isInside) right = Math.max(right, box.x + width + LABEL_GAP + text);
  }
  let hasBelow = false;
  for (const task of details.tasks) {
    if (shapes.get(task.id) !== 'vert' || task.start === null || task.drawnEnd === null) continue;
    const x = (xAt(scale, task.start) + xAt(scale, task.drawnEnd)) / 2 - VERT / 2;
    nodes.set(task.id, { x, y: plot.y, width: VERT, height: plot.height });
    labels.set(task.id, 'below');
    hasBelow = true;
  }

  return {
    nodes,
    edges: new Map(),
    frames: new Map(),
    gantt: {
      size: { width: right, height: bottom + AXIS + (hasBelow ? 24 : 0) },
      plot,
      start,
      end,
      bands,
      shaded: details.shaded.flatMap((s) => {
        const x = xAt(scale, Math.max(start, s.start));
        const width = xAt(scale, Math.min(end, s.end)) - x;
        return width > 0 ? [{ x, y: plot.y, width, height: plot.height }] : [];
      }),
      ticks: details.ticks.map(({ time, label }) => ({ x: xAt(scale, time), label })),
      tickRows: [bottom + AXIS / 2, ...(topAxis ? [plot.y - AXIS / 2] : [])],
      today: details.today === null ? null : xAt(scale, details.today),
      titles: [
        ...(title === '' ? [] : [{ text: title, at: { x: right / 2, y: TITLE / 2 } }]),
        ...titles.filter((t) => t.text !== ''),
      ],
      labels,
    },
  };
}
