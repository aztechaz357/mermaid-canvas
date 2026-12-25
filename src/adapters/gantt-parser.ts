import { gantt } from '@mermaid-js/diagram-gantt';
import { parseGantt } from '@mermaid-js/diagram-gantt/language';
import { addDays, type DaysOff, isDayOff } from '../domain/gantt-date.ts';
import type {
  FlowGraph,
  FlowNode,
  GanttDetails,
  GanttTask,
  LabelPlace,
  NodePosition,
  Range,
} from '../domain/graph.ts';
import { copyRange, lockedLabel, toPlainLabel } from './mermaid-text.ts';

type Result = ReturnType<typeof parseGantt>;
type Model = Result['model'];
type Task = Model['tasks'][number];
type Chart = ReturnType<typeof gantt.layout>;
type Diagnostic = {
  readonly severity: string;
  readonly message: string;
  readonly range: Range;
};

const NOWHERE: NodePosition = { value: null, blocks: [], mixed: false };
const TAG = /^\s*(?:active|done|crit|milestone|vert)\s*$/;
const DURATION = /^\d+(?:\.\d+)?(?:ms|[Mdhmswy])$/;
/** これより長い図では、休みの日に色を付けない。Mermaid と同じ */
const MAX_SHADED_DAYS = 5 * 366;

/**
 * 日付の決まり方は Mermaid に任せる。文字の大きさは使わないので、測る部品は形だけ渡す。
 */
function schedule(model: Model, now: number) {
  const warnings: string[] = [];
  const context = {
    now,
    config: {},
    warn: (w: { readonly message: string }) => warnings.push(w.message),
    theme: { number: () => 16, value: () => 'sans-serif' },
    measurer: { width: () => 1, metrics: () => ({ ascent: 1, descent: 1, lineHeight: 1 }) },
  } as unknown as Parameters<typeof gantt.layout>[1];
  try {
    return { chart: gantt.layout(model, context), warnings, errors: [] };
  } catch (error) {
    const { message, diagnostics } = error as {
      readonly message: string;
      readonly diagnostics?: readonly Diagnostic[];
    };
    const whole = { start: 0, end: 0 };
    const errors = diagnostics ?? [{ severity: 'error', message, range: whole }];
    return { chart: null, warnings, errors };
  }
}

/** 印と、その後ろの欄の場所。欄が Mermaid の読んだものと違えば、欄は `null` */
function dataRanges(
  source: string,
  { dataRange, fields }: Task,
): Pick<GanttTask, 'marks' | 'fields'> {
  const tags: { readonly tag: string; readonly start: number }[] = [];
  const ranges: Range[] = [];
  let at = dataRange.start + 1;
  let isTag = true;
  for (const part of source.slice(at, dataRange.end).split(',')) {
    isTag &&= TAG.test(part);
    const start = at + (part.length - part.trimStart().length);
    if (isTag) tags.push({ tag: part.trim(), start });
    else ranges.push({ start, end: start + part.trim().length });
    at += part.length + 1;
  }
  const isSame =
    ranges.length === fields.length &&
    ranges.every((r, i) => source.slice(r.start, r.end) === fields[i]);
  // 印の後ろには、欄が必ずある
  const marks = tags.map(({ tag, start }, i) => ({
    tag,
    range: { start, end: tags[i + 1]?.start ?? ranges[0]?.start ?? dataRange.end },
  }));
  return { marks, fields: isSame ? ranges : null };
}

function toTask(
  source: string,
  task: Task,
  chart: Chart | null,
  idOf: (name: string) => string,
): GanttTask {
  const bar = chart?.bars.find((b) => b.ast === task.ast);
  const after = /^after\s+(.*)$/s.exec(task.start ?? '')?.[1];
  const until = /^until\s+(.*)$/s.exec(task.end)?.[1];
  const names = [after, until].flatMap((list) => list?.trim().split(/\s+/) ?? []);
  return {
    id: task.ast,
    statement: copyRange(task.range),
    tags: [...task.tags],
    ...dataRanges(source, task),
    written: [...task.fields],
    startBy: after !== undefined ? 'after' : task.start === undefined ? 'previous' : 'date',
    endBy: until !== undefined ? 'until' : DURATION.test(task.end) ? 'duration' : 'date',
    refers: names.map(idOf),
    start: bar?.start ?? null,
    end: bar?.end ?? null,
    drawnEnd: bar ? (bar.renderEnd ?? bar.end) : null,
  };
}

