import { appendLine } from './append-line.ts';
import { type ArrowKindChange, planArrowKind } from './arrow-kind.ts';
import { type BlockOperation, planBlockEdit } from './block-edit.ts';
import { type C4Operation, planC4Edit } from './c4-edit.ts';
import { ONLY_MEMBERS, ONLY_RELATIONS, planClassEdit } from './class-edit.ts';
import { type DirectionChange, planDirection } from './direction.ts';
import { planErEdit } from './er-edit.ts';
import { nameEnds } from './frame-connect.ts';
import { type FrameMove, type FrameNest, ONLY_STATES } from './frame-place.ts';
import { planGanttEdit, type TaskState } from './gantt-edit.ts';
import type {
  Activation,
  FlowEdge,
  FlowGraph,
  FlowNode,
  NodeShape,
  Point,
  Range,
  Relation,
} from './graph.ts';
import { addInside, planGroupEdit } from './group-edit.ts';
import { planJourneyEdit } from './journey-edit.ts';
import { BRACKETS, encodeLabel, normalizeLabel } from './label.ts';
import { type MessageArrowChange, planMessageArrow } from './message-arrow.ts';
import { planMindmapEdit } from './mindmap-edit.ts';
import type { NamespaceMove } from './namespace-edit.ts';
import { planNodePlace } from './node-place.ts';
import { type NodeShapeChange, planNodeShape } from './node-shape.ts';
import { NO_NOTES, type NoteOperation } from './note-edit.ts';
import { planReconnect, type Reconnection } from './reconnect.ts';
import { planRemoval } from './remove.ts';
import { planRequirementEdit, type RequirementOperation } from './requirement-edit.ts';
import type { BoxOperation } from './sequence-box.ts';
import { type MessagePlace, planSequenceEdit } from './sequence-edit.ts';
import type { FrameOperation } from './sequence-frame.ts';
import { planStateEdit } from './state-edit.ts';
import { ONLY_LANES, planSwimlaneEdit, type SwimlaneOperation } from './swimlane-edit.ts';
import { type Text, text } from './text.ts';
import { type TextEdit, wholeLine } from './text-edit.ts';
import { planTimelineEdit, type TimelineOperation } from './timeline-edit.ts';
import { planUsecaseEdit, type UsecaseOperation } from './usecase-edit.ts';

