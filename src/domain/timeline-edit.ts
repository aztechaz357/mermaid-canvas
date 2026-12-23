import { lineEndAt } from './append-line.ts';
import type { FlowGraph, Range, TimelineDetails, TimelineItem, TimelinePeriod } from './graph.ts';
import { encodeRelationLabel, normalizeLabel } from './label.ts';
import type { EditPlan, GraphOperation } from './plan-edit.ts';
import { text } from './text.ts';
import { eolOf, indentAt, type TextEdit, wholeLine } from './text-edit.ts';

export type TimelineOperation =
  | {
      readonly kind: 'addTimelineItem';
      readonly item: 'period' | 'event';
      readonly after: string | null;
      readonly label: string;
    }
  | { readonly kind: 'moveTimelineItem'; readonly nodeId: string; readonly by: -1 | 1 };

const unsafe = text(
  'Change this in the code to preserve comments and other statements',
  'コメントやほかの文を保つため、コードで変えてください',
);
const blank = text('Enter a period or event name', '時期や出来事の名前を入力してください');
const refuse = (reason = unsafe): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });

export function timelinePosition({ periods }: TimelineDetails, id: string) {
  for (const [index, period] of periods.entries()) {
    const event = period.events.findIndex((e) => e.id === id);
    if (period.id === id || event >= 0) return { period, index, event };
  }
  return null;
}

function swap(source: string, a: Range, b: Range) {
  const read = (r: Range) => source.slice(r.start, r.end);
  return accept({ range: a, insert: read(b) }, { range: b, insert: read(a) });
}

/** 時期の途中にコメント・設定・区分などが挟まるときは、一緒に移さない。 */
function block(source: string, period: TimelinePeriod): Range | null {
  if (period.ambiguous) return null;
  let end = period.range.end;
  for (const event of period.events) {
    if (event.ambiguous || source.slice(end, event.range.start).trim()) return null;
    end = event.range.end;
  }
  const range = { start: period.range.start, end };
  return wholeLine(source, range) ? range : null;
}

/** 行ごとにまとめ、続きの行から全件消すときは改行も消す。途中のコメント行には触れない。 */
function remove(source: string, details: TimelineDetails, ids: readonly string[]): EditPlan {
  const gone = new Set(ids);
  const edits: TextEdit[] = [];
  for (const period of details.periods) {
    const all = gone.has(period.id);
    const lines = new Map<number, TimelineItem[]>();
    for (const item of [period, ...period.events]) {
      const end = lineEndAt(source, item.range.end);
      const line = lines.get(end) ?? [];
      line.push(item);
      lines.set(end, line);
    }
    for (const line of lines.values()) {
      const first = line[0],
        last = line.at(-1);
      if (!first || !last || (!all && !line.some((i) => gone.has(i.id)))) continue;
      if (line.some((i) => i.ambiguous)) return refuse();
      const range = wholeLine(source, { start: first.range.start, end: last.range.end });
      if (!range) return refuse();
      const kept = line.findIndex((i) => !gone.has(i.id));
      if (all || kept < 0) {
        edits.push({ range, insert: '' });
        continue;
      }
      // 行頭から消すときは、残す最初のコロンの直前までを一度に消す。
      const head = line[kept];
      if (kept > 0 && head)
        edits.push({ range: { start: first.range.start, end: head.range.start }, insert: '' });
      for (const [index, item] of line.entries()) {
        const previous = line[index - 1];
        if (index <= kept || !previous || !gone.has(item.id)) continue;
        edits.push({ range: { start: previous.name.end, end: item.name.end }, insert: '' });
      }
    }
    for (const item of [period, ...period.events]) gone.delete(item.id);
  }
  return gone.size ? refuse() : accept(...edits);
}

// @trace SPEC-TIMELINE-003 SPEC-TIMELINE-004 SPEC-TIMELINE-005 SPEC-TIMELINE-006
export function planTimelineEdit(
  source: string,
  graph: FlowGraph,
  details: TimelineDetails,
  op: GraphOperation,
): EditPlan {
  const { periods, sections } = details;
  if (op.kind === 'remove')
    return op.edgeIds.length || op.noteIds?.length || op.memberIds?.length
      ? refuse()
      : remove(source, details, op.nodeIds);
  if (op.kind === 'addTimelineItem') {
    const label = normalizeLabel(op.label);
    if (!label) return refuse(blank);
    const anchor = op.after === null ? null : timelinePosition(details, op.after);
    if (op.after !== null && !anchor) return refuse();
    const period = anchor?.period;
    const value = encodeRelationLabel(label);
    if (op.item === 'event') {
      if (!period || !anchor)
        return refuse(text('Select a period first', '先に時期を選んでください'));
      const item = period.events.at(anchor.event) ?? period;
      if (item.ambiguous) return refuse();
      const at = item.name.end;
      return accept({ range: { start: at, end: at }, insert: ` : ${value}` });
    }
    const tail = period?.events.at(-1) ?? period;
    const range = tail?.range ?? graph.lastStatement ?? graph.header;
    if (!range || tail?.ambiguous) return refuse();
    const at = lineEndAt(source, range.end);
    const last = periods.at(-1);
    const sibling = period ?? (last?.section === sections.length - 1 ? last : undefined);
    const indent = indentAt(source, sibling?.range.start ?? range.start);
    const nested = range === graph.header || range === sections.at(-1)?.range;
    return accept({
      range: { start: at, end: at },
      insert: eolOf(source) + indent + (nested ? '  ' : '') + value,
    });
  }
  if (op.kind !== 'renameLabel' && op.kind !== 'moveTimelineItem') return refuse();
  const location = timelinePosition(details, op.nodeId);
  if (!location) return refuse();
  const { period, index, event } = location;
  const item = period.events[event] ?? period;
  if (item.ambiguous) return refuse();
  if (op.kind === 'renameLabel') {
    const place = graph.nodes.find((n) => n.id === item.id)?.labelPlace;
    if (place?.kind === 'locked') return refuse(place.reason);
    const label = normalizeLabel(op.label);
    if (!label) return refuse(blank);
    return label === item.label
      ? accept()
      : accept({ range: item.name, insert: encodeRelationLabel(label) });
  }
  if (event >= 0) {
    const other = period.events[event + op.by];
    if (!other) return accept();
    return other.ambiguous ? refuse() : swap(source, item.name, other.name);
  }
  const neighbor = periods[index + op.by];
  if (!neighbor) return accept();
  const a = block(source, period),
    b = block(source, neighbor);
  return a && b ? swap(source, a, b) : refuse();
}