function toNode(source: string, task: Task): FlowNode {
  const written = source.slice(task.range.start, task.dataRange.start).trimEnd();
  const range = { start: task.range.start, end: task.range.start + written.length };
  const label = toPlainLabel(task.text).trim();
  const labelPlace: LabelPlace = lockedLabel(false, task.text) ?? { kind: 'written', range };
  const shape = task.tags.includes('vert')
    ? 'vert'
    : task.tags.includes('milestone')
      ? 'milestone'
      : 'task';
  return { id: task.ast, label, shape, labelPlace, position: NOWHERE, mentions: [] };
}

/** 色を付ける、続いた休みの日。 */
function shadedDays(chart: Chart | null, format: string, off: DaysOff): GanttDetails['shaded'] {
  if (!chart?.domain || off.excludes.length === 0) return [];
  const { start, end } = chart.domain;
  if ((end - start) / 86_400_000 > MAX_SHADED_DAYS) return [];
  const shaded: { start: number; end: number }[] = [];
  const first = new Date(start).setHours(0, 0, 0, 0);
  for (let day = first; day < end; day = addDays(day, 1)) {
    if (!isDayOff(day, format, off)) continue;
    const last = shaded.at(-1);
    if (last?.end === day) last.end = addDays(day, 1);
    else shaded.push({ start: day, end: addDays(day, 1) });
  }
  return shaded;
}

function toDetails(source: string, { ast, model }: Result, chart: Chart | null, now: number) {
  const latest = new Map(model.tasks.map((t) => [t.id, t.ast]));
  const idOf = (name: string) => latest.get(name) ?? `?${name}`;
  const daysOff: DaysOff = {
    excludes: [...model.excludes],
    includes: [...model.includes],
    weekend: model.weekend === 'friday' ? 5 : 6,
  };
  const tasks = model.tasks.map((t) => toTask(source, t, chart, idOf));
  const texts = new Map(model.tasks.map((t) => [t.ast, toPlainLabel(t.text).trim()]));
  const marker = model.todayMarker.trim();
  const domain = chart?.domain;
  const isTodayShown = marker !== 'off' && !!domain && domain.start <= now && now <= domain.end;
  const details: GanttDetails = {
    tasks,
    rows: ast.children.flatMap((s): GanttDetails['rows'][number][] => {
      const range = copyRange(s.range);
      if (s.type === 'Section') return [{ id: null, title: toPlainLabel(s.text).trim(), range }];
      const title = s.type === 'Task' ? texts.get(s.id) : undefined;
      return title === undefined ? [] : [{ id: s.id, title, range }];
    }),
    clicks: model.clicks.map((c) => ({
      range: copyRange(c.range),
      targets: c.ids.map((id) => idOf(id.trim())),
    })),
    title: toPlainLabel(model.title ?? '').trim(),
    dateFormat: model.dateFormat,
    inclusiveEnd: model.inclusiveEndDates,
    daysOff,
    ticks: chart?.bottomAxis.ticks.map(({ time, label }) => ({ time, label })) ?? [],
    shaded: shadedDays(chart, model.dateFormat, daysOff),
    topAxis: model.topAxis,
    today: isTodayShown ? now : null,
    settings: ast.children
      .filter((s) => s.type !== 'Section' && s.type !== 'Task')
      .map((s) => source.slice(s.range.start, s.range.end)),
    midnight: new Date(now).setHours(0, 0, 0, 0),
    hidden: [
      ...(/\bdisplayMode["']?\s*:\s*["']?compact\b/.test(source) ? ['compact' as const] : []),
      ...(model.clicks.length > 0 ? ['click' as const] : []),
      ...(marker !== '' && marker !== 'off' ? ['todayStyle' as const] : []),
    ],
  };
  return details;
}

// @trace SPEC-GANTT-001 SPEC-GANTT-002 SPEC-GANTT-005
/** ガントチャートを、フローチャートと同じ図のモデルにする。タスクはノードになる。 */
export function parseGanttDiagram(source: string) {
  const result = parseGantt(source);
  const { ast, model, diagnostics } = result;
  const now = Date.now();
  const { chart, warnings, errors } = schedule(model, now);
  const header = ast.children.find((s) => s.type === 'Header');
  const headerRange = header ? copyRange(header.range) : null;
  const last = ast.children.findLast((s) => s.type !== 'Header');
  const graph: FlowGraph = {
    direction: 'LR',
    nodes: model.tasks.map((t) => toNode(source, t)),
    edges: [],
    frames: [],
    statements: [],
    gantt: toDetails(source, result, chart, now),
    lastStatement: last ? copyRange(last.range) : null,
    header: headerRange,
  };
  const range = headerRange ?? { start: 0, end: 0 };
  return {
    graph,
    diagnostics: [
      ...diagnostics,
      ...errors,
      ...warnings.map((message) => ({ severity: 'warning', message, range })),
    ],
  };
}
