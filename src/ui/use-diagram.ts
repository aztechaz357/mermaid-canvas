import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addedMemberId } from '../application/class-edit-check.ts';
import { codeRanges } from '../application/code-ranges.ts';
import { targetsAt } from '../application/code-target.ts';
import { type DiagramParser, hasErrors } from '../application/diagram-parser.ts';
import { nextView, unsupportedNotes } from '../application/diagram-view.ts';
import { isExpectedEdit, isGroupEdit } from '../application/edit-check.ts';
import type { GraphLayout, GraphSizes, LayoutEngine } from '../application/layout-engine.ts';
import { branchIdsAfter } from '../application/mindmap-edit-check.ts';
import { addedNoteId } from '../application/note-check.ts';
import { movedMessageId } from '../application/sequence-edit-check.ts';
import { layoutDiagram } from '../application/sequence-layout.ts';
import type { SourceDocument } from '../application/source-document.ts';
import type { ViewSettings } from '../application/view-settings.ts';
import type { ArrowKind } from '../domain/arrow-kind.ts';
import type { C4BoundaryOperation } from '../domain/c4-boundary-edit.ts';
import type { C4Macro } from '../domain/c4-edit.ts';
import type { DirectionWord } from '../domain/direction.ts';
import type { TaskState } from '../domain/gantt-edit.ts';
import type { Activation, FlowGraph, Point, Relation } from '../domain/graph.ts';
import { type BracketShape, normalizeLabel } from '../domain/label.ts';
import type { MessageArrow } from '../domain/message-arrow.ts';
import {
  ALL_OPEN,
  foldBranches,
  openAbove,
  sameBranches,
  toggleFold,
  withClosed,
} from '../domain/mindmap-fold.ts';
import {
  type AddableShape,
  copyNodes,
  type EditPlan,
  type GraphOperation,
  isFlowchart,
  type NodeCopy,
  newNodeId,
  pasteNodes,
  planEdit,
} from '../domain/plan-edit.ts';
import { newRequirementName, type RequirementOperation } from '../domain/requirement-edit.ts';
import { TITLE_KEY } from '../domain/sequence-box.ts';
import type { MessagePlace } from '../domain/sequence-edit.ts';
import type { WrapWord } from '../domain/sequence-frame.ts';
import { laneOf, lanesOf } from '../domain/swimlane-edit.ts';
import { type Text, text } from '../domain/text.ts';
import { applyEdits, type TextEdit } from '../domain/text-edit.ts';
import { type TimelineOperation, timelinePosition } from '../domain/timeline-edit.ts';
import { type ChosenKind, FIELD_OF, type LabelTarget } from './label-editing.ts';
import { useSay } from './language.ts';
import { measureGraph, plainNodeSize } from './measure.ts';

/** 入力がこの時間止まったら、図を作り直す。配置は 300 ノードで 0.2 秒ほどかかる。 */
const UPDATE_DELAY_MS = 150;

function labelOperation({ kind, id }: LabelTarget, label: string): GraphOperation {
  const field = FIELD_OF[kind];
  if (field) return { kind: 'setRequirementField', nodeId: id, field, value: label };
  if (kind === 'techn' || kind === 'descr')
    return { kind: 'setC4Field', nodeId: id, field: kind, value: label };
  if (kind === 'actors') return { kind: 'setJourneyActors', nodeId: id, actors: label };
  if (kind === 'member') return { kind: 'editMember', memberId: id, text: label };
  if (kind === 'annotation') return { kind: 'setAnnotation', nodeId: id, annotation: label };
  if (kind === 'typeParameter') return { kind: 'setTypeParameter', nodeId: id, type: label };
  if (kind === 'startText' || kind === 'endText')
    return {
      kind: 'setMultiplicity',
      edgeId: id,
      side: kind === 'startText' ? 'start' : 'end',
      text: label,
    };
  if (kind === 'frame') return { kind: 'relabelFrame', frameId: id, label };
  if (kind === 'note') return { kind: 'relabelNote', noteId: id, label };
  return kind === 'node'
    ? { kind: 'renameLabel', nodeId: id, label }
    : { kind: 'relabelEdge', edgeId: id, label };
}

