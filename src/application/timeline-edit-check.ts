import type { TimelineDetails } from '../domain/graph.ts';
import { normalizeLabel } from '../domain/label.ts';
import type { GraphOperation } from '../domain/plan-edit.ts';
import { timelinePosition } from '../domain/timeline-edit.ts';

function contents(details: TimelineDetails) {
  return details.periods.map((p) => ({
    section: p.section,
    label: p.label,
    events: p.events.map((e) => e.label),
  }));
}

// @trace SPEC-TIMELINE-006
/** ID は再解析で振り直される。区分の位置と、各時期に属する出来事を順に照合する。 */
export function isExpectedTimelineEdit(
  before: TimelineDetails,
  after: TimelineDetails | undefined,
  op: GraphOperation,
): boolean {
  if (
    !after ||
    before.title !== after.title ||
    before.vertical !== after.vertical ||
    JSON.stringify(before.settings) !== JSON.stringify(after.settings) ||
    JSON.stringify(before.sections.map((s) => s.title)) !==
      JSON.stringify(after.sections.map((s) => s.title))
  )
    return false;
  let expected = contents(before);
  if (op.kind === 'remove') {
    const gone = new Set(op.nodeIds);
    expected = expected.filter((p, i) => {
      const period = before.periods[i];
      if (!period || gone.has(period.id)) return false;
      p.events = p.events.filter((_, j) => !gone.has(period.events[j]?.id ?? ''));
      return true;
    });
  } else if (op.kind === 'addTimelineItem') {
    const at = op.after === null ? null : timelinePosition(before, op.after);
    const label = normalizeLabel(op.label);
    if (op.item === 'period') {
      expected.splice(at ? at.index + 1 : expected.length, 0, {
        section: at?.period.section ?? before.sections.length - 1,
        label,
        events: [],
      });
    } else {
      if (!at) return false;
      const events = expected[at.index]?.events;
      if (!events) return false;
      events.splice(at.event < 0 ? events.length : at.event + 1, 0, label);
    }
  } else if (op.kind === 'renameLabel' || op.kind === 'moveTimelineItem') {
    const at = timelinePosition(before, op.nodeId);
    if (!at) return false;
    const { index, event } = at;
    const p = expected[index];
    if (!p) return false;
    if (op.kind === 'renameLabel') {
      if (event < 0) p.label = normalizeLabel(op.label);
      else p.events[event] = normalizeLabel(op.label);
    } else if (event >= 0) {
      const to = event + op.by;
      if (to >= 0 && to < p.events.length) p.events.splice(to, 0, ...p.events.splice(event, 1));
    } else {
      const other = expected[index + op.by];
      if (other) {
        [p.label, other.label] = [other.label, p.label];
        [p.events, other.events] = [other.events, p.events];
      }
    }
  } else return false;
  return JSON.stringify(expected) === JSON.stringify(contents(after));
}
