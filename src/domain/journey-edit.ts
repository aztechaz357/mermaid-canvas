import { lineEndAt } from './append-line.ts';
import type { FlowGraph, JourneyDetails, JourneyTask, Range } from './graph.ts';
import { encodeRelationLabel, normalizeLabel } from './label.ts';
import type { EditPlan, GraphOperation } from './plan-edit.ts';
import { text } from './text.ts';
import { eolOf, indentAt, type TextEdit, wholeLine } from './text-edit.ts';

const unsafe = text(
  'Edit this line in the code to preserve its other fields and comments',
  'ほかの欄やコメントを保つため、この行はコードで変えてください',
);
const empty = text('A task needs a name', '作業の名前を空にはできません');
const refuse = (reason = unsafe): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });
const replace = (range: Range, insert: string) => accept({ range, insert });

export function actorNames(written: string): string[] {
  return written.trim() === '' ? [] : written.split(',').map((name) => name.trim());
}

function changeActors(task: JourneyTask, written: string): EditPlan {
  if (task.actors.some((name) => /[,\r\n]/.test(name)))
    return refuse(
      text(
        'Edit names containing commas or line breaks in the code',
        '名前にカンマや改行を含むときは、関わる人をコードで変えてください',
      ),
    );
  const next = actorNames(written);
  if (next.some((name) => !name) || /[\r\n]/.test(written))
    return refuse(
      text(
        'Separate names with commas and omit blank names',
        '関わる人は空の名前を入れずに、カンマで区切ってください',
      ),
    );
  const { actors, actorRanges, separator, range } = task;
  const end = range.end;
  if (!next.length) return separator === null ? accept() : replace({ start: separator, end }, '');
  const encoded = next.map(encodeRelationLabel);
  if (separator === null) return replace({ start: end, end }, `: ${encoded.join(', ')}`);
  const first = actorRanges[0];
  if (!first || actors.length !== actorRanges.length) return refuse();
  // 共通の欄では変わった人だけを差し替え、区切りの前後の空白を残す。
  const edits: TextEdit[] = [];
  for (const [i, r] of actorRanges.entries()) {
    const insert = encoded[i];
    if (insert !== undefined && actors[i] !== next[i]) edits.push({ range: r, insert });
  }
  if (next.length > actors.length)
    edits.push({
      range: { start: end, end },
      insert: `, ${encoded.slice(actors.length).join(', ')}`,
    });
  if (next.length < actors.length) {
    const kept = actorRanges[next.length - 1];
    if (!kept) return refuse();
    edits.push({ range: { start: kept.end, end }, insert: '' });
  }
  return accept(...edits);
}

// @trace SPEC-JOURNEY-003 SPEC-JOURNEY-004 SPEC-JOURNEY-005 SPEC-JOURNEY-006
export function planJourneyEdit(
  source: string,
  graph: FlowGraph,
  details: JourneyDetails,
  op: GraphOperation,
): EditPlan {
  const { rows, tasks } = details;
  if (op.kind === 'addTask') {
    const label = normalizeLabel(op.label);
    if (!label) return refuse(empty);
    const after = op.after === null ? rows.at(-1) : rows.find((r) => r.id === op.after);
    if (op.after !== null && !after) return refuse();
    const anchor = after?.range ?? graph.lastStatement ?? graph.header;
    if (!anchor) return refuse();
    const indent = indentAt(source, anchor.start) + (after?.id == null ? '  ' : '');
    const at = lineEndAt(source, anchor.end);
    return replace(
      { start: at, end: at },
      `${eolOf(source) + indent + encodeRelationLabel(label)}: 3`,
    );
  }
  if (op.kind === 'remove') {
    const gone = new Set(op.nodeIds);
    const edits: TextEdit[] = [];
    for (const task of tasks) {
      if (!gone.has(task.id)) continue;
      const range = wholeLine(source, task.range);
      if (task.ambiguous || !range) return refuse();
      edits.push({ range, insert: '' });
    }
    return edits.length === gone.size && !op.edgeIds.length ? accept(...edits) : refuse();
  }
  if (
    op.kind !== 'moveTask' &&
    op.kind !== 'renameLabel' &&
    op.kind !== 'setJourneyActors' &&
    op.kind !== 'setJourneyScore'
  )
    return refuse();
  const index = rows.findIndex((r) => r.id === op.nodeId);
  const task = rows[index];
  if (!task || task.id === null || task.ambiguous) return refuse();
  switch (op.kind) {
    case 'moveTask': {
      const other = rows[index + op.by];
      if (!other || (index + op.by === 0 && other.id === null)) return accept();
      if (other.id !== null && other.ambiguous) return refuse();
      const a = wholeLine(source, task.range),
        b = wholeLine(source, other.range);
      if (!a || !b) return refuse();
      const read = (r: Range) => source.slice(r.start, r.end);
      // 場面をまたぐときは見出しの字下げも一緒に移す。
      const from = other.id === null ? a : task.range;
      const to = other.id === null ? b : other.range;
      return accept({ range: from, insert: read(to) }, { range: to, insert: read(from) });
    }
    case 'renameLabel': {
      const place = graph.nodes.find((n) => n.id === task.id)?.labelPlace;
      if (place?.kind === 'locked') return refuse(place.reason);
      if (place?.kind !== 'written') return refuse();
      const label = normalizeLabel(op.label);
      if (!label) return refuse(empty);
      if (label === task.title) return accept();
      return replace(place.range, encodeRelationLabel(label));
    }
    case 'setJourneyScore':
      if (!Number.isFinite(op.score) || op.score < 0 || op.score > 5)
        return refuse(text('Use a score from 0 to 5', '点数は 0 から 5 の範囲で指定してください'));
      return task.score === op.score ? accept() : replace(task.scoreRange, String(op.score));
    case 'setJourneyActors':
      return changeActors(task, op.actors);
  }
}