/** GUI での 1 回の操作。 */
export type GraphOperation =
  | PasteNodes
  | TimelineOperation
  | BlockOperation
  | C4Operation
  | UsecaseOperation
  | RequirementOperation
  | SwimlaneOperation
  | Reconnection
  | ArrowKindChange
  | NodeShapeChange
  | DirectionChange
  | MessageArrowChange
  | BoxOperation
  | NamespaceMove
  | FrameMove
  | FrameNest
  | { readonly kind: 'setJourneyScore'; readonly nodeId: string; readonly score: number }
  | { readonly kind: 'setJourneyActors'; readonly nodeId: string; readonly actors: string }
  | FrameOperation
  | NoteOperation
  | { readonly kind: 'renameLabel'; readonly nodeId: string; readonly label: string }
  | {
      readonly kind: 'addNode';
      /** `newNodeId` で決めた ID */
      readonly nodeId: string;
      readonly label: string;
      readonly shape: AddableShape;
      /** 中に足す枠の ID。なければ、いちばん外側に足す */
      readonly parent?: string;
      /** フローチャートで、ノードの左上を置く位置。なければ自動で配置する */
      readonly at?: Point;
    }
  /** 選んだノードを、新しい枠で囲む */
  | {
      readonly kind: 'wrapNodes';
      readonly nodeIds: readonly string[];
      /** `newNodeId` で決めた ID */
      readonly frameId: string;
      readonly title: string;
    }
  /** 矢印のラベルを変える。空なら消す */
  | { readonly kind: 'relabelEdge'; readonly edgeId: string; readonly label: string }
  | { readonly kind: 'moveNode'; readonly nodeId: string; readonly to: Point }
  /** マインドマップで、`target` の子かとなりに枝を足す。`target` が `null` なら根を足す */
  | {
      readonly kind: 'addBranch';
      readonly target: string | null;
      readonly place: 'child' | 'sibling';
      readonly label: string;
    }
  /** マインドマップで、枝を下の枝と一緒に `parent` のいちばん下の子にする */
  | { readonly kind: 'moveBranch'; readonly nodeId: string; readonly parent: string }
  /** マインドマップで、2 つの枝の場所を入れ替える。下の枝は動かさない */
  | { readonly kind: 'swapBranches'; readonly nodeIds: readonly [string, string] }
  /** ガントチャートとユーザージャーニーで、指定した作業の次に足す。null なら最後 */
  | {
      readonly kind: 'addTask';
      readonly after: string | null;
      /** `newNodeId` で決めた ID */
      readonly nodeId: string;
      readonly label: string;
    }
  /** 作業を 1 つ前（-1）か後（1）の行へ動かす */
  | { readonly kind: 'moveTask'; readonly nodeId: string; readonly by: -1 | 1 }
  /** ガントチャートで、長さを保って始まりを変える */
  | { readonly kind: 'shiftTask'; readonly nodeId: string; readonly start: number }
  /** ガントチャートで、始まりを保って終わりを変える */
  | { readonly kind: 'resizeTask'; readonly nodeId: string; readonly end: number }
  /** ガントチャートのタスクに、状態を付けるか外す */
  | {
      readonly kind: 'setTaskState';
      readonly nodeId: string;
      readonly state: TaskState;
      readonly on: boolean;
    }
  /** すべての位置の指定を消し、自動の配置に戻す */
  | { readonly kind: 'resetPositions' }
  /** ノードにつながる矢印も消す */
  | {
      readonly kind: 'remove';
      readonly nodeIds: readonly string[];
      readonly edgeIds: readonly string[];
      readonly noteIds?: readonly string[];
      /** クラス図の属性と操作 */
      readonly memberIds?: readonly string[];
    }
  /** `label` はシーケンス図のメッセージの文字。ほかの図では使わない */
  | {
      readonly kind: 'connect';
      readonly from: string;
      readonly to: string;
      readonly label?: string;
      /** シーケンス図で、足す場所。なければ最後に足す */
      readonly place?: MessagePlace;
      /** シーケンス図で、自分へのメッセージと一緒に足す活性の終わり。`null` なら最後。なければ活性を足さない */
      readonly until?: MessagePlace | null;
    }
  /** クラス図で、線の種類と向きを変える */
  | { readonly kind: 'setRelation'; readonly edgeId: string; readonly relation: Relation }
  /** シーケンス図で、メッセージに付けた活性の始まりか終わりを変える。`null` なら外し、始まりなら組になる終わりも外す */
  | {
      readonly kind: 'setActivation';
      readonly edgeId: string;
      readonly activation: Activation | null;
    }
  /** シーケンス図で、メッセージを 1 つ上（-1）か下（1）へ動かす */
  | { readonly kind: 'moveMessage'; readonly edgeId: string; readonly by: -1 | 1 }
  /** シーケンス図で、参加者を左から `to` 番目（0 から）に動かす */
  | {
      readonly kind: 'moveParticipant';
      readonly nodeId: string;
      readonly to: number;
      /** 入る囲みの `key`。`null` なら囲みの外、省けば今の所属のまま */
      readonly boxKey?: string | null;
    }
  /** クラス図で、種類（`<<interface>>`）を変える。空なら外す */
  | { readonly kind: 'setAnnotation'; readonly nodeId: string; readonly annotation: string }
  /** クラス図で、型引数（`A~T~`）を変える。空なら外す */
  | { readonly kind: 'setTypeParameter'; readonly nodeId: string; readonly type: string }
  /** クラス図で、線の端の多重度を変える。空なら外す */
  | {
      readonly kind: 'setMultiplicity';
      readonly edgeId: string;
      readonly side: 'start' | 'end';
      readonly text: string;
    }
  /** クラス図で、属性か操作を足す。`text` は本文に書く行 */
  | { readonly kind: 'addMember'; readonly nodeId: string; readonly text: string }
  /** クラス図で、属性か操作の行を書き換える */
  | { readonly kind: 'editMember'; readonly memberId: string; readonly text: string }
  /** クラス図で、属性か操作を、同じ種類の中で 1 つ上（-1）か下（1）へ動かす */
  | { readonly kind: 'moveMember'; readonly memberId: string; readonly by: -1 | 1 };

/** GUI から足せる形。 */
export type WritableShape = Exclude<
  NodeShape,
  | 'start'
  | 'end'
  | 'bar'
  | 'actor'
  | 'class'
  | 'entity'
  | 'task'
  | 'milestone'
  | 'vert'
  | 'requirement'
  | 'element'
  | 'other'
>;
/** 図の種類ごとに、このうちのいくつかを足せる。 */
export type AddableShape = WritableShape | 'actor' | 'class' | 'entity' | 'requirement' | 'element';