/** 今の図に出ている文字。 */
function shownLabel(
  { nodes, edges, frames, notes = [], sequence, journey }: FlowGraph,
  { kind, id }: LabelTarget,
): string {
  const field = FIELD_OF[kind];
  if (field) return nodes.find((n) => n.id === id)?.requirement?.fields[field] ?? '';
  if (kind === 'techn' || kind === 'descr') return nodes.find((n) => n.id === id)?.c4?.[kind] ?? '';
  if (kind === 'actors') return journey?.tasks.find((t) => t.id === id)?.actors.join(', ') ?? '';
  if (kind === 'frame') {
    const frame = sequence
      ? sequence.statements.find((s) => s.key === id)?.frame
      : frames.find((f) => f.id === id);
    return frame?.title ?? '';
  }
  if (kind === 'member') return memberOf(nodes, id)?.member.written ?? '';
  const box = nodes.find((n) => n.id === id)?.classBox;
  if (kind === 'annotation') return box?.annotation ?? '';
  if (kind === 'typeParameter') return box?.type ?? '';
  const relation = edges.find((e) => e.id === id)?.relation;
  if (kind === 'startText') return relation?.startText ?? '';
  if (kind === 'endText') return relation?.endText ?? '';
  const items: readonly { readonly id: string; readonly label: string }[] =
    kind === 'node' ? nodes : kind === 'edge' ? edges : notes;
  return items.find((e) => e.id === id)?.label ?? '';
}

/** 属性か操作と、同じ種類の並び。 */
function memberOf(nodes: FlowGraph['nodes'], id: string) {
  for (const n of nodes)
    for (const list of n.classBox
      ? [n.classBox.attributes, n.classBox.methods]
      : [n.attributeRows ?? []]) {
      const member = list.find((m) => m.id === id);
      if (member) return { member, list };
    }
  return undefined;
}

const NOTHING: Pointed['targets'] = [];

/** 新しい枠と区切りの文字。 */
const NEW_CONDITION = text('condition', '条件');

function newLabel(
  { state, sequence, classes, er, mindmap, gantt, journey, usecase, requirement }: FlowGraph,
  shape?: AddableShape,
): Text {
  if (requirement)
    return shape === 'element'
      ? text('New element', '新しい要素')
      : text('New requirement', '新しい要求');
  if (usecase)
    return shape === 'actor'
      ? text('New actor', '新しいアクター')
      : text('New use case', '新しいユースケース');
  if (journey) return text('New task', '新しい作業');
  if (gantt) return text('New task', '新しいタスク');
  if (mindmap) return text('New branch', '新しい枝');
  if (classes) return text('New class', '新しいクラス');
  if (er) return text('New entity', '新しいエンティティ');
  if (sequence) return text('New participant', '新しい参加者');
  return state ? text('New state', '新しい状態') : text('New node', '新しいノード');
}

/** 画像にする図と、画面と同じ配置。 */
export type VisiblePart = {
  readonly graph: FlowGraph;
  readonly sizes: GraphSizes;
  readonly layout: GraphLayout;
};

/** 配置のうち、`graph` にあるものだけ。 */
function layoutOf({ nodes, edges }: FlowGraph, layout: GraphLayout): GraphLayout {
  const keep = <T>(places: ReadonlyMap<string, T>, items: readonly { readonly id: string }[]) => {
    const ids = new Set(items.map(({ id }) => id));
    return new Map([...places].filter(([id]) => ids.has(id)));
  };
  return { ...layout, nodes: keep(layout.nodes, nodes), edges: keep(layout.edges, edges) };
}

type Pointed = NonNullable<ReturnType<typeof targetsAt>>;

type Options = {
  readonly parser: DiagramParser;
  readonly layoutEngine: LayoutEngine;
  readonly document: SourceDocument;
  readonly initialSource: string;
  readonly settings: ViewSettings;
};

