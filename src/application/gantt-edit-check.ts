import { addDays, isDayOff } from '../domain/gantt-date.ts';
import type { FlowGraph, GanttDetails, GanttTask } from '../domain/graph.ts';
import { normalizeLabel } from '../domain/label.ts';
import type { GraphOperation } from '../domain/plan-edit.ts';

/** 行の並び。タスクは、もとの ID で表す。区分は題で表す */
type Row = { readonly id: string | null; readonly title: string };

const ADDED = '';

/** 操作をしたら、そうなるはずの行の並び。 */
function expectedRows({ rows }: GanttDetails, op: GraphOperation): Row[] {
  const next: Row[] = [...rows];
  switch (op.kind) {
    case 'renameLabel':
      return next.map((r) => (r.id === op.nodeId ? { ...r, title: normalizeLabel(op.label) } : r));
    case 'addTask': {
      const at = op.after === null ? next.length : next.findIndex((r) => r.id === op.after) + 1;
      next.splice(at, 0, { id: ADDED, title: normalizeLabel(op.label) });
      return next;
    }
    case 'moveTask': {
      const at = next.findIndex((r) => r.id === op.nodeId);
      const other = next[at + op.by];
      // 端では動かない。いちばん上の区分より上へも動かない
      if (!other || (at + op.by === 0 && other.id === null)) return next;
      const [self] = next.splice(at, 1);
      if (self) next.splice(at + op.by, 0, self);
      return next;
    }
    case 'remove':
      return next.filter((r) => r.id === null || !op.nodeIds.includes(r.id));
    default:
      return next;
  }
}

const isEqual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** `from` から `to` までが、休みの日だけか。長さを日数で書くと、終わりの休みは含まれない */
function isOnlyDaysOff({ dateFormat, daysOff }: GanttDetails, from: number, to: number): boolean {
  for (let at = from; at < to; at = addDays(at, 1))
    if (!isDayOff(at, dateFormat, daysOff)) return false;
  return from <= to;
}

/** 日付を変えたタスクが、思ったとおりの日付になったか。 */
function isExpectedSpan(
  details: GanttDetails,
  before: GanttTask,
  after: GanttTask,
  op: Extract<GraphOperation, { kind: 'shiftTask' | 'resizeTask' }>,
): boolean {
  if (before.endBy !== after.endBy || after.drawnEnd === null) return false;
  if (op.kind === 'resizeTask')
    return after.start === before.start && isOnlyDaysOff(details, after.drawnEnd, op.end);
  // 長さで書いた終わりは、欄の文字が変わらないことで確かめる
  return (
    after.start === op.start &&
    (before.endBy === 'date' || before.written.at(-1) === after.written.at(-1))
  );
}

/** 操作の後に付いているはずの印。付けた状態は、最後の印になる */
function expectedTags({ id, tags }: GanttTask, op: GraphOperation): readonly string[] {
  if (op.kind !== 'setTaskState' || op.nodeId !== id || tags.includes(op.state) === op.on)
    return tags;
  return op.on ? [...tags, op.state] : tags.filter((t) => t !== op.state);
}

// @trace SPEC-GANTT-006 SPEC-GANTT-010
/** 書き換えた本文の図が、操作で決まるとおりになったか。日付の書き方と、指しているタスクも見る。 */
export function isExpectedGanttEdit(
  { gantt: before }: FlowGraph,
  { gantt: after }: FlowGraph,
  op: GraphOperation,
): boolean {
  if (!before || !after || !isEqual(before.settings, after.settings)) return false;
  const rows = expectedRows(before, op);
  if (rows.length !== after.rows.length) return false;
  /** もとの ID から、書き換えた後の ID へ。順番で決まる ID は、行が増えると変わる */
  const ids = new Map<string, string>();
  for (const [i, row] of rows.entries()) {
    const now = after.rows[i];
    if (!now || row.title !== now.title || (row.id === null) !== (now.id === null)) return false;
    if (row.id !== null && now.id !== null) ids.set(row.id, now.id);
  }
  const now = (list: readonly string[]) => list.map((id) => ids.get(id) ?? id);
  const clicks = (d: GanttDetails) => d.clicks.map((c) => c.targets);
  if (!isEqual(clicks(before).map(now), clicks(after))) return false;
  for (const task of before.tasks) {
    const next = ids.has(task.id) ? after.tasks.find((t) => t.id === ids.get(task.id)) : undefined;
    if (!next) {
      if (op.kind === 'remove' && op.nodeIds.includes(task.id)) continue;
      return false;
    }
    if (!isEqual(expectedTags(task, op), next.tags) || !isEqual(now(task.refers), next.refers))
      return false;
    if ((op.kind === 'shiftTask' || op.kind === 'resizeTask') && op.nodeId === task.id) {
      if (!isExpectedSpan(before, task, next, op)) return false;
    } else if (!isEqual(task.written, next.written)) return false;
  }
  return true;
}