// @trace SPEC-EDIT-006
/** 本文のどこにも現れない、新しいノードの ID。 */
export function newNodeId(source: string): string {
  return nodeIds(source)();
}

function nodeIds(source: string) {
  const words = new Set(source.match(/[\p{L}\p{N}_]+/gu));
  let n = 1;
  return () => {
    while (words.has(`N${n}`)) n++;
    return `N${n++}`;
  };
}

export type NodeCopy = {
  readonly nodes: readonly (FlowNode & { shape: keyof typeof BRACKETS; at: Point })[];
  readonly edges: readonly (FlowEdge & { arrow: string })[];
};
export type PasteNodes = NodeCopy & { kind: 'pasteNodes' };

// @trace SPEC-EDIT-030
export function copyNodes(
  source: string,
  graph: FlowGraph,
  points: ReadonlyMap<string, Point>,
): { ok: true; value: NodeCopy } | { ok: false; reason: Text } {
  const nodes: NodeCopy['nodes'][number][] = [];
  for (const node of graph.nodes) {
    const at = points.get(node.id);
    if (!at) continue;
    const { shape } = node;
    if (
      shape !== 'rectangle' &&
      shape !== 'diamond' &&
      shape !== 'rounded' &&
      shape !== 'circle' &&
      shape !== 'cylinder'
    ) {
      return {
        ok: false,
        reason: text('This shape cannot be copied safely', 'この形は安全にコピーできません'),
      };
    }
    nodes.push({ ...node, shape, at });
  }
  if (!isFlowchart(graph) || graph.swimlane || !nodes.length || nodes.length !== points.size)
    return {
      ok: false,
      reason: text(
        'Select flowchart nodes to copy',
        'コピーするフローチャートのノードを選んでください',
      ),
    };
  const edges = graph.edges
    .filter((e) => points.has(e.from) && points.has(e.to))
    // 矢印の ID まで複製すると、もとの矢印への指定が重複する。
    .map((e) => ({
      ...e,
      arrow: source
        .slice(e.arrowRange.start, e.arrowRange.end)
        .replace(/^[^\s|"@]+@(?=[xo<\-=~])/, ''),
    }));
  return { ok: true, value: { nodes, edges } };
}

// @trace SPEC-EDIT-030
export function pasteNodes(source: string, copy: NodeCopy, count: number): PasteNodes {
  const next = nodeIds(source);
  const ids = new Map<string, string>();
  function remap(id: string) {
    const mapped = ids.get(id) ?? next();
    ids.set(id, mapped);
    return mapped;
  }
  const offset = 32 * count;
  const nodes = copy.nodes.map((node) => {
    const at = writablePoint({ x: node.at.x + offset, y: node.at.y + offset });
    return { ...node, id: remap(node.id), at, position: { ...node.position, value: at } };
  });
  const edges = copy.edges.map((edge) => ({
    ...edge,
    from: remap(edge.from),
    to: remap(edge.to),
  }));
  return { kind: 'pasteNodes', nodes, edges };
}

export type EditPlan =
  | { readonly ok: true; readonly edits: readonly TextEdit[] }
  | { readonly ok: false; readonly reason: Text };

const EMPTY_LABEL = text('A label cannot be empty', 'ラベルを空にはできません');
const MISSING_EDGE = text('The arrow is not in the code', '矢印が本文にありません');
const missingNode = (id: string) =>
  text(`Node ${id} is not in the code`, `ノード ${id} が本文にありません`);

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });

function renameLabel(source: string, node: FlowNode, written: string): EditPlan {
  const place = node.labelPlace;
  if (place.kind === 'locked') return refuse(place.reason);
  const label = normalizeLabel(written);
  if (label === '') return refuse(EMPTY_LABEL);
  if (label === node.label) return accept();

  if (place.kind === 'absent') {
    const at = place.insertAt;
    return accept({ range: { start: at, end: at }, insert: `[${encodeLabel(label, false)}]` });
  }
  const quoted = source[place.range.start] === '"';
  return accept({ range: place.range, insert: encodeLabel(label, quoted) });
}

