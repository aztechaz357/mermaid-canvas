import { addDays, hasTime, wholeDays, workDays, writeDate } from './gantt-date.ts';
import type { FlowGraph, GanttDetails, GanttTask, Range } from './graph.ts';
import { encodeRelationLabel, normalizeLabel } from './label.ts';
import type { EditPlan, GraphOperation } from './plan-edit.ts';
import { type Text, text } from './text.ts';
import { eolOf, indentAt, type TextEdit, wholeLine } from './text-edit.ts';

/** 図から付け外しできる、タスクの状態。書くときの言葉と同じ */
export const TASK_STATES = ['done', 'active', 'crit'] as const;
export type TaskState = (typeof TASK_STATES)[number];

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });

const EMPTY_LABEL = text('A label cannot be empty', 'ラベルを空にはできません');
const MISSING = text('The task is not in the code', 'タスクが本文にありません');
const UNREADABLE = text(
  'Change the dates of this task in the code',
  'このタスクの日付は、コードで変えてください',
);
const SAME_LINE = text(
  'This task shares a line with something else, so change it in the code',
  'ほかの文と同じ行に書かれたタスクなので、コードで変えてください',
);
const NEEDS_START = text(
  'The first task needs a start date, so write one in the code first',
  'いちばん上のタスクには始まりの日が要るので、先にコードで書いてください',
);
const DATE_FORMAT = text(
  'Dates in this dateFormat cannot be written from the diagram. Change them in the code',
  'この dateFormat の日付は図から書けないので、コードで変えてください',
);

/** 長さの単位。月と年は日数が決まらないので、日で書き直す */
const UNITS = { w: 604_800_000, d: 86_400_000, h: 3_600_000, m: 60_000, s: 1000, ms: 1 } as const;
type Unit = keyof typeof UNITS;

/** 終わりの日付も、休みの日の分だけ後ろにずれるか。`YYYY-MM-DD` と書いた終わりは、ずれない */
const isPushed = ({ daysOff }: GanttDetails, end: string) =>
  daysOff.excludes.length > 0 && !/^\d{4}-\d\d-\d\d$/.test(end);

/** 前のタスクの終わりから始まるタスクが、いちばん上に来るか */
const lacksStart = (tasks: readonly GanttTask[]) => tasks[0]?.startBy === 'previous';

/** 終わりを `end` にするときに、終わりの欄に書く文字。書けなければ `null` */
function writeEnd(details: GanttDetails, task: GanttTask, start: number, end: number) {
  const { dateFormat, daysOff, inclusiveEnd } = details;
  const written = task.written.at(-1) ?? '';
  const works = daysOff.excludes.length > 0;
  if (task.endBy === 'date') {
    const until = isPushed(details, written)
      ? addDays(start, workDays(start, end, dateFormat, daysOff))
      : end;
    return writeDate(inclusiveEnd ? addDays(until, -1) : until, dateFormat);
  }
  const days = works ? workDays(start, end, dateFormat, daysOff) : wholeDays(start, end);
  const unit = (/[a-z]+$/.exec(written)?.[0] ?? 'd') as Unit;
  if (days !== null && (unit === 'd' || !(unit in UNITS) || works))
    return unit === 'w' && days % 7 === 0 ? `${days / 7}w` : `${days}d`;
  if (days !== null && unit === 'w') return days % 7 === 0 ? `${days / 7}w` : `${days}d`;
  // もとの単位で割り切れなければ、割り切れる細かい単位にする
  const from = Math.max(0, Object.keys(UNITS).indexOf(unit));
  const [name, size] = Object.entries(UNITS)
    .slice(from)
    .find(([, ms]) => (end - start) % ms === 0) ?? ['ms', 1];
  return `${(end - start) / size}${name}`;
}

