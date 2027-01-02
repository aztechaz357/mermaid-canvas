import { appendLine, lineEndAt } from './append-line.ts';
import { ONLY_MEMBERS, ONLY_RELATIONS } from './class-edit.ts';
import { planFrameMove, planFrameNest } from './frame-place.ts';
import {
  END_ID,
  type FlowEdge,
  type FlowGraph,
  type FlowNode,
  START_ID,
  type StateDetails,
} from './graph.ts';
import { addInside, planGroupEdit } from './group-edit.ts';
import { encodeStateLabel, encodeStateNote, normalizeLabel } from './label.ts';
import { EMPTY_NOTE, hasNotes, MISSING_NOTE, planNoteLabel } from './note-edit.ts';
import type { EditPlan, GraphOperation } from './plan-edit.ts';
import { rewriteTargets } from './remove.ts';
import { type Text, text } from './text.ts';
import { deleteStatement, eolOf, indentAt, type TextEdit } from './text-edit.ts';

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });
const insertAt = (at: number, insert: string): EditPlan =>
  accept({ range: { start: at, end: at }, insert });

const isPseudo = (node: FlowNode | undefined) => node?.shape === 'start' || node?.shape === 'end';

/** 枠の中の `[*]` の ID。Mermaid の解析器の付け方に合わせる。 */
const marksOf = (frameId: string) => ({ start: `${frameId}_start`, end: `${frameId}_end` });

// @trace SPEC-STATE-009
/** 状態を直接入れている枠の、開始と終了の ID。枠の中に書き足せなければ `null`。 */
export function frameMarks(graph: FlowGraph, nodeId: string) {
  const frame = graph.frames.find((f) => f.nodeIds.includes(nodeId));
  if (!graph.state || !frame?.place) return null;
  const marks = marksOf(frame.id);
  // 同じ ID の、ふつうの状態があると区別できない
  const isTaken = graph.nodes.some(
    (n) => (n.id === marks.start || n.id === marks.end) && !isPseudo(n),
  );
  return isTaken ? null : marks;
}

function append(source: string, graph: FlowGraph, statement: string): EditPlan {
  const edit = appendLine(source, graph, statement);
  return edit
    ? accept(edit)
    : refuse(text('The code has no stateDiagram header', '状態遷移図の見出しが本文にありません'));
}

function rename(
  source: string,
  { statements }: StateDetails,
  node: FlowNode,
  written: string,
): EditPlan {
  const place = node.labelPlace;
  if (place.kind === 'locked') return refuse(place.reason);
  const label = normalizeLabel(written);
  if (label === '') return refuse(text('A label cannot be empty', 'ラベルを空にはできません'));
  if (label === node.label) return accept();
  const encoded = encodeStateLabel(label);
  if (place.kind === 'written') return accept({ range: place.range, insert: encoded });

  const at = place.insertAt;
  const statement = statements.find((s) => s.range.end === at);
  if (statement?.kind === 'state') return insertAt(at, ` : ${encoded}`);
  // 矢印にしか現れない状態。同じ枠の中に置くため、その矢印の次の行に説明を足す
  const indent = indentAt(source, statement?.range.start ?? at);
  return insertAt(lineEndAt(source, at), `${eolOf(source)}${indent}${node.id} : ${encoded}`);
}

function relabel({ statements }: StateDetails, edge: FlowEdge, written: string): EditPlan {
  const place = edge.labelPlace;
  if (place.kind === 'locked') return refuse(place.reason);
  const label = normalizeLabel(written);
  if (label === edge.label) return accept();
  const encoded = encodeStateLabel(label);
  if (place.kind === 'absent') return insertAt(place.insertAt, ` : ${encoded}`);
  if (label !== '') return accept({ range: place.range, insert: encoded });
  const statement = statements.find((s) => s.kind === 'transition' && s.edgeId === edge.id);
  if (statement?.kind !== 'transition')
    return refuse(text('The arrow is not in the code', '矢印が本文にありません'));
  return accept({ range: { start: statement.to.range.end, end: place.range.end }, insert: '' });
}