/** `-->|文字|` や `-- 文字 -->` から、文字を取り除く。 */
function removeEdgeLabel(source: string, edge: FlowEdge, label: Range): EditPlan {
  const { start, end } = edge.arrowRange;
  const before = source.slice(start, label.start);
  const after = source.slice(label.end, end);
  const piped = /\s*\|\s*$/.exec(before);
  if (piped && /^\s*\|$/.test(after)) {
    return accept({ range: { start: start + piped.index, end }, insert: '' });
  }
  // `-- 文字 -->` は、後ろの部分だけで矢印になる
  if (edge.kind === 'arrow' && /^--\s*$/.test(before) && /^\s*-{2,}>$/.test(after)) {
    const arrowStart = end - after.trimStart().length;
    return accept({ range: { start, end: arrowStart }, insert: '' });
  }
  return refuse(
    text(
      'Delete the text of an arrow written this way in the code',
      'この書き方の矢印の文字は、コードで消してください',
    ),
  );
}

function relabelEdge(source: string, edge: FlowEdge, written: string): EditPlan {
  const place = edge.labelPlace;
  if (place.kind === 'locked') return refuse(place.reason);
  const label = normalizeLabel(written);
  if (label === edge.label) return accept();
  if (place.kind === 'absent') {
    const at = place.insertAt;
    return accept({ range: { start: at, end: at }, insert: `|${encodeLabel(label, false)}|` });
  }
  if (label === '') return removeEdgeLabel(source, edge, place.range);
  const quoted = source[place.range.start] === '"';
  return accept({ range: place.range, insert: encodeLabel(label, quoted) });
}

function append(source: string, graph: FlowGraph, ...statements: string[]): EditPlan {
  const edit = appendLine(source, graph, ...statements);
  return edit
    ? accept(edit)
    : refuse(text('The code has no flowchart header', 'フローチャートの見出しが本文にありません'));
}

/** 本文に書ける位置。Mermaid は負の位置を無視する。 */
export const writablePoint = ({ x, y }: Point): Point => ({
  x: Math.max(0, Math.round(x)),
  y: Math.max(0, Math.round(y)),
});
const positionBlock = ({ x, y }: Point) => `@{ x: ${x}, y: ${y} }`;

// @trace SPEC-EDIT-026 SPEC-EDIT-027
function addNode(
  source: string,
  graph: FlowGraph,
  { nodeId, label: written, shape, parent, at }: Extract<GraphOperation, { kind: 'addNode' }>,
): EditPlan {
  if ([...graph.nodes, ...graph.frames].some(({ id }) => id === nodeId)) {
    return refuse(text(`The ID ${nodeId} is already used`, `ID ${nodeId} は、もう使われています`));
  }
  const label = normalizeLabel(written);
  if (label === '') return refuse(EMPTY_LABEL);
  if (
    shape === 'actor' ||
    shape === 'class' ||
    shape === 'entity' ||
    shape === 'requirement' ||
    shape === 'element'
  )
    return refuse(
      text('This shape cannot be added to a flowchart', 'フローチャートには、この形を足せません'),
    );
  const [open, close] = BRACKETS[shape];
  const line = nodeId + open + encodeLabel(label, false) + close;
  const position = at ? [nodeId + positionBlock(writablePoint(at))] : [];
  if (parent === undefined) return append(source, graph, line, ...position);
  const inside = addInside(source, graph, parent, line);
  if (!inside.ok || position.length === 0) return inside;
  const outside = append(source, graph, ...position);
  return outside.ok ? accept(...inside.edits, ...outside.edits) : outside;
}

function connect(source: string, graph: FlowGraph, from: string, to: string): EditPlan {
  if (from === to)
    return refuse(text('A node cannot be connected to itself', '自分自身にはつなげません'));
  const missing = [from, to].find(
    (id) => ![...graph.nodes, ...graph.frames].some((x) => x.id === id),
  );
  if (missing !== undefined) return refuse(missingNode(missing));
  const ends = nameEnds(source, graph, from, to);
  if ('en' in ends) return refuse(ends);
  const line = append(source, graph, ends.ids.join(' --> '));
  return line.ok ? accept(...ends.edits, ...line.edits) : line;
}

const mixedPosition = (id: string) =>
  text(
    `The position of node ${id} is written together with other settings, so change it in the code`,
    `ノード ${id} の位置は、ほかの指定と一緒に書かれているので、コードで変えてください`,
  );

function moveNode(source: string, graph: FlowGraph, node: FlowNode, to: Point): EditPlan {
  const { value, blocks, mixed } = node.position;
  if (mixed) return refuse(mixedPosition(node.id));
  const at = writablePoint(to);
  if (value?.x === at.x && value.y === at.y) return accept();
  const block = positionBlock(at);
  const last = blocks.at(-1);
  if (last) return accept({ range: last.range, insert: block });
  return append(source, graph, node.id + block);
}