// @trace SPEC-VIEW-004 SPEC-VIEW-011 SPEC-VIEW-012 SPEC-EDIT-012 SPEC-EDIT-013 SPEC-STATE-006 SPEC-SEQ-006 SPEC-CLASS-006 SPEC-GROUP-005
/** 本文から図を作り、図の操作を本文の書き換えにする。本文をどこで持つかによらない。 */
export function useDiagram({ parser, layoutEngine, document, initialSource, settings }: Options) {
  const [current, setCurrent] = useState(() => ({
    source: initialSource,
    /** 今の図のもとの本文。誤りがある間は、直近の正しい本文 */
    drawn: initialSource,
    view: nextView(null, parser.parse(initialSource)),
  }));
  // @trace SPEC-MIND-012
  /** マインドマップで閉じている枝。本文には書かない */
  const [{ closed, packed }, setFolding] = useState(ALL_OPEN);
  const setClosed = useCallback(
    (change: (closed: ReadonlySet<string>) => ReadonlySet<string>) =>
      setFolding((now) => withClosed(now, change(now.closed))),
    [],
  );
  // @trace SPEC-VIEW-045 SPEC-VIEW-047
  /** 図を見せるだけで、図からは本文を変えない。開き直すと、いつも編集できる状態に戻る */
  const [isPresenting, setIsPresenting] = useState(false);
  const say = useSay();
  const timer = useRef<number | undefined>(undefined);
  const [notice, setNotice] = useState<Text | null>(null);
  /** 操作の結果の知らせ。書き換えた本文が外から戻ってきても残し、本文が変われば消える */
  const [report, setReport] = useState<{ source: string; message: Text } | null>(null);

  /** 本文が変わったので、すぐに図を作り直す。 */
  const update = useCallback(
    (source: string) => {
      window.clearTimeout(timer.current);
      setNotice(null);
      setCurrent((previous) => {
        const view = nextView(previous.view, parser.parse(source));
        const drawn = view.graph === previous.view.graph ? previous.drawn : source;
        return { source, drawn, view };
      });
    },
    [parser],
  );
  /** 入力が続いている間は待って、図を作り直す。 */
  const updateSoon = useCallback(
    (source: string) => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => update(source), UPDATE_DELAY_MS);
    },
    [update],
  );
  /** 別の本文に入れ替える。前の図は残さない。 */
  const reset = useCallback(
    (source: string) => {
      window.clearTimeout(timer.current);
      setNotice(null);
      setFolding(ALL_OPEN);
      setIsPresenting(false);
      setCurrent({ source, drawn: source, view: nextView(null, parser.parse(source)) });
    },
    [parser],
  );
  useEffect(() => () => window.clearTimeout(timer.current), []);

  /** 図の表示は少し遅れるので、いつも今の本文を解析し直してから書き換え箇所を決める。 */
  const plan = useCallback(
    (op: GraphOperation): EditPlan => {
      const source = document.getSource();
      const outcome = parser.parse(source);
      if (hasErrors(outcome)) {
        return {
          ok: false,
          reason: text(
            'Fix the errors in the code before editing from the diagram',
            '図から編集するには、先に本文の誤りを直してください',
          ),
        };
      }
      const result = planEdit(source, outcome.graph, op);
      const { graph } = outcome;
      const isSimple =
        isFlowchart(graph) &&
        op.kind !== 'pasteNodes' &&
        op.kind !== 'remove' &&
        op.kind !== 'reconnect' &&
        op.kind !== 'setArrowKind' &&
        op.kind !== 'setNodeShape' &&
        op.kind !== 'setDirection' &&
        !(op.kind === 'connect' && graph.frames.some((f) => f.id === op.from || f.id === op.to)) &&
        !isGroupEdit(graph, op);
      if (!result.ok || isSimple) return result;
      // 消す操作と、端の付け替えと、種類や形の変更と、枠の操作と、フローチャート以外の操作は、ほかに影響することがあるので、書き換えた本文を読み直して確かめる
      const after = parser.parse(applyEdits(source, result.edits));
      if (!hasErrors(after) && isExpectedEdit(graph, after.graph, op)) return result;
      return {
        ok: false,
        reason: text(
          'This cannot be rewritten safely as it is. Change it in the code',
          'この書き方のままでは安全に書き換えられないので、コードで直してください',
        ),
      };
    },
    [parser, document],
  );
  /** 待っている更新を先に済ませてから、理由を出す。後から更新が走ると、理由が消えてしまう。 */
  const refuse = useCallback(
    (reason: Text) => {
      window.clearTimeout(timer.current);
      const source = document.getSource();
      if (source !== current.source) update(source);
      setNotice(reason);
    },
    [current, update, document],
  );
  const canEditLabel = useCallback(
    (target: LabelTarget) => {
      if (isPresenting) return false;
      const result = plan(labelOperation(target, shownLabel(current.view.graph, target)));
      if (result.ok) setNotice(null);
      else refuse(result.reason);
      return result.ok;
    },
    [current, plan, refuse, isPresenting],
  );
  /** 書き換えた箇所を返す。できなければ理由を出して `null` */
  const edit = useCallback(
    (op: GraphOperation): readonly TextEdit[] | null => {
      // 図からの書き換えは、すべてここを通る
      if (isPresenting) return null;
      const result = plan(op);
      if (!result.ok) {
        refuse(result.reason);
        return null;
      }
      if (result.edits.length > 0) {
        document.apply(result.edits);
        update(document.getSource());
      }
      return result.edits;
    },
    [plan, refuse, update, document, isPresenting],
  );
  // @trace SPEC-MIND-013
  /** マインドマップを書き換え、枝の開閉を今の ID に移す。今の図と枝の ID を返し、できなければ `null` */
  const editBranches = useCallback(
    (op: GraphOperation) => {
      const before = parser.parse(document.getSource()).graph;
      if (!edit(op)) return null;
      const { graph } = parser.parse(document.getSource());
      const ids = branchIdsAfter(before, graph, op);
      setFolding((now) => ({
        closed: sameBranches(ids.kept, now.closed),
        packed: sameBranches(ids.kept, now.packed),
      }));
      return { graph, ...ids };
    },
    [edit, parser, document],
  );
  /** 書き換えたら `true`。できなければ理由を出す。 */
  const run = useCallback(
    (op: GraphOperation): boolean =>
      (current.view.graph.mindmap ? editBranches(op) : edit(op)) !== null,
    [current, edit, editBranches],
  );
  const onEditLabel = useCallback(
    (target: LabelTarget, label: string): string | null => {
      const { nodes, requirement, mindmap } = parser.parse(document.getSource()).graph;
      if (mindmap) return editBranches(labelOperation(target, label))?.kept.get(target.id) ?? null;
      if (!run(labelOperation(target, label))) return null;
      if (!requirement || target.kind !== 'node') return null;
      // 要求図では名前が ID なので、同じ順番のものを、改名した後のものとみなす
      const at = nodes.findIndex((n) => n.id === target.id);
      return parser.parse(document.getSource()).graph.nodes[at]?.id ?? null;
    },
    [run, editBranches, parser, document],
  );
  const onRemove = useCallback(
    (targets: readonly LabelTarget[]) => {
      const frame = targets.find((t) => t.kind === 'frame');
      if (frame) return run({ kind: 'removeFrame', frameId: frame.id });
      const idsOf = (kind: ChosenKind) => targets.filter((t) => t.kind === kind).map((t) => t.id);
      return run({
        kind: 'remove',
        nodeIds: idsOf('node'),
        edgeIds: idsOf('edge'),
        noteIds: idsOf('note'),
        memberIds: idsOf('member'),
      });
    },
    [run],
  );
  /** 動かした後のレーンの ID を返す。動かせなければ `null`。ID を書いていないレーンの ID は、順番で変わる */
  const onMoveLane = (frameId: string, by: -1 | 1): string | null => {
    const lanes = () => lanesOf(parser.parse(document.getSource()).graph);
    const at = lanes().findIndex((f) => f.id === frameId);
    if (!run({ kind: 'moveLane', frameId, by })) return null;
    return lanes()[at + by]?.id ?? null;
  };
  /** 関係の ID は両端の名前で決まるので、逆にした後の ID を返す。できなければ `null` */
  const onReverse = (edgeId: string): string | null => {
    const edges = () => parser.parse(document.getSource()).graph.edges;
    const at = edges().findIndex((e) => e.id === edgeId);
    return run({ kind: 'reverseRequirementRelation', edgeId }) ? (edges()[at]?.id ?? null) : null;
  };
  /** 新しい枠の ID を返す。囲めなければ `null` */
  const onGroup = (nodeIds: readonly string[]): string | null => {
    const frameId = newNodeId(document.getSource());
    const { graph } = current.view;
    const isLane = graph.swimlane && nodeIds.every((id) => laneOf(graph, id) === null);
    const title = say(
      graph.usecase || graph.c4
        ? text('New boundary', '新しい境界')
        : isLane
          ? text('New lane', '新しいレーン')
          : graph.classes
            ? text('New namespace', '新しい名前空間')
            : text('New group', '新しい枠'),
    );
    if (!run({ kind: 'wrapNodes', nodeIds, frameId, title })) return null;
    if (!graph.classes) return frameId;
    // namespace の ID は、入っている枠の名前も含む
    const { frames } = parser.parse(document.getSource()).graph;
    return frames.find((f) => f.nodeIds.includes(nodeIds[0] ?? ''))?.id ?? null;
  };
  const onAdd = (shape: AddableShape, parent?: string): string | null => {
    const { graph } = parser.parse(document.getSource());
    const newName = say(newLabel(current.view.graph, shape));
    const label = graph.requirement ? newRequirementName(graph.requirement, newName) : newName;
    const nodeId = graph.requirement ? label : newNodeId(document.getSource());
    const place = parent === undefined ? {} : { parent };
    return run({ kind: 'addNode', nodeId, label, shape, ...place }) ? nodeId : null;
  };

  // @trace SPEC-EDIT-026 SPEC-EDIT-028
  /** `center` を中心に置く、文字を書いたノード。名前と位置は、1 回で書く */
  const noteAt = (written: string, center: Point, parent: string | null): GraphOperation => {
    const label = normalizeLabel(written);
    const { width, height } = plainNodeSize(label);
    return {
      ...{ kind: 'addNode', nodeId: newNodeId(document.getSource()), label, shape: 'rectangle' },
      at: { x: center.x - width / 2, y: center.y - height / 2 },
      ...(parent === null ? {} : { parent }),
    };
  };
  /** 文字を書く前に、そこに足せるかを確かめる。足せなければ理由を出す */
  const canAddAt = (center: Point, parent: string | null): boolean => {
    if (isPresenting) return false;
    const result = plan(noteAt('x', center, parent));
    if (result.ok) setNotice(null);
    else refuse(result.reason);
    return result.ok;
  };
  /** 足したら `true`。文字がなければ、何もしない */
  const onAddAt = (label: string, center: Point, parent: string | null): boolean =>
    normalizeLabel(label) !== '' && run(noteAt(label, center, parent));

  // @trace SPEC-MIND-002
  /** 足した枝の ID を返す。足せなければ `null`。`target` が `null` なら根を足す */
  const onAddBranch = (target: string | null, place: 'child' | 'sibling'): string | null => {
    const label = say(newLabel(current.view.graph));
    const done = editBranches({ kind: 'addBranch', target, place, label });
    const added = done?.added ?? null;
    if (!done || added === null) return null;
    setClosed((now) => openAbove(done.graph, now, added));
    return added;
  };

  // @trace SPEC-MIND-011
  /** 入れ替えた後の 2 つの枝の ID を返す。できなければ `null`。同じ名前の枝の ID は、順番で変わる */
  const onSwapBranches = (a: string, b: string): string[] | null => {
    // 下の枝は場所に残るので、開閉も場所に残る
    const done = editBranches({ kind: 'swapBranches', nodeIds: [a, b] });
    return done && [a, b].flatMap((id) => done.kept.get(id) ?? []);
  };
  /** 前の ID から、移した後の ID。移せなければ `null` */
  const onMoveBranch = (nodeId: string, parent: string): ReadonlyMap<string, string> | null => {
    const done = editBranches({ kind: 'moveBranch', nodeId, parent });
    if (!done) return null;
    // 閉じた枝の下へ移したら、移した枝が見えるように開く
    const moved = done.kept.get(nodeId) ?? nodeId;
    setClosed((now) => openAbove(done.graph, now, moved));
    return done.kept;
  };

  // @trace SPEC-GANTT-003
  /** `at` 番目の行のタスクの ID。ID は行の順番で変わることがある */
  const taskRows = () => {
    const { gantt, journey } = parser.parse(document.getSource()).graph;
    return journey?.rows ?? gantt?.rows;
  };
  const taskAt = (at: number) => taskRows()?.at(at)?.id ?? null;
  const rowOf = (id: string) => taskRows()?.findIndex((r) => r.id === id) ?? -1;
  /** 足したタスクの ID を返す。足せなければ `null`。`after` が `null` なら最後に足す */
  const onAddTask = (after: string | null): string | null => {
    const nodeId = newNodeId(document.getSource());
    const label = say(newLabel(current.view.graph));
    const at = after === null ? -1 : rowOf(after) + 1;
    return run({ kind: 'addTask', after, nodeId, label }) ? taskAt(at) : null;
  };
  /** 動かした後のタスクの ID を返す。動かせなければ `null` */
  const onMoveTask = (nodeId: string, by: -1 | 1): string | null => {
    const before = document.getSource();
    const at = rowOf(nodeId);
    if (!run({ kind: 'moveTask', nodeId, by })) return null;
    return document.getSource() === before ? nodeId : taskAt(at + by);
  };

  /** 連番が変わるため、操作した位置から次の選択先を決める。 */
  const onTimeline = (op: TimelineOperation): string | null => {
    const { timeline } = parser.parse(document.getSource()).graph;
    if (!timeline) return null;
    const id = op.kind === 'addTimelineItem' ? op.after : op.nodeId;
    const at = id ? timelinePosition(timeline, id) : null;
    if (!run(op)) return null;
    const periods = parser.parse(document.getSource()).graph.timeline?.periods;
    if (!periods) return null;
    if (!at) return periods.at(-1)?.id ?? null;
    const { index, event, period } = at;
    if (op.kind === 'addTimelineItem') {
      if (op.item === 'period') return periods[index + 1]?.id ?? null;
      return periods[index]?.events[event < 0 ? period.events.length : event + 1]?.id ?? null;
    }
    return (
      (event < 0 ? periods[index + op.by]?.id : periods[index]?.events[event + op.by]?.id) ?? null
    );
  };

  /** 足したメモの ID を返す。足せなければ `null` */
  const onAddNote = (targets: readonly string[], after?: string): string | null => {
    const label = say(text('New note', '新しいメモ'));
    const op = { kind: 'addNote', targets, label, ...(after ? { after } : {}) } as const;
    const before = parser.parse(document.getSource()).graph;
    return run(op) ? addedNoteId(before, parser.parse(document.getSource()).graph, op) : null;
  };

  /** 新しい囲みの ID を返す。囲めなければ `null` */
  const onBox = (nodeIds: readonly string[]): string | null => {
    if (!run({ kind: 'boxParticipants', nodeIds, title: say(text('New box', '新しい囲み')) }))
      return null;
    const { sequence } = parser.parse(document.getSource()).graph;
    return sequence?.boxes.find((b) => b.members.includes(nodeIds[0] ?? ''))?.key ?? null;
  };
  const onAddTitle = (): string | null =>
    run({ kind: 'addTitle', title: say(text('New title', '新しい題')) }) ? TITLE_KEY : null;

  /** 付け替えた後の矢印の ID を返す。付け替えられなければ `null`。両端のノードで ID が決まるので、変わる */
  const onReconnect = (edgeId: string, side: 'from' | 'to', nodeId: string): string | null => {
    const edges = () => parser.parse(document.getSource()).graph.edges;
    const at = edges().findIndex((e) => e.id === edgeId);
    if (!run({ kind: 'reconnect', edgeId, side, nodeId })) return null;
    return edges()[at]?.id ?? null;
  };

  // @trace SPEC-EDIT-024
  const onSetDirection = (direction: DirectionWord) => {
    const before = parser.parse(document.getSource()).graph.direction;
    if (!run({ kind: 'setDirection', direction })) return;
    const source = document.getSource();
    const { graph } = parser.parse(source);
    if (graph.direction === before || !graph.nodes.some((n) => n.position.value)) return;
    const message = text(
      'Nodes you placed by hand stay where they are. To arrange all nodes in the new direction, click "Reset layout"',
      '位置を決めたノードは、動かしていません。すべてを新しい向きに並べ直すには、「自動配置に戻す」を押してください',
    );
    setReport({ source, message });
  };

  /** 動かした後のメッセージの ID を返す。動かせなければ `null` */
  const onMoveMessage = (edgeId: string, by: -1 | 1): string | null => {
    const op = { kind: 'moveMessage', edgeId, by } as const;
    const before = parser.parse(document.getSource()).graph;
    if (!run(op)) return null;
    return movedMessageId(before, parser.parse(document.getSource()).graph, op);
  };

  /** 足した属性か操作の ID を返す。足せなければ `null` */
  const onAddMember = (nodeId: string, kind: 'attribute' | 'method'): string | null => {
    const before = parser.parse(document.getSource()).graph;
    const written = before.er
      ? 'string attribute'
      : say(kind === 'attribute' ? text('+attribute', '+属性') : text('+method()', '+操作()'));
    const op = { kind: 'addMember', nodeId, text: written } as const;
    const at = edit(op)?.[0]?.range.start;
    if (at === undefined) return null;
    const after = parser.parse(document.getSource()).graph;
    if (before.er)
      return after.nodes.find((n) => n.id === nodeId)?.attributeRows?.at(-1)?.id ?? null;
    return addedMemberId(before, after, nodeId, at);
  };

  /** 動かした後の ID を返す。動かせなければ `null` */
  const onMoveMember = (memberId: string, by: -1 | 1): string | null => {
    const found = memberOf(parser.parse(document.getSource()).graph.nodes, memberId);
    const other = found?.list[found.list.findIndex((m) => m.id === memberId) + by];
    // 行の中身を入れ替えるので、動かした行は、となりの行の ID になる
    return other && run({ kind: 'moveMember', memberId, by }) ? other.id : null;
  };

  const { source, drawn, view } = current;
  const { graph, problems, stale } = view;
  const shownNotice = notice ?? (report?.source === source ? report.message : null);
  // @trace SPEC-VIEW-024 SPEC-VIEW-025
  /** コードのカーソルと、そのときの本文。図の側を操作したら `null` */
  const [cursor, setCursor] = useState<{ base: string; offset: number | null } | null>(null);
  const onCursor = useCallback(
    (base: string, offset: number | null) => setCursor({ base, offset }),
    [],
  );
  const lastPointed = useRef<{ drawn: string; pointed: Pointed | null }>({ drawn, pointed: null });
  /** カーソルの所の要素。打った直後で図がまだ古い間は、前のものをそのままにする */
  const pointed = useMemo(() => {
    const last = lastPointed.current;
    let next: Pointed | null = null;
    if (cursor && !stale) {
      if (cursor.base === drawn)
        next = cursor.offset === null ? null : targetsAt(drawn, graph, cursor.offset);
      else if (last.drawn === drawn) next = last.pointed;
    }
    lastPointed.current = { drawn, pointed: next };
    return next;
  }, [cursor, drawn, graph, stale]);

  // @trace SPEC-VIEW-021 SPEC-VIEW-023
  const [chosen, setChosen] = useState<readonly LabelTarget[]>([]);
  const onChoose = useCallback((targets: readonly LabelTarget[]) => {
    setChosen(targets);
    if (targets.length > 0) setCursor(null);
  }, []);
  const onLeaveCode = useCallback(() => setCursor(null), []);
  const lastLit = useRef('');
  /** 図で選んだものか、カーソルの所の要素を書いた所を、コードで強調する。 */
  useEffect(() => {
    const isChosen = chosen.length > 0;
    const ranges = isChosen ? codeRanges(drawn, graph, chosen) : pointed ? [pointed.range] : [];
    const key = isChosen ? JSON.stringify(chosen) : pointed ? 'cursor' : '';
    const isNew = key !== lastLit.current;
    if (!isNew && key === '') return;
    lastLit.current = key;
    // 打っている所からコードを動かさないよう、見せに行くのは図で選んだときだけ
    document.highlight({ base: drawn, ranges, isNew: isNew && isChosen });
  }, [document, drawn, graph, chosen, pointed]);
  const { graph: shown, folds } = useMemo(() => foldBranches(graph, closed), [graph, closed]);
  const onFold = useCallback((id: string) => setClosed((now) => toggleFold(now, id)), [setClosed]);
  // @trace SPEC-MIND-016
  /** 閉じた枝の下に空けてある場所を詰める */
  const onPack = useCallback(() => setFolding((now) => ({ ...now, packed: now.closed })), []);
  const canPack = [...folds].some(([id, { isClosed }]) => isClosed && !packed.has(id));
  const onOpenAbove = useCallback(
    (id: string) => setClosed((now) => openAbove(graph, now, id)),
    [graph, setClosed],
  );
  // @trace SPEC-MIND-012 SPEC-MIND-016
  /** 閉じても残りの枝が動かないように、詰めた枝の下だけを除いて並べる */
  const arrange = useCallback(
    (whole: FlowGraph) => {
      const { graph: placed } = foldBranches(whole, packed);
      const sizes = measureGraph(placed);
      return { sizes, layout: layoutDiagram(layoutEngine, placed, sizes, settings) };
    },
    [packed, layoutEngine, settings],
  );
  // @trace SPEC-MIND-015
  const visiblePart = useCallback(
    (whole: FlowGraph): VisiblePart => {
      const { graph: part } = foldBranches(whole, closed);
      const { sizes, layout } = arrange(whole);
      return { graph: part, sizes, layout: part === whole ? layout : layoutOf(part, layout) };
    },
    [closed, arrange],
  );
  const { sizes, layout: autoLayout } = useMemo(() => arrange(graph), [graph, arrange]);

  return {
    source,
    problems,
    stale,
    notice: shownNotice && say(shownNotice),
    setNotice,
    update,
    updateSoon,
    onCursor,
    reset,
    refuse,
    /** 図のうち、閉じた枝の下を除いた所と、その配置 */
    visiblePart,
    /** 本文の誤りと、まだ正確に出せない要素。利用者に見せる文 */
    remarks: [
      ...problems.map((p) => {
        const line = source.slice(0, p.range.start).split('\n').length;
        return say(text(`Line ${line}: ${p.message}`, `${line} 行目: ${p.message}`));
      }),
      ...unsupportedNotes(graph).map(say),
    ],
    /** `Diagram` にそのまま渡すもの */
    diagram: {
      graph: shown,
      isPresenting,
      onPresent: setIsPresenting,
      wholeGraph: graph,
      folds,
      onFold,
      onOpenAbove,
      canPack,
      onPack,
      sizes,
      autoLayout,
      cursor,
      pointed: pointed?.targets ?? NOTHING,
      onChoose,
      onLeaveCode,
      canEditLabel,
      onEditLabel,
      onAdd,
      canAddAt,
      onAddAt,
      onC4Boundary: (op: C4BoundaryOperation) => {
        run(op);
      },
      onAddC4: (macro: C4Macro, label: string, parent?: string) => {
        const nodeId = newNodeId(document.getSource());
        return run({ kind: 'addC4', macro, label, nodeId, ...(parent ? { parent } : {}) })
          ? nodeId
          : null;
      },
      onAddNote,
      onBlock: run,
      onUsecase: run,
      onRequirement: (op: RequirementOperation) => {
        run(op);
      },
      onReverse,
      onPlaceInNamespace: (nodeIds: readonly string[], namespace: string | null) => {
        run({ kind: 'placeInNamespace', nodeIds, namespace });
      },
      onPlaceInFrame: (nodeId: string, frameId: string | null, at?: Point) =>
        run({ kind: 'placeInFrame', nodeId, frameId, ...(at ? { at } : {}) }),
      onNestFrame: (frameId: string, parent: string | null) => {
        run({ kind: 'nestFrame', frameId, parent });
      },
      onPlaceInLane: (nodeIds: readonly string[], lane: string | null) => {
        run({ kind: 'placeInLane', nodeIds, lane });
      },
      onMoveLane,
      onAddBranch,
      onTimeline,
      onAddTask,
      onMoveTask,
      onScore: (nodeId: string, score: number) => run({ kind: 'setJourneyScore', nodeId, score }),
      onShiftTask: (nodeId: string, start: number) => {
        run({ kind: 'shiftTask', nodeId, start });
      },
      onResizeTask: (nodeId: string, end: number) => {
        run({ kind: 'resizeTask', nodeId, end });
      },
      onSetTaskState: (nodeId: string, state: TaskState, on: boolean) => {
        run({ kind: 'setTaskState', nodeId, state, on });
      },
      onSwapBranches,
      onMoveBranch,
      onGroup,
      onCopyNodes(points: ReadonlyMap<string, Point>) {
        if (stale || drawn !== document.getSource()) {
          refuse(
            text(
              'Wait for the diagram to match the code before copying',
              '本文と図が一致してからコピーしてください',
            ),
          );
          return null;
        }
        const result = copyNodes(drawn, graph, points);
        if (result.ok) return result.value;
        refuse(result.reason);
        return null;
      },
      onPasteNodes(copy: NodeCopy, count: number) {
        const op = pasteNodes(document.getSource(), copy, count);
        return edit(op) ? op.nodes.map((n) => n.id) : null;
      },
      onRemove,
      onMove: (nodeId: string, to: { readonly x: number; readonly y: number }) => {
        run({ kind: 'moveNode', nodeId, to });
      },
      onReconnect,
      onSetArrowKind: (edgeId: string, arrow: ArrowKind) => {
        run({ kind: 'setArrowKind', edgeId, arrow });
      },
      onSetMessageArrow: (edgeId: string, arrow: MessageArrow) => {
        run({ kind: 'setMessageArrow', edgeId, arrow });
      },
      onSetNodeShape: (nodeId: string, shape: BracketShape) => {
        run({ kind: 'setNodeShape', nodeId, shape });
      },
      onSetDirection,
      onMoveMessage,
      onSetRelation: (edgeId: string, relation: Relation) => {
        run({ kind: 'setRelation', edgeId, relation });
      },
      onSetActivation: (edgeId: string, activation: Activation | null) => {
        run({ kind: 'setActivation', edgeId, activation });
      },
      onBox,
      onAddTitle,
      onWrap: (edgeIds: readonly string[], word: WrapWord) => {
        run({ kind: 'wrapMessages', edgeIds, word, title: say(NEW_CONDITION) });
      },
      onSplit: (edgeId: string) => {
        run({ kind: 'splitFrame', edgeId, title: say(NEW_CONDITION) });
      },
      onMoveParticipant: (nodeId: string, to: number, boxKey: string | null) => {
        run({ kind: 'moveParticipant', nodeId, to, boxKey });
      },
      onResetPositions: () => {
        run({ kind: 'resetPositions' });
      },
      onAddMember,
      onMoveMember,
      onSetMember: (memberId: string, written: string) => {
        run({ kind: 'editMember', memberId, text: written });
      },
      onConnect: (from: string, to: string, place?: MessagePlace, until?: MessagePlace | null) => {
        const label = say(
          current.view.graph.c4
            ? text('New relation', '新しい関係')
            : text('New message', '新しいメッセージ'),
        );
        run({
          ...{ kind: 'connect', from, to, label },
          ...(place ? { place } : {}),
          ...(until === undefined ? {} : { until }),
        });
      },
    },
  };
}