function connect(source: string, graph: FlowGraph, from: string, to: string): EditPlan {
  if (from === to)
    return refuse(text('A node cannot be connected to itself', '自分自身にはつなげません'));
  const find = (id: string) => graph.nodes.find((n) => n.id === id);
  const [start, end] = [find(from), find(to)];
  if (start?.shape === 'end')
    return refuse(text('An arrow cannot leave an end', '終了からは、矢印を出せません'));
  if (end?.shape === 'start')
    return refuse(text('An arrow cannot go to a start', '開始へは、矢印をつなげません'));
  // いちばん外側の開始と終了は、まだなくても書ける
  const isStart = from === START_ID && (!start || isPseudo(start));
  const isEnd = to === END_ID && (!end || isPseudo(end));
  const frame = graph.frames.find(({ id }) => {
    const marks = marksOf(id);
    return (
      (!isStart && from === marks.start && (!start || isPseudo(start))) ||
      (!isEnd && to === marks.end && (!end || isPseudo(end)))
    );
  });
  if (frame) {
    const marks = marksOf(frame.id);
    const isInside = (id: string) =>
      frame.nodeIds.includes(id) || graph.frames.some((f) => f.id === id && f.parent === frame.id);
    if ((from !== marks.start && !isInside(from)) || (to !== marks.end && !isInside(to)))
      return refuse(
        text(
          'The start and end of a frame can only be connected to what is directly inside the same frame',
          '枠の開始と終了は、同じ枠のすぐ中にあるものとだけつなげます',
        ),
      );
    const line = `${from === marks.start ? '[*]' : from} --> ${to === marks.end ? '[*]' : to}`;
    return addInside(source, graph, frame.id, line);
  }
  if ((isPseudo(start) && !isStart) || (isPseudo(end) && !isEnd))
    return refuse(
      text('Connect this start or end in the code', 'この開始と終了は、コードでつないでください'),
    );
  if ((!start && !isStart) || (!end && !isEnd))
    return refuse(
      text('The state you are connecting is not in the code', 'つなぐ状態が本文にありません'),
    );
  return append(source, graph, `${isStart ? '[*]' : from} --> ${isEnd ? '[*]' : to}`);
}

function remove(
  source: string,
  graph: FlowGraph,
  { statements }: StateDetails,
  op: Extract<GraphOperation, { kind: 'remove' }>,
): EditPlan {
  const nodes = new Set(op.nodeIds);
  const edges = new Set(op.edgeIds);
  if (
    op.nodeIds.some((id) => !graph.nodes.some((n) => n.id === id)) ||
    op.edgeIds.some((id) => !graph.edges.some((e) => e.id === id))
  ) {
    return refuse(text('What you are deleting is not in the code', '消すものが本文にありません'));
  }
  if (!hasNotes(graph, op.noteIds)) return refuse(MISSING_NOTE);
  const isGone = (s: StateDetails['statements'][number]) =>
    (s.kind === 'state' && nodes.has(s.mention.id)) ||
    (s.kind === 'note' &&
      (nodes.has(s.target) || (s.note !== null && !!op.noteIds?.includes(s.note.id)))) ||
    (s.kind === 'transition' &&
      (edges.has(s.edgeId) || nodes.has(s.from.id) || nodes.has(s.to.id)));

  // 開始と終了は、矢印がなければ書けない
  const placed = new Set([...graph.nodes.filter(isPseudo), ...graph.frames].map(({ id }) => id));
  for (const s of statements) {
    if (isGone(s)) continue;
    if (s.kind === 'state') placed.add(s.mention.id);
    if (s.kind === 'transition') placed.add(s.from.id).add(s.to.id);
  }
  const edits = statements.flatMap((s): TextEdit[] => {
    if (s.kind === 'reference') {
      return rewriteTargets(source, s, (id) => (nodes.has(id) ? null : id));
    }
    if (!isGone(s)) return [];
    // 消す矢印やメモにしか現れない状態は、ID だけの行にして残す
    const left =
      s.kind === 'state'
        ? []
        : (s.kind === 'note' ? [s.target] : [s.from.id, s.to.id]).filter((id) => {
            if (nodes.has(id) || placed.has(id)) return false;
            placed.add(id);
            return true;
          });
    if (left.length === 0) return [deleteStatement(source, s.range)];
    const separator = eolOf(source) + indentAt(source, s.range.start);
    return [{ range: s.range, insert: left.join(separator) }];
  });
  return accept(...edits);
}