function resetPositions(source: string, graph: FlowGraph): EditPlan {
  const mixed = graph.nodes.find((n) => n.position.mixed);
  if (mixed) return refuse(mixedPosition(mixed.id));
  const edits = graph.nodes.flatMap(({ position: { blocks }, mentions }) => {
    const lines = blocks.map((b) => (b.statement ? wholeLine(source, b.statement) : null));
    // 位置の行にしか現れないノードは、最初の 1 行に ID を残す
    const isOnlyHere = lines.filter((l) => l !== null).length === mentions.length;
    return blocks.map(({ range }, i): TextEdit => {
      const line = isOnlyHere && i === 0 ? null : lines[i];
      return { range: line ?? range, insert: '' };
    });
  });
  return accept(...edits);
}

/** フローチャートか、同じ書き方のスイムレーン図か。 */
export const isFlowchart = (graph: FlowGraph): boolean =>
  !graph.state &&
  !graph.sequence &&
  !graph.classes &&
  !graph.er &&
  !graph.mindmap &&
  !graph.c4 &&
  !graph.usecase &&
  !graph.requirement &&
  !graph.timeline &&
  !graph.journey &&
  !graph.block &&
  !graph.gantt;

// @trace SPEC-EDIT-001 SPEC-EDIT-004 SPEC-EDIT-005 SPEC-EDIT-007 SPEC-EDIT-013 SPEC-MOVE-001 SPEC-MOVE-005
/**
 * GUI の操作を、本文の書き換えに変える。`graph` は `source` を解析した結果であること。
 * 安全に書き換えられないときは、推測せずに理由を返す。
 */
