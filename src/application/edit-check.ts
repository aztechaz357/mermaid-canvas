import { AUTO_FRAME_ID } from '../domain/frame-connect.ts';
import type { FlowGraph, Paint } from '../domain/graph.ts';
import type { GraphOperation } from '../domain/plan-edit.ts';
import { isExpectedBlockEdit } from './block-edit-check.ts';
import { isExpectedC4Edit } from './c4-edit-check.ts';
import { isExpectedClassEdit } from './class-edit-check.ts';
import { isExpectedConnection } from './connect-check.ts';
import { isExpectedErEdit } from './er-edit-check.ts';
import { isExpectedGanttEdit } from './gantt-edit-check.ts';
import { isExpectedGroupEdit } from './group-edit-check.ts';
import { isExpectedJourneyEdit } from './journey-edit-check.ts';
import { isExpectedMindmapEdit } from './mindmap-edit-check.ts';
import { isExpectedNotes } from './note-check.ts';
import { isOnlyChange } from './one-change-check.ts';
import { isCleanRemoval } from './removal-check.ts';
import { isExpectedRequirementEdit } from './requirement-edit-check.ts';
import { isExpectedSequenceEdit } from './sequence-edit-check.ts';
import { isExpectedStateEdit } from './state-edit-check.ts';
import { isExpectedSwimlaneEdit } from './swimlane-edit-check.ts';
import { isExpectedTimelineEdit } from './timeline-edit-check.ts';
import { isExpectedUsecaseEdit } from './usecase-edit-check.ts';

/** サブグラフかレーン、入れ子の状態についての操作か。 */
export function isGroupEdit(
  {
    sequence,
    classes,
    er,
    mindmap,
    gantt,
    block,
    journey,
    timeline,
    c4,
    usecase,
    requirement,
  }: FlowGraph,
  op: GraphOperation,
): boolean {
  if (
    sequence ||
    classes ||
    er ||
    mindmap ||
    gantt ||
    block ||
    journey ||
    timeline ||
    c4 ||
    usecase ||
    requirement
  )
    return false;
  if (op.kind === 'addNode') return op.parent !== undefined;
  if (
    op.kind === 'placeInLane' ||
    op.kind === 'moveLane' ||
    op.kind === 'placeInFrame' ||
    op.kind === 'nestFrame'
  )
    return true;
  return op.kind === 'wrapNodes' || op.kind === 'removeFrame' || op.kind === 'relabelFrame';
}

/** 前からあるノードと枠の色が、変わっていないか。名前のない枠の ID は、番号がずれるので見ない。 */
function keepsPaint(before: FlowGraph, after: FlowGraph): boolean {
  const same = (a: Paint = {}, b: Paint = {}) =>
    a.fill === b.fill && a.stroke === b.stroke && a.color === b.color;
  const paints = new Map([...after.nodes, ...after.frames].map((x) => [x.id, x]));
  return [...before.nodes, ...before.frames].every(({ id, paint }) => {
    const next = paints.get(id);
    return !next || AUTO_FRAME_ID.test(id) || same(paint, next.paint);
  });
}

// @trace SPEC-VIEW-026
/** 書き換えた本文の図が、操作で決まるとおりになったか。 */
export function isExpectedEdit(before: FlowGraph, after: FlowGraph, op: GraphOperation): boolean {
  return keepsPaint(before, after) && isExpectedChange(before, after, op);
}

function isExpectedChange(before: FlowGraph, after: FlowGraph, op: GraphOperation): boolean {
  if (
    op.kind === 'pasteNodes' ||
    op.kind === 'reconnect' ||
    op.kind === 'setArrowKind' ||
    op.kind === 'setNodeShape' ||
    op.kind === 'setDirection'
  )
    return isOnlyChange(before, after, op);
  if (before.usecase) return isExpectedUsecaseEdit(before, after, op);
  if (before.requirement) return isExpectedRequirementEdit(before, after, op);
  if (before.c4) return isExpectedC4Edit(before, after, op);
  if (before.timeline) return isExpectedTimelineEdit(before.timeline, after.timeline, op);
  if (before.journey) return isExpectedJourneyEdit(before.journey, after.journey, op);
  if (before.block) return isExpectedBlockEdit(before, after, op);
  if (before.sequence) return isExpectedSequenceEdit(before, after, op);
  if (op.kind === 'placeInLane' || op.kind === 'moveLane')
    return isExpectedSwimlaneEdit(before, after, op);
  if (isGroupEdit(before, op))
    return isExpectedGroupEdit(before, after, op) && isExpectedNotes(before, after, op, false);
  if (before.classes)
    return isExpectedClassEdit(before, after, op) && isExpectedNotes(before, after, op);
  if (before.er) return isExpectedErEdit(before, after, op);
  if (before.mindmap) return isExpectedMindmapEdit(before, after, op);
  if (before.gantt) return isExpectedGanttEdit(before, after, op);
  if (before.state)
    return isExpectedStateEdit(before, after, op) && isExpectedNotes(before, after, op);
  if (op.kind === 'connect') return isExpectedConnection(before, after, op);
  return op.kind === 'remove' && isCleanRemoval(before, after, op);
}