// @trace SPEC-STATE-003 SPEC-STATE-004 SPEC-STATE-005 SPEC-STATE-006 SPEC-STATE-009
/** 状態遷移図での操作を、本文の書き換えに変える。 */
export function planStateEdit(
  source: string,
  graph: FlowGraph,
  details: StateDetails,
  op: GraphOperation,
): EditPlan {
  switch (op.kind) {
    case 'renameLabel': {
      const node = graph.nodes.find((n) => n.id === op.nodeId);
      return node
        ? rename(source, details, node, op.label)
        : refuse(text('The state is not in the code', '状態が本文にありません'));
    }
    case 'relabelEdge': {
      const edge = graph.edges.find((e) => e.id === op.edgeId);
      return edge
        ? relabel(details, edge, op.label)
        : refuse(text('The arrow is not in the code', '矢印が本文にありません'));
    }
    case 'addNode': {
      if (op.shape !== 'rounded')
        return refuse(
          text(
            'This shape cannot be added to a state diagram',
            '状態遷移図には、この形を足せません',
          ),
        );
      const label = normalizeLabel(op.label);
      if (label === '') return refuse(text('A label cannot be empty', 'ラベルを空にはできません'));
      if (op.nodeId in details.traits)
        return refuse(
          text(`The ID ${op.nodeId} is already used`, `ID ${op.nodeId} は、もう使われています`),
        );
      const line = `${op.nodeId} : ${encodeStateLabel(label)}`;
      return op.parent === undefined
        ? append(source, graph, line)
        : addInside(source, graph, op.parent, line);
    }
    case 'addNote': {
      const [target] = op.targets;
      const node = graph.nodes.find((n) => n.id === target);
      if (target === undefined || (!node && !graph.frames.some((f) => f.id === target)))
        return refuse(text('The state is not in the code', '状態が本文にありません'));
      if (isPseudo(node))
        return refuse(
          text(
            'Notes cannot be added to the start and end',
            '開始と終了には、メモを付けられません',
          ),
        );
      const label = normalizeLabel(op.label);
      if (label === '') return refuse(EMPTY_NOTE);
      return append(source, graph, `note right of ${target} : ${encodeStateNote(label)}`);
    }
    case 'relabelNote':
      return planNoteLabel(graph, op.noteId, op.label, encodeStateNote);
    case 'connect':
      return connect(source, graph, op.from, op.to);
    case 'remove':
      return remove(source, graph, details, op);
    case 'moveNode':
      return refuse(
        text(
          'States cannot be placed freely, because Mermaid has no syntax for positions in state diagrams. Drop a state on another frame to put it inside',
          '状態遷移図には位置の書き方がないので、動かせません。別の枠の上で離すと、その枠に入ります',
        ),
      );
    case 'setRelation':
      return refuse(ONLY_RELATIONS);
    case 'addMember':
    case 'editMember':
    case 'moveMember':
    case 'setAnnotation':
    case 'setTypeParameter':
    case 'setMultiplicity':
      return refuse(ONLY_MEMBERS);
    case 'resetPositions':
      return accept();
    case 'wrapNodes':
    case 'removeFrame':
    case 'relabelFrame':
      return planGroupEdit(source, graph, op);
    case 'placeInFrame':
      return planFrameMove(source, graph, details, op);
    case 'nestFrame':
      return planFrameNest(source, graph, details, op);
    case 'addTask':
    case 'moveTask':
    case 'shiftTask':
    case 'setTaskState':
    case 'resizeTask':
    case 'addTimelineItem':
    case 'moveTimelineItem':
    case 'setJourneyScore':
    case 'setJourneyActors':
    case 'placeInLane':
    case 'moveLane':
    case 'pasteNodes':
    case 'reconnect':
    case 'setArrowKind':
    case 'setNodeShape':
    case 'setDirection':
    case 'setMessageArrow':
    case 'boxParticipants':
    case 'addTitle':
    case 'setUsecaseArrow':
    case 'setRequirementKind':
    case 'setRequirementField':
    case 'setRequirementRelation':
    case 'reverseRequirementRelation':
    case 'placeInBoundary':
    case 'placeInNamespace':
    case 'addC4':
    case 'setC4Field':
    case 'setC4Boundary':
    case 'setColumns':
    case 'resizeBlock':
    case 'moveBlock':
    case 'addBranch':
    case 'moveBranch':
    case 'swapBranches':
    case 'wrapMessages':
    case 'splitFrame':
    case 'setActivation':
    case 'moveMessage':
    case 'moveParticipant':
      return refuse(
        text(
          'Only sequence diagrams can be reordered',
          '順番を変えられるのは、シーケンス図だけです',
        ),
      );
  }
}