function shift(details: GanttDetails, task: GanttTask, start: number): EditPlan {
  const { dateFormat } = details;
  const { fields, start: from, end } = task;
  if (!fields || from === null || end === null) return refuse(UNREADABLE);
  if (task.startBy === 'after')
    return refuse(
      text(
        'This task starts after another task. Move that task, or change after in the code',
        'after で始まりを決めたタスクです。前のタスクを動かすか、コードで after を変えてください',
      ),
    );
  if (start === from) return accept();
  const written = writeDate(start, dateFormat);
  if (written === null) return refuse(DATE_FORMAT);
  const last = fields.at(-1) as Range;
  const startField = task.startBy === 'date' ? fields.at(-2) : undefined;
  const edits: TextEdit[] = [
    startField
      ? { range: startField, insert: written }
      : { range: { start: last.start, end: last.start }, insert: `${written}, ` },
  ];
  if (task.endBy === 'date') {
    const drawn = task.drawnEnd ?? end;
    const days = wholeDays(from, start);
    let next: number;
    if (isPushed(details, task.written.at(-1) ?? ''))
      next = addDays(start, workDays(from, drawn, dateFormat, details.daysOff));
    else next = days === null ? end + (start - from) : addDays(end, days);
    const until = writeDate(details.inclusiveEnd ? addDays(next, -1) : next, dateFormat);
    if (until === null) return refuse(DATE_FORMAT);
    edits.push({ range: last, insert: until });
  }
  return accept(...edits);
}

function resize(details: GanttDetails, task: GanttTask, end: number): EditPlan {
  const { fields, start } = task;
  if (!fields || start === null) return refuse(UNREADABLE);
  if (task.endBy === 'until')
    return refuse(
      text(
        'This task ends when another task starts. Change until in the code',
        'until で終わりを決めたタスクです。コードで until を変えてください',
      ),
    );
  if (end === (task.drawnEnd ?? task.end)) return accept();
  if (end <= start) return refuse(text('A task needs a length', 'タスクの長さを 0 にはできません'));
  const written = writeEnd(details, task, start, end);
  if (written === null) return refuse(DATE_FORMAT);
  return accept({ range: fields.at(-1) as Range, insert: written });
}

/** 選んだ状態だけを付けるか外す。ほかの印と欄の書き方は、そのまま残す。 */
function setState(
  { tags, marks, fields }: GanttTask,
  { state, on }: Extract<GraphOperation, { kind: 'setTaskState' }>,
): EditPlan {
  if (tags.includes(state) === on) return accept();
  const [first] = fields ?? [];
  if (!first)
    return refuse(
      text(
        'Change the state of this task in the code',
        'このタスクの状態は、コードで変えてください',
      ),
    );
  if (on) return accept({ range: { start: first.start, end: first.start }, insert: `${state}, ` });
  return accept(
    ...marks.filter((m) => m.tag === state).map(({ range }) => ({ range, insert: '' })),
  );
}

function addTask(
  source: string,
  graph: FlowGraph,
  details: GanttDetails,
  { after, nodeId, label: written }: Extract<GraphOperation, { kind: 'addTask' }>,
): EditPlan {
  const label = normalizeLabel(written);
  if (label === '') return refuse(EMPTY_LABEL);
  const { rows, tasks, dateFormat, midnight } = details;
  const row = after === null ? rows.at(-1) : rows.find((r) => r.id === after);
  if (after !== null && !row) return refuse(MISSING);
  const place = row?.range ?? graph.lastStatement ?? graph.header;
  if (!place) return refuse(MISSING);
  const line = wholeLine(source, place);
  if (row && !line) return refuse(SAME_LINE);
  const before = tasks.find((t) => t.id === after) ?? tasks.at(-1);
  // 日付の書式がないと、日付だけの文字は世界標準時の 0 時になる
  const offset = dateFormat.trim() === '' ? new Date(midnight).getTimezoneOffset() * 60_000 : 0;
  const date = writeDate(before?.end ?? midnight - offset, dateFormat);
  if (date === null) return refuse(DATE_FORMAT);
  const length = hasTime(dateFormat) && /^[^DdxX]+$/.test(dateFormat) ? '1h' : '1d';
  const model = tasks[0]?.statement ?? graph.lastStatement;
  const indent = model
    ? indentAt(source, model.start)
    : `${indentAt(source, graph.header?.start ?? 0)}    `;
  const at = line?.end ?? place.end;
  return accept({
    range: { start: at, end: at },
    insert: `${eolOf(source)}${indent}${encodeRelationLabel(label)} :${nodeId}, ${date}, ${length}`,
  });
}