export function planEdit(source: string, graph: FlowGraph, op: GraphOperation): EditPlan {
  if (op.kind === 'pasteNodes') {
    if (!isFlowchart(graph) || graph.swimlane)
      return refuse(text('Paste into a flowchart', 'フローチャートに貼り付けてください'));
    const lines = op.nodes.flatMap(({ id, label, shape, at }) => {
      const [open, close] = BRACKETS[shape];
      return [id + open + encodeLabel(label, false) + close, id + positionBlock(at)];
    });
    return append(source, graph, ...lines, ...op.edges.map((e) => `${e.from} ${e.arrow} ${e.to}`));
  }
  if (op.kind === 'setMessageArrow')
    return graph.sequence
      ? planMessageArrow(source, graph, op)
      : refuse(
          text(
            'Only messages in sequence diagrams can be changed here',
            'この欄で種類を変えられるのは、シーケンス図のメッセージだけです',
          ),
        );
  if (op.kind === 'setDirection')
    return isFlowchart(graph)
      ? planDirection(graph, op)
      : refuse(
          text(
            'Only the direction of flowcharts and swimlane diagrams can be changed here',
            'この欄で向きを変えられるのは、フローチャートとスイムレーン図だけです',
          ),
        );
  if (op.kind === 'setNodeShape')
    return isFlowchart(graph)
      ? planNodeShape(source, graph, op)
      : refuse(
          text(
            'Only nodes in flowcharts and swimlane diagrams can be changed here',
            'この欄で形を変えられるのは、フローチャートとスイムレーン図のノードだけです',
          ),
        );
  if (op.kind === 'setArrowKind')
    return isFlowchart(graph)
      ? planArrowKind(source, graph, op)
      : refuse(
          text(
            'Only arrows in flowcharts and swimlane diagrams can be changed here',
            'この欄で種類を変えられるのは、フローチャートとスイムレーン図の矢印だけです',
          ),
        );
  if (op.kind === 'reconnect')
    return isFlowchart(graph)
      ? planReconnect(source, graph, op)
      : refuse(
          text(
            'Only arrows in flowcharts and swimlane diagrams can be moved to another node',
            '端を付け替えられるのは、フローチャートとスイムレーン図の矢印だけです',
          ),
        );
  if (graph.timeline) return planTimelineEdit(source, graph, graph.timeline, op);
  if (graph.journey) return planJourneyEdit(source, graph, graph.journey, op);
  if (graph.usecase) return planUsecaseEdit(source, graph, graph.usecase, op);
  if (graph.requirement) return planRequirementEdit(source, graph, graph.requirement, op);
  if (graph.c4) return planC4Edit(source, graph, graph.c4, op);
  if (graph.block) return planBlockEdit(source, graph, graph.block, op);
  if (graph.sequence) return planSequenceEdit(source, graph, graph.sequence, op);
  if (graph.state) return planStateEdit(source, graph, graph.state, op);
  if (graph.classes) return planClassEdit(source, graph, graph.classes, op);
  if (graph.er) return planErEdit(source, graph, graph.er, op);
  if (graph.mindmap) return planMindmapEdit(source, graph, graph.mindmap, op);
  if (graph.gantt) return planGanttEdit(source, graph, graph.gantt, op);
  const lanes = graph.swimlane && planSwimlaneEdit(source, graph, op);
  if (lanes) return lanes;
  switch (op.kind) {
    case 'renameLabel': {
      const node = graph.nodes.find((n) => n.id === op.nodeId);
      return node ? renameLabel(source, node, op.label) : refuse(missingNode(op.nodeId));
    }
    case 'addNode':
      return addNode(source, graph, op);
    case 'relabelEdge': {
      const edge = graph.edges.find((e) => e.id === op.edgeId);
      return edge ? relabelEdge(source, edge, op.label) : refuse(MISSING_EDGE);
    }
    case 'moveNode': {
      const node = graph.nodes.find((n) => n.id === op.nodeId);
      return node ? moveNode(source, graph, node, op.to) : refuse(missingNode(op.nodeId));
    }
    case 'resetPositions':
      return resetPositions(source, graph);
    case 'remove': {
      const missing = op.nodeIds.find((id) => !graph.nodes.some((n) => n.id === id));
      if (missing !== undefined) return refuse(missingNode(missing));
      if (op.edgeIds.some((id) => !graph.edges.some((e) => e.id === id))) {
        return refuse(MISSING_EDGE);
      }
      return planRemoval(source, graph, op.nodeIds, op.edgeIds);
    }
    case 'connect':
      return connect(source, graph, op.from, op.to);
    case 'setRelation':
      return refuse(ONLY_RELATIONS);
    case 'addMember':
    case 'editMember':
    case 'moveMember':
    case 'setAnnotation':
    case 'setTypeParameter':
    case 'setMultiplicity':
      return refuse(ONLY_MEMBERS);
    case 'wrapNodes':
    case 'removeFrame':
    case 'relabelFrame':
      return planGroupEdit(source, graph, op);
    case 'addNote':
    case 'relabelNote':
      return refuse(NO_NOTES);
    case 'placeInLane':
    case 'moveLane':
      return refuse(ONLY_LANES);
    case 'setUsecaseArrow':
    case 'setRequirementKind':
    case 'setRequirementField':
    case 'setRequirementRelation':
    case 'reverseRequirementRelation':
    case 'placeInBoundary':
      return refuse(
        text('This operation is for use case diagrams', 'ユースケース図で使う操作です'),
      );
    case 'placeInFrame': {
      if (graph.swimlane) return refuse(ONLY_STATES);
      const node = graph.nodes.find((n) => n.id === op.nodeId);
      if (!node) return refuse(missingNode(op.nodeId));
      const position = op.at ? moveNode(source, graph, node, op.at) : accept();
      return position.ok ? planNodePlace(source, graph, op, position.edits) : position;
    }
    case 'nestFrame':
      return refuse(ONLY_STATES);
    case 'placeInNamespace':
      return refuse(text('This operation is for class diagrams', 'クラス図で使う操作です'));
    case 'boxParticipants':
    case 'addTitle':
      return refuse(text('This operation is for sequence diagrams', 'シーケンス図で使う操作です'));
    case 'setC4Field':
    case 'setC4Boundary':
    case 'addC4':
      return refuse(text('This operation is for C4 containers', 'C4 コンテナ図で使う操作です'));
    case 'addTimelineItem':
    case 'moveTimelineItem':
      return refuse(text('This operation is for timelines', 'タイムラインで使う操作です'));
    case 'setJourneyScore':
    case 'setJourneyActors':
      return refuse(
        text('This operation is for user journeys', 'ユーザージャーニーで使う操作です'),
      );
    case 'setColumns':
    case 'resizeBlock':
    case 'moveBlock':
      return refuse(text('This operation is for block diagrams', 'ブロック図で使う操作です'));
    case 'addTask':
    case 'moveTask':
    case 'shiftTask':
    case 'setTaskState':
    case 'resizeTask':
      return refuse(
        text('Only Gantt charts have tasks', 'タスクがあるのは、ガントチャートだけです'),
      );
    case 'swapBranches':
      return refuse(text('This operation is for mind maps', 'マインドマップで使う操作です'));
    case 'addBranch':
    case 'moveBranch':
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