function moveTask(source: string, details: GanttDetails, id: string, by: -1 | 1): EditPlan {
  const { rows, tasks } = details;
  const at = rows.findIndex((r) => r.id === id);
  const self = rows[at];
  if (!self) return refuse(MISSING);
  const other = rows[at + by];
  // いちばん上の区分より上へは動かさない
  if (!other || (by < 0 && other.id === null && at === 1)) return accept();
  const line = wholeLine(source, self.range);
  const target = wholeLine(source, other.range);
  if (!line || !target) return refuse(SAME_LINE);
  if (lacksStart(moved(tasks, id, other.id, by))) return refuse(NEEDS_START);
  const to = by < 0 ? target.start : target.end;
  const eol = eolOf(source);
  const written = source.slice(line.start, line.end).replace(/^\r?\n/, '');
  return accept(
    { range: line, insert: '' },
    { range: { start: to, end: to }, insert: eol + written },
  );
}

/** となりのタスクと入れ替えた後の並び。となりが区分なら、並びは変わらない */
function moved(tasks: readonly GanttTask[], id: string, other: string | null, by: -1 | 1) {
  if (other === null) return tasks;
  const at = tasks.findIndex((t) => t.id === id);
  const next = [...tasks];
  const [self] = next.splice(at, 1);
  if (self) next.splice(at + by, 0, self);
  return next;
}

function remove(
  source: string,
  details: GanttDetails,
  op: Extract<GraphOperation, { kind: 'remove' }>,
): EditPlan {
  const { tasks, clicks } = details;
  const gone = new Set(op.nodeIds);
  const removed = tasks.filter((t) => gone.has(t.id));
  if (removed.length < gone.size || op.edgeIds.length > 0) return refuse(MISSING);
  const kept = tasks.filter((t) => !gone.has(t.id));
  const isReferred =
    kept.some((t) => t.refers.some((id) => gone.has(id))) ||
    clicks.some((c) => c.targets.some((id) => gone.has(id)));
  if (isReferred)
    return refuse(
      text(
        'Another task or a click refers to this task. Change that in the code first',
        'ほかのタスクか click が、このタスクを指しています。先にそちらをコードで変えてください',
      ),
    );
  if (lacksStart(kept)) return refuse(NEEDS_START);
  const lines = removed.map((t) => wholeLine(source, t.statement));
  if (lines.includes(null)) return refuse(SAME_LINE);
  return accept(...lines.flatMap((range) => (range ? [{ range, insert: '' }] : [])));
}

function rename(graph: FlowGraph, id: string, written: string): EditPlan {
  const node = graph.nodes.find((n) => n.id === id);
  if (!node) return refuse(MISSING);
  if (node.labelPlace.kind === 'locked') return refuse(node.labelPlace.reason);
  const label = normalizeLabel(written);
  if (label === '') return refuse(EMPTY_LABEL);
  if (label === node.label || node.labelPlace.kind !== 'written') return accept();
  return accept({ range: node.labelPlace.range, insert: encodeRelationLabel(label) });
}

// @trace SPEC-GANTT-003 SPEC-GANTT-004 SPEC-GANTT-006 SPEC-GANTT-010
/** ガントチャートでの操作を、本文の書き換えに変える。 */
export function planGanttEdit(
  source: string,
  graph: FlowGraph,
  details: GanttDetails,
  op: GraphOperation,
): EditPlan {
  switch (op.kind) {
    case 'renameLabel':
      return rename(graph, op.nodeId, op.label);
    case 'addTask':
      return addTask(source, graph, details, op);
    case 'moveTask':
      return moveTask(source, details, op.nodeId, op.by);
    case 'remove':
      return remove(source, details, op);
    case 'setTaskState':
    case 'shiftTask':
    case 'resizeTask': {
      const task = details.tasks.find((t) => t.id === op.nodeId);
      if (!task) return refuse(MISSING);
      if (op.kind === 'setTaskState') return setState(task, op);
      return op.kind === 'shiftTask'
        ? shift(details, task, op.start)
        : resize(details, task, op.end);
    }
    case 'resetPositions':
      return accept();
    default:
      return refuse(
        text('This cannot be done in a Gantt chart', 'ガントチャートでは、この操作はできません'),
      );
  }
}
