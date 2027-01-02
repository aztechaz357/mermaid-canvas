import {
  Background,
  BaseEdge,
  ConnectionLineType,
  ControlButton,
  Controls,
  type CoordinateExtent,
  type Edge,
  EdgeLabelRenderer,
  type EdgeProps,
  type FitViewOptions,
  Handle,
  type Node,
  type NodeProps,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useConnection,
  useOptionsStore,
  useReactFlow,
  ViewportPortal,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { isNarrow } from '../application/bar-place.ts';
import { c4Caption } from '../application/c4-caption.ts';
import { CLASS_PADDING, classRows } from '../application/class-box.ts';
import type { Target } from '../application/code-ranges.ts';
import { hasDecisions, isAlignable } from '../application/decision-corners.ts';
import { finishLines } from '../application/decision-layout.ts';
import { entityCells } from '../application/entity-box.ts';
import { findText } from '../application/find-text.ts';
import { boxColors, frameRects, NODE_FILL, NODE_STROKE } from '../application/frame-shape.ts';
import { layoutGantt, moveTime, timeOf } from '../application/gantt-layout.ts';
import { actorPath, centerOf, cylinderPath } from '../application/geometry.ts';
import { FORMATS, type ImageFormat } from '../application/image-file.ts';
import type {
  ActivationBar,
  Box,
  FrameBox,
  GraphLayout,
  GraphSizes,
  Lifeline,
  NoteBox,
  Point,
  SequenceBoxPlace,
  SequenceCaption,
  SequenceFrameBox,
  Size,
} from '../application/layout-engine.ts';
import { canJump, lineJumps } from '../application/line-jumps.ts';
import {
  NOTE_FILL,
  NOTE_STROKE,
  type NoteLook,
  noteLines,
  noteLook,
} from '../application/note-shape.ts';
import { liftFrame, liftNode, placeNodes, positionsOf } from '../application/placement.ts';
import {
  ARROW_HEAD,
  endMarks,
  HEAD_PATHS,
  type HeadShape,
  lineStyle,
  middleOf,
  routePath,
} from '../application/route-path.ts';
import { selectionName } from '../application/selection-name.ts';
import {
  BOX_STROKE,
  boxFill,
  rectColor,
  shownTitle,
  tabPath,
} from '../application/sequence-frame-shape.ts';
import { activationDepthAt, messagePlaceAt, selfPull } from '../application/sequence-layout.ts';
import { NUMBER_RADIUS, numberFont } from '../application/sequence-number.ts';
import { LINE_HEIGHT, textLines } from '../application/text-lines.ts';
import type { ViewSettings } from '../application/view-settings.ts';
import type { ArrowKind } from '../domain/arrow-kind.ts';
import type { BlockOperation } from '../domain/block-edit.ts';
import type { C4BoundaryOperation } from '../domain/c4-boundary-edit.ts';
import type { C4Macro } from '../domain/c4-edit.ts';
import { type RelationType, relationOf, reversed } from '../domain/class-edit.ts';
import {
  type Classifier,
  memberMarks,
  type Visibility,
  withClassifier,
  withVisibility,
} from '../domain/class-member.ts';
import type { DirectionWord } from '../domain/direction.ts';
import { isWithin } from '../domain/frame-connect.ts';
import { frameOf } from '../domain/frame-place.ts';
import type { TaskState } from '../domain/gantt-edit.ts';
import {
  type Activation,
  type AttributeRow,
  type Cardinality,
  type ClassBox,
  type Direction,
  END_ID,
  type EntityAttribute,
  type FlowGraph,
  type Frame,
  type NodeShape,
  type Paint,
  type Relation,
  type RequirementBox,
  START_ID,
} from '../domain/graph.ts';
import type { BracketShape } from '../domain/label.ts';
import { linksIn } from '../domain/links.ts';
import type { MessageArrow } from '../domain/message-arrow.ts';
import type { Fold } from '../domain/mindmap-fold.ts';
import { type AddableShape, isFlowchart, type NodeCopy } from '../domain/plan-edit.ts';
import type { RequirementOperation } from '../domain/requirement-edit.ts';
import { boxHolding, isTitle, stepParticipant } from '../domain/sequence-box.ts';
import type { MessagePlace } from '../domain/sequence-edit.ts';
import { dividerAt, type WrapWord } from '../domain/sequence-frame.ts';
import { frameMarks } from '../domain/state-edit.ts';
import { laneOf } from '../domain/swimlane-edit.ts';
import { type Text, text } from '../domain/text.ts';
import type { TimelineOperation } from '../domain/timeline-edit.ts';
import type { UsecaseOperation } from '../domain/usecase-edit.ts';
import { ArrowTools } from './ArrowTools.tsx';
import { BranchLine, useSprouting } from './BranchLine.tsx';
import { C4BoundaryTools } from './C4BoundaryTools.tsx';
import { Choice } from './Choice.tsx';
import { isCovered, isTyping } from './diagram-keys.ts';
import { EdgeEnds, type EdgeSide } from './EdgeEnds.tsx';
import { FindBar } from './FindBar.tsx';
import { FrameChoice } from './FrameChoice.tsx';
import { GanttTools } from './GanttTools.tsx';
import {
  type ChartNode,
  ChartView,
  ganttNodes,
  type HeldTask,
  type TaskNode,
  TaskView,
} from './GanttViews.tsx';
import {
  type JourneyNode,
  JourneyView,
  journeyNodes,
  type StepNode,
  StepView,
} from './JourneyViews.tsx';
import { LabelField } from './LabelField.tsx';
import { LabelEditingContext, type LabelTarget } from './label-editing.ts';
import { useSay } from './language.ts';
import { MessageLine } from './MessageLine.tsx';
import { MessageTools } from './MessageTools.tsx';
import { Minimap, type MinimapContent, type MinimapItem } from './Minimap.tsx';
import { entityWidths, shownLabel } from './measure.ts';
import { PickSet, ShapePicture } from './PickSet.tsx';
import { RequirementRows } from './RequirementRows.tsx';
import { RequirementTools } from './RequirementTools.tsx';
import { SelectionBar } from './SelectionBar.tsx';
import { SwimlaneTools } from './SwimlaneTools.tsx';
import {
  type TimelineItemNode,
  TimelineItemView,
  type TimelineNode,
  TimelineTools,
  TimelineView,
  timelineNodes,
} from './TimelineViews.tsx';
import { Tips } from './Tips.tsx';
import { UsecaseTools } from './UsecaseTools.tsx';
import { boxBetween, touches, useRange } from './use-range.ts';

type ShapeNode = Node<
  {
    label: string;
    /** ノードに出す文字。折り返したもの */
    shown: string;
    c4: { techn: string; descr: string } | undefined;
    shape: NodeShape;
    sequence: boolean;
    direction: Direction;
    classBox: ClassBox | undefined;
    requirement: RequirementBox | undefined;
    attributes: readonly EntityAttribute[] | undefined;
    attributeRows: readonly AttributeRow[] | undefined;
    paint: Paint | undefined;
  },
  'shape'
>;
/** シーケンス図の縦の線。図の全体と同じ大きさにして、表示を全体に合わせる目安にもする */
type LifelinesNode = Node<
  {
    lifelines: readonly Lifeline[];
    bars: readonly ActivationBar[];
    frames: readonly SequenceFrameBox[];
    boxes: readonly SequenceBoxPlace[];
    /** 今離すと参加者が入る囲みの `key` */
    landing?: string;
  },
  'lifelines'
>;
/** 参加者の縦の線の、線を引ける所。大きさは、引いた線を受ける範囲。`nodeId` は参加者 */
type LifelineNode = Node<{ nodeId: string }, 'lifeline'>;
/** 枠の題か、シーケンス図の区切りの行。押して選べる。`shown` は、ここで描く文字 */
type CaptionNode = Node<
  { name: string; shown: string | null; caption: SequenceCaption },
  'caption'
>;
/** メモと、相手につなぐ点線。`label` は、折り返す前の文字 */
type NoteNode = Node<{ label: string; note: NoteBox; look: NoteLook }, 'note'>;
type FrameNode = Node<
  {
    frame: Frame;
    box: FrameBox;
    direction: Direction;
    isSelected: boolean;
    /** つなげない相手。枠を矢印でつなげない図では `null` */
    related: ReadonlySet<string> | null;
  },
  'frame'
>;
/** `anchor` は文字を置く場所。文字がなければ線の中ほど */
type RoutedEdge = Edge<
  {
    path: string;
    label: string;
    anchor: Point;
    points: readonly Point[];
    caption: string;
    labelSize: Size | undefined;
    hasBorder: boolean;
    marks: ReturnType<typeof endMarks>;
    /** シーケンス図の番号と、その丸の中心 */
    number: { readonly text: string; readonly at: Point } | undefined;
    /** 多重度 */
    ends: readonly { readonly side: string; readonly text: string; readonly at: Point }[];
    /** 多重度を書き換える欄を置く所 */
    tips: { readonly start: Point; readonly end: Point } | undefined;
  },
  'routed'
>;

/** 矢印が入る側と、出る側。 */
const SIDES: Readonly<Record<Direction, readonly [Position, Position]>> = {
  TB: [Position.Top, Position.Bottom],
  BT: [Position.Bottom, Position.Top],
  LR: [Position.Left, Position.Right],
  RL: [Position.Right, Position.Left],
};

const ALL_SIDES = [Position.Top, Position.Right, Position.Bottom, Position.Left] as const;

// @trace SPEC-EDIT-025
/** 線を引き始める点。どの点から引いても、書くコードは同じになる。 */
function PullPoints({
  sides = ALL_SIDES,
  title,
  className = '',
  isConnectable = true,
}: {
  readonly sides?: readonly Position[];
  readonly title: Text;
  readonly className?: string;
  readonly isConnectable?: boolean;
}) {
  const say = useSay();
  return sides.map((side) => (
    <Handle
      key={side}
      id={side}
      type="source"
      position={side}
      isConnectable={isConnectable}
      isConnectableEnd={false}
      className={className}
      title={say(title)}
    />
  ));
}

/** 足せる形と、ボタンの文字、その説明。 */
type Addable = readonly (readonly [AddableShape, name: Text, title: Text])[];
const STATES: Addable = [['rounded', text('State', '状態'), text('Add a state', '状態を足す')]];
const CLASSES: Addable = [['class', text('Class', 'クラス'), text('Add a class', 'クラスを足す')]];
const ENTITIES: Addable = [
  ['entity', text('Entity', 'エンティティ'), text('Add an entity', 'エンティティを足す')],
];
const PEOPLE: Addable = [
  ['rectangle', text('Participant', '参加者'), text('Add a participant', '参加者を足す')],
  ['actor', text('Actor', '人'), text('Add an actor', '人を足す')],
];
const USECASES: Addable = [
  ['actor', text('Actor', 'アクター'), text('Add an actor', 'アクターを足す')],
  ['circle', text('Use case', 'ユースケース'), text('Add a use case', 'ユースケースを足す')],
  [
    'rectangle',
    text('Rectangular use case', '四角のユースケース'),
    text('Add a rectangular use case', '四角のユースケースを足す'),
  ],
];
const REQUIREMENTS: Addable = [
  ['requirement', text('Requirement', '要求'), text('Add a requirement', '要求を足す')],
  ['element', text('Element', '要素'), text('Add an element', '要素を足す')],
];
const SHAPES: readonly (readonly [BracketShape, name: Text, title: Text])[] = [
  ['rectangle', text('Rectangle', '四角'), text('Add a rectangle node', '四角のノードを足す')],
  ['rounded', text('Rounded', '角丸'), text('Add a rounded node', '角丸のノードを足す')],
  ['diamond', text('Diamond', 'ひし形'), text('Add a diamond node', 'ひし形のノードを足す')],
  ['circle', text('Circle', '丸'), text('Add a circle node', '丸のノードを足す')],
  ['cylinder', text('Cylinder', '円柱'), text('Add a cylinder node', '円柱のノードを足す')],
];
const DIRECTION_NAMES: readonly (readonly [DirectionWord, Text])[] = [
  ['TB', text('TB (top to bottom)', 'TB（上から下）')],
  ['TD', text('TD (top to bottom)', 'TD（上から下）')],
  ['BT', text('BT (bottom to top)', 'BT（下から上）')],
  ['LR', text('LR (left to right)', 'LR（左から右）')],
  ['RL', text('RL (right to left)', 'RL（右から左）')],
];

/** 線の種類を選ぶボタン。 */
const RELATIONS: readonly (readonly [RelationType, Text])[] = [
  ['association', text('Association', '関連')],
  ['inheritance', text('Inheritance', '継承')],
  ['realization', text('Realization', '実現')],
  ['composition', text('Composition', 'コンポジション')],
  ['aggregation', text('Aggregation', '集約')],
  ['dependency', text('Dependency', '依存')],
];

/** ER 図の線の端の数を選ぶボタン。 */
const CARDINALITIES: readonly (readonly [Cardinality, Text])[] = [
  ['onlyOne', text('1', '1')],
  ['zeroOrOne', text('0..1', '0..1')],
  ['oneOrMore', text('1..*', '1..*')],
  ['zeroOrMore', text('0..*', '0..*')],
];

/** クラスのメンバーと ER の属性に共通の、行全体の選択と編集。 */
function MemberRow({
  member,
  text,
  top,
  height,
  width,
  children,
}: {
  member: string;
  text: string;
  top: number;
  height: number;
  width: number;
  children: ReactNode;
}) {
  const { chosen = [], pointed = [], choose, edit } = useContext(LabelEditingContext);
  const isIn = (targets: readonly Target[]) =>
    targets.some((t) => t.kind === 'member' && t.id === member);
  const self = { kind: 'member', id: member } as const;
  return (
    // biome-ignore lint/a11y/useSemanticElements: SVG の中には button を置けない
    <g
      className={`class-member${isIn(chosen) ? ' selected' : ''}${isIn(pointed) ? ' pointed' : ''}`}
      role="button"
      tabIndex={-1}
      aria-label={text}
      onClick={(event) => {
        event.stopPropagation();
        choose?.(event, self);
      }}
      onDoubleClick={(event) => {
        event.stopPropagation();
        edit?.(self);
      }}
      onKeyDown={() => {}}
    >
      <rect className="member-hit" x={2} y={top} width={Math.max(0, width - 4)} height={height} />
      {children}
    </g>
  );
}

// @trace SPEC-ER-009 SPEC-ER-010
/** エンティティの箱の中身。編集欄には、表示用に組み立てる前の原文を入れる。 */
function EntityRowsView({
  data,
  width,
}: {
  readonly data: ShapeNode['data'];
  readonly width: number;
}) {
  const attributes = data.attributes ?? [];
  const rows = data.attributeRows ?? [];
  const { target, commit, cancel } = useContext(LabelEditingContext);
  const active = target?.kind === 'member' ? rows.findIndex((r) => r.id === target.id) : -1;
  const editing = rows[active];
  const { title, cells, dividers, columnLines, height } = entityCells(
    data.label,
    attributes,
    entityWidths(attributes),
  );
  const { stroke } = boxColors(data.paint);
  const top = dividers[0] ?? height;
  const columns = columnLines.length + 1;
  return (
    <>
      <svg className="class-rows" role="img" aria-label={data.label}>
        {/* 名前の欄は箱の色のままにし、表を白くする。箱の縁は覆わない */}
        <rect
          x={2}
          y={top}
          width={Math.max(0, width - 4)}
          height={Math.max(0, height - top - 2)}
          fill="#fff"
        />
        {dividers.map((y) => (
          <line key={y} x1={0} x2={width} y1={y} y2={y} stroke={stroke} />
        ))}
        {columnLines.map((x) => (
          <line key={x} x1={x} x2={x} y1={top} y2={height} stroke={stroke} />
        ))}
        {title.map((t) => (
          <text
            key={t.y}
            className="bold"
            style={{ fill: data.paint?.color }}
            x={width / 2}
            y={t.y + 14 * 0.35}
            textAnchor="middle"
          >
            {t.text}
          </text>
        ))}
        {dividers.map((y, i) => {
          const row = rows[i];
          const shown = cells.slice(i * columns, (i + 1) * columns).map((c) => (
            <text key={c.x} x={c.x} y={c.y + 14 * 0.35}>
              {c.text}
            </text>
          ));
          return row ? (
            <MemberRow
              key={row.id}
              member={row.id}
              text={row.written}
              top={y}
              height={(dividers[i + 1] ?? height) - y}
              width={width}
            >
              {shown}
            </MemberRow>
          ) : (
            <g key={y}>{shown}</g>
          );
        })}
      </svg>
      {editing && (
        <div className="member-field" style={{ top: dividers[active] }}>
          <LabelField
            initialLabel={editing.written}
            onCommit={(written) => commit({ kind: 'member', id: editing.id }, written)}
            onCancel={cancel}
          />
        </div>
      )}
    </>
  );
}

type ClassRowsProps = {
  readonly id: string;
  readonly data: ShapeNode['data'];
  readonly box: ClassBox;
  readonly width: number;
};

// @trace SPEC-CLASS-011
/** クラスの箱の中身。属性と操作の行は、押して選び、ダブルクリックで書き換える。種類の行も、ダブルクリックで書き換える */
function ClassRowsView({ id, data, box, width }: ClassRowsProps) {
  const { label } = data;
  const { rows, dividers } = classRows(label, box);
  const { target, commit, cancel, edit } = useContext(LabelEditingContext);
  const members = [...box.attributes, ...box.methods];
  const editing = rows.find(
    (r) => r.member !== undefined && target?.kind === 'member' && target.id === r.member,
  );
  return (
    <>
      <svg className="class-rows" role="img" aria-label={label}>
        {dividers.map((y) => (
          <line key={y} x1={0} x2={width} y1={y} y2={y} stroke={boxColors(data.paint).stroke} />
        ))}
        {rows.map(({ text, y, align, look, member }) => {
          const shown = (
            <text
              className={look}
              style={{ fill: data.paint?.color }}
              x={align === 'middle' ? width / 2 : CLASS_PADDING}
              y={y + 14 * 0.35}
              textAnchor={align}
            >
              {text}
            </text>
          );
          // 種類の行は、はじめの 1 行
          if (member === undefined && box.annotation !== '' && y === rows[0]?.y)
            return (
              // biome-ignore lint/a11y/useSemanticElements: SVG の中には button を置けない
              <g
                key={y}
                className="class-annotation"
                role="button"
                tabIndex={-1}
                aria-label={text}
                onKeyDown={() => {}}
                onDoubleClick={(event) => {
                  event.stopPropagation();
                  edit?.({ kind: 'annotation', id });
                }}
              >
                <rect
                  className="member-hit"
                  x={2}
                  y={y - LINE_HEIGHT / 2}
                  width={Math.max(0, width - 4)}
                  height={LINE_HEIGHT}
                />
                {shown}
              </g>
            );
          if (member === undefined) return <g key={y}>{shown}</g>;
          return (
            <MemberRow
              key={y}
              member={member}
              text={text}
              top={y - LINE_HEIGHT / 2}
              height={LINE_HEIGHT}
              width={width}
            >
              {shown}
            </MemberRow>
          );
        })}
      </svg>
      {editing?.member !== undefined && (
        <div className="member-field" style={{ top: editing.y - LINE_HEIGHT / 2 - 4 }}>
          <LabelField
            initialLabel={members.find((m) => m.id === editing.member)?.written ?? ''}
            onCommit={(written) => commit({ kind: 'member', id: editing.member ?? '' }, written)}
            onCancel={cancel}
          />
        </div>
      )}
    </>
  );
}

/** 線を引いている参加者かノードの ID。縦の線なら、その参加者 */
const pulledId = ({ id, type, data }: Pick<Node, 'id' | 'type' | 'data'>): string =>
  type === 'lifeline' ? (data as LifelineNode['data']).nodeId : id;

// @trace SPEC-SEQ-014
function ShapeNodeView({
  id,
  data,
  selected,
  isConnectable,
  width = 0,
  height = 0,
}: NodeProps<ShapeNode>) {
  const [inSide, outSide] = SIDES[data.direction];
  // つなぐ先を選んでいる間は、ノードのどこで離してもつながるように、受け口を全体に広げる
  const canReceive = useConnection((c) => c.inProgress && pulledId(c.fromNode) !== id);
  const { target, commit, cancel } = useContext(LabelEditingContext);
  // 標準の色は app.css にあるので、本文で指定した色だけを重ねる
  const { paint } = data;
  // 形を線で描くものは、箱ではなく線に色を付ける
  const hasPath = ['actor', 'cylinder', 'diamond'].includes(data.shape);
  const pathStyle = { fill: paint?.fill, stroke: paint?.stroke };
  return (
    <div
      className={`shape shape-${data.shape}${selected ? ' selected' : ''}`}
      // 名前を編集する欄を、名前の行に重ねる。種類があれば、名前は 2 行目になる
      style={
        hasPath
          ? undefined
          : {
              paddingTop:
                data.classBox?.annotation || data.requirement
                  ? 27
                  : data.classBox || data.shape === 'entity'
                    ? 7
                    : undefined,
              background: paint?.fill,
              borderColor: paint?.stroke,
            }
      }
    >
      {data.shape === 'diamond' && (
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
          <polygon
            style={pathStyle}
            points="50,0 100,50 50,100 0,50"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      )}
      {data.shape === 'cylinder' && (
        <svg aria-hidden="true">
          <path
            style={pathStyle}
            d={cylinderPath({ x: 1, y: 1, width: width - 2, height: height - 2 })}
          />
        </svg>
      )}
      {data.shape === 'actor' && (
        <svg aria-hidden="true">
          <path style={pathStyle} d={actorPath({ x: 0, y: 0, width, height })} />
        </svg>
      )}
      {data.classBox && <ClassRowsView id={id} data={data} box={data.classBox} width={width} />}
      {data.requirement && (
        <RequirementRows
          id={id}
          label={data.label}
          box={data.requirement}
          width={width}
          paint={paint}
        />
      )}
      {data.shape === 'entity' && <EntityRowsView data={data} width={width} />}
      {data.classBox &&
        target?.id === id &&
        (target.kind === 'annotation' || target.kind === 'typeParameter') && (
          <div className="member-field" style={{ top: 2 }}>
            <LabelField
              initialLabel={
                target.kind === 'annotation' ? data.classBox.annotation : data.classBox.type
              }
              onCommit={(next) => commit({ kind: target.kind, id }, next)}
              onCancel={cancel}
            />
          </div>
        )}
      <Handle
        type="target"
        position={inSide}
        isConnectableStart={false}
        className={canReceive ? 'receiving' : ''}
      />
      {target?.id === id &&
      (target.kind === 'node' || target.kind === 'techn' || target.kind === 'descr') ? (
        <LabelField
          initialLabel={target.kind === 'node' ? data.label : (data.c4?.[target.kind] ?? '')}
          onCommit={(label) => commit(target, label)}
          onCancel={cancel}
        />
      ) : (
        !data.classBox &&
        !data.requirement &&
        data.shape !== 'entity' && <span style={{ color: paint?.color }}>{data.shown}</span>
      )}
      <PullPoints
        // シーケンス図の線は縦の線から引くので、箱には 1 つだけ置く
        {...(data.sequence ? { sides: [outSide] } : {})}
        className={isMark(data.shape) ? 'outside' : ''}
        isConnectable={isConnectable}
        title={text('Drag to connect', '引いてつなぐ')}
      />
      <FoldButton id={id} />
      <LinkMarks label={data.label} />
    </div>
  );
}

// @trace SPEC-VIEW-050 SPEC-VIEW-051
/** 文字の中の URL を開く印。文字を押すと選べるままにするので、文字とは別に、右上の角へ出す。 */
function LinkMarks({ label }: { readonly label: string }) {
  const say = useSay();
  const links = linksIn(label);
  if (links.length === 0) return null;
  return (
    <div className="links nodrag nopan">
      {links.map((url) => {
        const name = say(text(`Open ${url}`, `${url} を開く`));
        // VS Code は、図の画面の一番外に届いた、リンクのクリックを見て開く。伝わるのを止めない
        return (
          <a key={url} href={url} target="_blank" rel="noreferrer" title={name}>
            <svg role="img" aria-label={name} viewBox="0 0 12 12">
              <path d="M3 9 9 3M4.5 3H9V7.5" />
            </svg>
          </a>
        );
      })}
    </div>
  );
}

/** リンクの印を押したか。そうなら、選択や編集をしない */
const isOnLink = ({ target }: { readonly target: EventTarget | null }) =>
  target instanceof Element && target.closest('.links') !== null;

// @trace SPEC-MIND-012
/** マインドマップの、枝の下を閉じるか開くボタン。下に枝がなければ出さない。 */
function FoldButton({ id }: { readonly id: string }) {
  const say = useSay();
  const { folds, fold } = useContext(LabelEditingContext);
  const state = folds?.get(id);
  if (!state) return null;
  const { isClosed, count } = state;
  const name = say(
    isClosed
      ? text(`Expand (hidden branches: ${count})`, `開く（隠れている枝: ${count}）`)
      : text('Collapse', '折りたたむ'),
  );
  return (
    <button
      type="button"
      className="fold nodrag nopan"
      aria-label={name}
      title={name}
      // 枝の文字と混ざらないように、スタイルシートで出す
      data-mark={isClosed ? `+${count}` : '−'}
      onClick={(event) => {
        event.stopPropagation();
        fold?.(id);
      }}
      onDoubleClick={(event) => event.stopPropagation()}
    />
  );
}

// @trace SPEC-GROUP-006
function FrameView({ id, data }: NodeProps<FrameNode>) {
  const { frame, box, direction, isSelected, related } = data;
  // 中のノードから引いているときなどは、つなげないので受けない
  const canReceive = useConnection(
    (c) => c.inProgress && related !== null && c.fromNode.id !== id && !related.has(c.fromNode.id),
  );
  const within = <T extends Box>(b: T): T => ({ ...b, x: b.x - box.x, y: b.y - box.y });
  const [inSide] = SIDES[direction];
  const title = box.title && centerOf(within(box.title));
  return (
    <>
      <svg
        className={isSelected ? 'frame selected' : 'frame'}
        role="img"
        aria-label={frame.title || frame.id}
        aria-hidden={frame.id === LOOSE_LANE.id}
      >
        {frameRects(frame.kind, box, frame.paint).map((r) => {
          const { x, y, width, height } = within(r);
          return (
            <rect
              key={`${r.y} ${r.width} ${r.height}`}
              {...{ x, y, width, height }}
              rx={r.radius}
              fill={r.fill}
              stroke={r.stroke}
              strokeWidth={r.strokeWidth}
              {...(r.dash ? { strokeDasharray: '4 4' } : {})}
            />
          );
        })}
        {title && (
          <g {...(box.turned ? { transform: `rotate(-90 ${title.x} ${title.y})` } : {})}>
            <Lines label={frame.title} center={title} size={14} color={frame.paint?.color} />
          </g>
        )}
      </svg>
      {/* 引けない枠でも、枠につないだ矢印を出すために要る */}
      <Handle
        type="target"
        position={inSide}
        isConnectable={related !== null}
        isConnectableStart={false}
        className={canReceive ? 'receiving' : ''}
      />
      <PullPoints
        isConnectable={related !== null}
        className={isSelected ? 'shown' : ''}
        title={text('Drag to connect the frame', '引いて枠をつなぐ')}
      />
    </>
  );
}

function Lines(props: { label: string; center: Point; size: number; color?: string | undefined }) {
  const { label, center, size, color } = props;
  return (
    <text style={{ fill: color }}>
      {textLines(label, center, size).map(({ text, x, y }) => (
        <tspan key={y} x={x} y={y}>
          {text}
        </tspan>
      ))}
    </text>
  );
}

// @trace SPEC-SEQ-014 SPEC-SEQ-017
function LifelinesView({ data }: NodeProps<LifelinesNode>) {
  return (
    <svg aria-hidden="true" className="lifelines">
      {data.boxes.map(({ box, color, caption }) => (
        <rect
          key={caption.id}
          className={`sequence-box ${caption.id === data.landing ? 'landing' : ''}`.trim()}
          {...box}
          fill={boxFill(color)}
          stroke={BOX_STROKE}
        />
      ))}
      {data.frames
        .filter((f) => f.word === 'rect')
        .map(({ box, color }) => (
          <rect key={box.y} className="sequence-rect" {...box} fill={rectColor(color)} />
        ))}
      {data.lifelines.map(({ x, top, bottom }) => (
        <line key={x} x1={x} x2={x} y1={top} y2={bottom} />
      ))}
      {data.bars.map((bar) => (
        <rect key={`${bar.x} ${bar.y}`} {...bar} {...boxColors()} />
      ))}
      {data.frames
        .filter((f) => f.word !== 'rect')
        .map(({ box, word, tab, captions }) => (
          <g key={box.y} className="sequence-frame" stroke={NODE_STROKE}>
            <rect {...box} />
            {captions.slice(1).map(({ id, y }) => (
              <line key={id} x1={box.x} x2={box.x + box.width} y1={y} y2={y} />
            ))}
            <path d={tabPath(tab)} fill={NODE_FILL} />
            <Lines label={word === 'par_over' ? 'par' : word} center={centerOf(tab)} size={13} />
          </g>
        ))}
    </svg>
  );
}

// @trace SPEC-SEQ-021 SPEC-SEQ-024
function LifelineView({ data: { nodeId } }: NodeProps<LifelineNode>) {
  const say = useSay();
  // 同じ縦の線の上でも離せる。箱から引いたときは、ほかの参加者だけ
  const canReceive = useConnection(
    (c) => c.inProgress && (c.fromNode.type === 'lifeline' || pulledId(c.fromNode) !== nodeId),
  );
  return (
    <>
      <Handle
        type="target"
        position={Position.Left}
        isConnectableStart={false}
        className={canReceive ? 'receiving' : ''}
      />
      <Handle
        type="source"
        position={Position.Right}
        isConnectableEnd={false}
        title={say(text('Drag to send a message', '引いてメッセージを送る'))}
      />
    </>
  );
}

function CaptionView({ data: { name, shown, caption }, selected }: NodeProps<CaptionNode>) {
  const { target, commit, cancel } = useContext(LabelEditingContext);
  const { id, text: title, x, y, title: place } = caption;
  const isEditing = target?.kind === 'frame' && target.id === id;
  const center = centerOf(place ?? caption);
  return (
    <div className={selected ? 'caption selected' : 'caption'}>
      {shown !== null && !isEditing && (
        <svg role="img" aria-label={name}>
          <Lines label={shown} center={{ x: center.x - x, y: center.y - y }} size={14} />
        </svg>
      )}
      {isEditing && (
        <LabelField
          initialLabel={title}
          onCommit={(next) => commit({ kind: 'frame', id }, next)}
          onCancel={cancel}
        />
      )}
    </div>
  );
}

function NoteView({ id, data: { label, note, look }, selected }: NodeProps<NoteNode>) {
  const { target, commit, cancel } = useContext(LabelEditingContext);
  const { box, line } = note;
  const isEditing = target?.kind === 'note' && target.id === id;
  const lines = noteLines(note, look);
  return (
    <div className={selected ? 'note selected' : 'note'}>
      <svg role="img" aria-label={label}>
        {/* 線も文字も、図の全体での位置で持っている */}
        <g transform={`translate(${-box.x}, ${-box.y})`}>
          {line && <path d={routePath(line, false)} strokeDasharray={look.dash} />}
          <rect {...box} fill={NOTE_FILL} stroke={NOTE_STROKE} strokeWidth={look.borderWidth} />
          {!isEditing && (
            <text textAnchor={look.align}>
              {lines.map(({ text, x, y }) => (
                <tspan key={y} x={x} y={y}>
                  {text}
                </tspan>
              ))}
            </text>
          )}
        </g>
      </svg>
      {isEditing && (
        <LabelField
          initialLabel={label}
          onCommit={(next) => commit({ kind: 'note', id }, next)}
          onCancel={cancel}
        />
      )}
      <LinkMarks label={label} />
    </div>
  );
}

function RoutedEdgeView({ id, data, markerEnd, style }: EdgeProps<RoutedEdge>) {
  const { target, commit, cancel } = useContext(LabelEditingContext);
  if (!data) return null;
  const { path, label, anchor, labelSize, hasBorder, marks, ends, number, tips } = data;
  const isEditing = target?.kind === 'edge' && target.id === id;
  const side =
    target?.id === id && (target.kind === 'startText' || target.kind === 'endText')
      ? target.kind
      : null;
  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        // 文字を押しても選べるメッセージは、線の当たりを細くして、縦の線から引ける所を残す
        {...(!hasBorder && label ? { interactionWidth: 10 } : {})}
        {...(markerEnd ? { markerEnd } : {})}
        {...(style ? { style } : {})}
      />
      {number && (
        <g className="sequence-number">
          <circle cx={number.at.x} cy={number.at.y} r={NUMBER_RADIUS} />
          <text
            x={number.at.x}
            y={number.at.y + numberFont(number.text) * 0.35}
            fontSize={numberFont(number.text)}
          >
            {number.text}
          </text>
        </g>
      )}
      {marks.map((m) => (
        <path key={m.path} className={m.hollow ? 'mark hollow' : 'mark'} d={m.path} />
      ))}
      {ends.map(({ side, text, at }) => (
        <g key={side} className="edge-label end-label">
          <Lines label={text} center={at} size={12} />
        </g>
      ))}
      {labelSize && !isEditing && (
        <g className="edge-label">
          <rect
            x={anchor.x - labelSize.width / 2}
            y={anchor.y - labelSize.height / 2}
            {...labelSize}
            {...(hasBorder ? { className: 'boxed', rx: 6 } : {})}
          />
          <Lines label={data.caption} center={anchor} size={13} />
        </g>
      )}
      {side && tips && (
        <EdgeLabelRenderer>
          <div
            className="edge-label-field"
            style={{
              transform: `translate(-50%, -50%) translate(${tips[side === 'startText' ? 'start' : 'end'].x}px, ${tips[side === 'startText' ? 'start' : 'end'].y}px)`,
            }}
          >
            <LabelField
              initialLabel={
                ends.find((e) => e.side === (side === 'startText' ? 'start' : 'end'))?.text ?? ''
              }
              onCommit={(next) => commit({ kind: side, id }, next)}
              onCancel={cancel}
            />
          </div>
        </EdgeLabelRenderer>
      )}
      {isEditing && (
        <EdgeLabelRenderer>
          <div
            className="edge-label-field"
            style={{ transform: `translate(-50%, -50%) translate(${anchor.x}px, ${anchor.y}px)` }}
          >
            <LabelField
              initialLabel={label}
              onCommit={(next) => commit({ kind: 'edge', id }, next)}
              onCancel={cancel}
            />
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

/** 上に重なる道具の並びを避けて、全体を収める。幅が狭いと、並びは 2 段以上になる。 */
const SIDE_PADDING = 24;
/** 左下の拡大のボタンに、横に伸びるレーンの題が隠れない幅 */
const BUTTONS_WIDTH = 56;
/** 狭い欄で、選んだものへの操作の欄を下に出すために空けておく高さ */
const BAR_HEIGHT = 150;
/** 高さがこれより低い欄では、図が小さくなりすぎるので空けない */
const MIN_HEIGHT_FOR_BAR = 480;
const fitOptions = (
  toolbarHeight: number,
  graph?: FlowGraph,
  pane?: HTMLElement | null,
): FitViewOptions => {
  const hasRoomBelow =
    pane && isNarrow(pane.clientWidth) && pane.clientHeight >= MIN_HEIGHT_FOR_BAR;
  const isRows = graph?.swimlane && (graph.direction === 'LR' || graph.direction === 'RL');
  return {
    maxZoom: 1,
    padding: {
      top: `${toolbarHeight + 28}px`,
      right: `${SIDE_PADDING}px`,
      bottom: `${hasRoomBelow ? BAR_HEIGHT : 24}px`,
      left: `${isRows ? BUTTONS_WIDTH : SIDE_PADDING}px`,
    },
  };
};
const nodeTypes = {
  shape: ShapeNodeView,
  lifelines: LifelinesView,
  lifeline: LifelineView,
  caption: CaptionView,
  note: NoteView,
  frame: FrameView,
  chart: ChartView,
  task: TaskView,
  timeline: TimelineView,
  timelineItem: TimelineItemView,
  journey: JourneyView,
  step: StepView,
};
const edgeTypes = { routed: RoutedEdgeView };

/** 本文の ID とは重ならない、縦の線のノードの ID。 */
const LIFELINES_ID = '\n';
/** 図の全体や、ほかの要素を中に含むもの。覆ってよい */
const BACKGROUNDS = new Set(['lifelines', 'lifeline', 'frame', 'chart', 'timeline', 'journey']);
const isMark = (shape: NodeShape) => shape === 'start' || shape === 'end' || shape === 'bar';
const isBracketShape = (shape: AddableShape): shape is BracketShape =>
  SHAPES.some(([s]) => s === shape);
const unionOf = (boxes: readonly Box[]): Box => {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
  };
};
const lifelineId = (nodeId: string) => `${LIFELINES_ID}line ${nodeId}`;
const captionId = (key: string) => `${LIFELINES_ID}${key}`;

const headId = (head: HeadShape) => `${head}-head`;
const HEADS = ['arrow', 'cross', 'open'] as const;

/** 矢印の先。選んで線を太くしても、大きさは変わらない。 */
function ArrowHeads() {
  const { length, width } = ARROW_HEAD;
  return (
    <svg aria-hidden="true" className="definitions">
      {HEADS.map((head) => (
        <marker
          key={head}
          id={headId(head)}
          markerUnits="userSpaceOnUse"
          markerWidth={length}
          markerHeight={width}
          refX={1}
          refY={width / 2}
          orient="auto"
        >
          <path className={head === 'arrow' ? undefined : 'line-head'} d={HEAD_PATHS[head]} />
        </marker>
      ))}
    </svg>
  );
}

/** 後ろに置き、押せないようにするノード。 */
const BEHIND = {
  zIndex: -1,
  draggable: false,
  connectable: false,
  focusable: false,
  style: { pointerEvents: 'none' },
} as const;

/** スイムレーン図で、レーンの外のノードを置く、題のないレーン。本文にはない */
const LOOSE_LANE: Frame = {
  id: ' loose-lane',
  kind: 'lane',
  title: '',
  parent: null,
  nodeIds: [],
  direction: null,
};

const holds = (box: Box, at: Point) =>
  at.x >= box.x && at.x <= box.x + box.width && at.y >= box.y && at.y <= box.y + box.height;

const isSame = (a: LabelTarget, b: LabelTarget) => a.kind === b.kind && a.id === b.id;

/** 枠の中にあるものと、その枠が入っている枠。つなぐと、枠とその中身を結ぶ線になる */
const relatedTo = (graph: FlowGraph, frameId: string): ReadonlySet<string> =>
  new Set(
    [...graph.nodes, ...graph.frames]
      .map((x) => x.id)
      .filter((id) => isWithin(graph, id, frameId) || isWithin(graph, frameId, id)),
  );

/** 枠の題を押せる所 */
const captionBox = ({ x, y, title }: FrameBox): Box =>
  title
    ? { x: title.x - 8, y: title.y - 3, width: title.width + 16, height: title.height + 6 }
    : { x, y, width: 80, height: 18 };

/** 題のノードの ID から、その枠と、題を押せる所を引く */
function frameCaption(graph: FlowGraph, layout: GraphLayout, nodeId: string) {
  const frame = graph.frames.find((f) => captionId(f.id) === nodeId);
  const box = frame && layout.frames.get(frame.id);
  return box ? { frameId: frame.id, box: captionBox(box) } : undefined;
}

function toFlow(
  graph: FlowGraph,
  layout: GraphLayout,
  sizes: GraphSizes,
  held: HeldTask | null = null,
) {
  const drawn = layout.looseLane ? [...graph.frames, LOOSE_LANE] : graph.frames;
  const canConnect = isFlowchart(graph) && !graph.swimlane;
  const frames = drawn.flatMap((frame): FrameNode[] => {
    const box = frame === LOOSE_LANE ? layout.looseLane : layout.frames.get(frame.id);
    if (!box) return [];
    const { x, y, width, height } = box;
    const size = { width, height };
    const related = canConnect ? relatedTo(graph, frame.id) : null;
    const data = { frame, box, direction: graph.direction, isSelected: false, related };
    return [
      { id: frame.id, type: 'frame', position: { x, y }, ...size, measured: size, data, ...BEHIND },
    ];
  });
  const shapes = graph.nodes.flatMap((n): ShapeNode[] => {
    const box = graph.gantt || graph.journey || graph.timeline ? undefined : layout.nodes.get(n.id);
    if (!box) return [];
    const { x, y, width, height } = box;
    const { label, shape, classBox, requirement, attributes } = n;
    const shown = shownLabel(graph, n);
    const data = {
      label,
      shown,
      c4: n.c4,
      sequence: !!graph.sequence,
      attributeRows: n.attributeRows,
      paint: n.paint,
      shape,
      classBox,
      requirement,
      attributes,
      direction: graph.direction,
    };
    // 大きさは計算済みなので、React Flow に測り直させない
    const size = { width, height };
    return [{ id: n.id, type: 'shape', position: { x, y }, ...size, measured: size, data }];
  });
  const look = noteLook(graph);
  const notes = (graph.notes ?? []).flatMap(({ id, label }): NoteNode[] => {
    const note = layout.notes?.get(id);
    if (!note) return [];
    const { x, y, width, height } = note.box;
    const size = { width, height };
    const place = { position: { x, y }, ...size, measured: size };
    const data = { label, note, look };
    return [{ id, type: 'note', ...place, data, draggable: false, connectable: false }];
  });
  const nodes: (
    | ShapeNode
    | LifelinesNode
    | LifelineNode
    | CaptionNode
    | NoteNode
    | FrameNode
    | ChartNode
    | TaskNode
    | TimelineNode
    | TimelineItemNode
    | JourneyNode
    | StepNode
  )[] = [
    ...timelineNodes(layout.timeline),
    ...journeyNodes(layout.journey),
    ...ganttNodes(graph, layout, held),
    ...frames,
    ...shapes,
    ...notes,
  ];
  for (const { id, title: written, place } of graph.frames) {
    const box = layout.frames.get(id);
    if (!box || (!place && !graph.state && !graph.block && !graph.c4 && !graph.usecase)) continue;
    const { x, y, ...size } = captionBox(box);
    const caption = { id, text: written, x, y, ...size, title: box.title };
    nodes.push({
      id: captionId(id),
      type: 'caption',
      position: { x, y },
      ...size,
      measured: size,
      // 文字は枠と一緒に描いてある
      data: { name: written || id, shown: null, caption },
      draggable: !!graph.state,
      connectable: false,
    });
  }
  if (layout.sequence) {
    const { lifelines, bars, frames, boxes, title, size } = layout.sequence;
    const pullable = graph.nodes.flatMap(({ id }, i): LifelineNode[] => {
      const [line, box] = [lifelines[i], layout.nodes.get(id)];
      if (!line || !box) return [];
      const size = { width: box.width, height: line.bottom - line.top };
      const position = { x: line.x - size.width / 2, y: line.top };
      const node = { id: lifelineId(id), type: 'lifeline', position, ...size } as const;
      return [{ ...node, measured: size, data: { nodeId: id }, ...BEHIND, connectable: true }];
    });
    nodes.unshift(...pullable);
    nodes.unshift({
      id: LIFELINES_ID,
      type: 'lifelines',
      position: { x: 0, y: 0 },
      ...size,
      measured: size,
      data: { lifelines, bars, frames, boxes },
      ...BEHIND,
    });
    const rows = [
      ...frames,
      ...boxes.map(({ caption }) => ({ word: 'box', captions: [caption] })),
      ...(title ? [{ word: 'title', captions: [title] }] : []),
    ];
    for (const { word, captions } of rows) {
      for (const caption of captions) {
        const { x, y, width, height } = caption;
        const size = { width, height };
        const shown = caption.title ? shownTitle({ word, title: caption.text }) : null;
        const data = { name: `${word} ${caption.text}`.trim(), shown, caption };
        const place = { position: { x, y }, ...size, measured: size };
        const id = captionId(caption.id);
        nodes.push({ id, type: 'caption', ...place, data, draggable: false, connectable: false });
      }
    }
  }
  const jumps = layout.hasJumps ? lineJumps(layout.edges) : null;
  const edges = graph.edges.flatMap((e): RoutedEdge[] => {
    const route = layout.edges.get(e.id);
    if (!route) return [];
    const { width, dash, head } = lineStyle(e.kind);
    const style = {
      ...(dash ? { strokeDasharray: '4 4' } : {}),
      // ふつうの太さは、選んだときなどに変わるので、スタイルシートに任せる
      ...(width > 2 ? { strokeWidth: width } : {}),
    };
    const { relation } = e;
    const ends = [
      { side: 'start', text: relation?.startText, at: route.startLabel },
      { side: 'end', text: relation?.endText, at: route.endLabel },
    ].flatMap(({ side, text, at }) => (text && at ? [{ side, text, at }] : []));
    return [
      {
        id: e.id,
        type: 'routed',
        source: e.from,
        target: e.to,
        data: {
          path: routePath(route, head !== null, relation, jumps?.get(e.id)),
          marks: relation ? endMarks(route, relation) : [],
          ends,
          tips: relation
            ? {
                start: route.startLabel ?? route.points[0] ?? anchorOf(route),
                end: route.endLabel ?? route.points.at(-1) ?? anchorOf(route),
              }
            : undefined,
          number: e.number && route.badge ? { text: e.number, at: route.badge } : undefined,
          label: e.label,
          caption: c4Caption(e),
          labelSize: sizes.edgeLabels.get(e.id),
          hasBorder: !graph.sequence,
          anchor: route.labelCenter ?? middleOf(route.points),
          points: route.points,
        },
        ...(head ? { markerEnd: headId(head) } : {}),
        style,
      },
    ];
  });
  return { nodes, edges };
}

const MINIMAP = text('Minimap', 'ミニマップ');

// @trace SPEC-VIEW-028
/** ミニマップに描くもの。図の全体の背景と枠の題は、範囲を決めるのにだけ使う。 */
function toMinimap({ nodes, edges }: ReturnType<typeof toFlow>): MinimapContent {
  const boxes = nodes.map(({ position, width = 0, height = 0 }) => ({
    ...position,
    width,
    height,
  }));
  const items = nodes.flatMap((node, i): MinimapItem[] => {
    const box = boxes[i];
    if (!box) return [];
    const item = { id: node.id, ...box, paint: undefined };
    if (node.type === 'frame') return [{ ...item, look: 'frame', paint: node.data.frame.paint }];
    if (node.type === 'note') return [{ ...item, look: 'note' }];
    if (node.type === 'shape') {
      const { shape, paint } = node.data;
      const isRound = shape === 'circle' || shape === 'start' || shape === 'end';
      const look = shape === 'diamond' ? shape : isRound ? 'round' : 'node';
      return [{ ...item, look, paint }];
    }
    const isCard = node.type === 'task' || node.type === 'timelineItem' || node.type === 'step';
    return isCard ? [{ ...item, look: 'node' }] : [];
  });
  const lifelines = nodes.flatMap((n) => (n.type === 'lifelines' ? n.data.lifelines : []));
  return {
    boxes,
    items,
    lines: [
      ...lifelines.map(({ x, top, bottom }) => ({
        id: `${LIFELINES_ID}${x}`,
        path: `M${x},${top}V${bottom}`,
      })),
      ...edges.flatMap(({ id, data }) => (data ? [{ id, path: data.path }] : [])),
    ],
  };
}

const anchorOf = (route: { readonly points: readonly Point[] }) => middleOf(route.points);

type Props = {
  /** 描く図。マインドマップでは、閉じた枝の下を除いたもの */
  readonly graph: FlowGraph;
  /** 図を見せるだけで、図からは編集しない */
  readonly isPresenting: boolean;
  readonly onPresent: (isPresenting: boolean) => void;
  /** 閉じた枝の下も含む図 */
  readonly wholeGraph: FlowGraph;
  /** マインドマップで、下に枝のある枝の開閉 */
  readonly folds: ReadonlyMap<string, Fold>;
  readonly onFold: (id: string) => void;
  /** 枝が見えるように、その上の枝を開く */
  readonly onOpenAbove: (id: string) => void;
  /** 閉じた枝の下に、詰められる場所が空いている */
  readonly canPack: boolean;
  /** 閉じた枝の下の場所を詰めて、並べ直す */
  readonly onPack: () => void;
  /** 図の見せ方と、その切り替え */
  readonly view: {
    readonly settings: ViewSettings;
    readonly onChange: (settings: ViewSettings) => void;
  };
  /** 範囲を引いて選んだことがあるか。なければ、操作の欄で案内する */
  readonly rangeUse: { readonly isUsed: boolean; readonly onUsed: () => void };
  readonly sizes: GraphSizes;
  /** 利用者が決めた位置を反映する前の、自動配置。閉じた枝の下に空けてある場所も含む */
  readonly autoLayout: GraphLayout;
  /** 選んだものか、図が変わった。最後に選んだものが最後に来る */
  readonly onChoose: (targets: readonly LabelTarget[]) => void;
  /** コードのカーソルが動くたびに、別のものになる。図の側を操作したら `null` */
  readonly cursor: object | null;
  /** コードのカーソルがある所の要素 */
  readonly pointed: readonly Target[];
  /** 図の何もない所を押した */
  readonly onLeaveCode: () => void;
  /** ラベルの編集を始めてよければ `true` を返す */
  readonly canEditLabel: (target: LabelTarget) => boolean;
  /** 名前が ID の図で、名前が変わったら、新しい ID を返す */
  readonly onEditLabel: (target: LabelTarget, label: string) => string | null;
  /** 足したノードの ID を返す。足せなければ `null`。`parent` は、中に足す枠 */
  readonly onC4Boundary: (op: C4BoundaryOperation) => void;
  readonly onAddC4: (macro: C4Macro, label: string, parent?: string) => string | null;
  readonly onAdd: (shape: AddableShape, parent?: string) => string | null;
  /** その場所にノードを足せるか。`parent` は、中に足す枠。足せなければ理由を出す */
  readonly canAddAt: (center: Point, parent: string | null) => boolean;
  /** 足したら `true` */
  readonly onAddAt: (label: string, center: Point, parent: string | null) => boolean;
  /** 足したメモの ID を返す。足せなければ `null`。`after` は、すぐ下に足すメッセージ */
  readonly onAddNote: (targets: readonly string[], after?: string) => string | null;
  /** 足した枝の ID を返す。足せなければ `null`。`target` が `null` なら根を足す */
  readonly onAddBranch: (target: string | null, place: 'child' | 'sibling') => string | null;
  /** 枝を、下の枝ごと `parent` の下へ移す。前の ID から移した後の ID を返し、移せなければ `null` */
  readonly onMoveBranch: (nodeId: string, parent: string) => ReadonlyMap<string, string> | null;
  /** 入れ替えた後の枝の ID を返す。できなければ `null` */
  readonly onSwapBranches: (a: string, b: string) => string[] | null;
  /** 足したタスクの ID を返す。足せなければ `null`。`after` が `null` なら最後に足す */
  readonly onTimeline: (op: TimelineOperation) => string | null;
  readonly onAddTask: (after: string | null) => string | null;
  /** 動かした後のタスクの ID を返す。動かせなければ `null` */
  readonly onMoveTask: (nodeId: string, by: -1 | 1) => string | null;
  readonly onScore: (nodeId: string, score: number) => void;
  readonly onShiftTask: (nodeId: string, start: number) => void;
  readonly onResizeTask: (nodeId: string, end: number) => void;
  readonly onSetTaskState: (nodeId: string, state: TaskState, on: boolean) => void;
  /** 選んだノードを枠で囲み、枠の ID を返す。囲めなければ `null` */
  readonly onGroup: (nodeIds: readonly string[]) => string | null;
  readonly onBlock: (op: BlockOperation) => void;
  readonly onUsecase: (op: UsecaseOperation) => void;
  readonly onRequirement: (op: RequirementOperation) => void;
  readonly onReverse: (edgeId: string) => string | null;
  /** ノードを別のレーンへ移す。`lane` が `null` なら、レーンの外へ出す */
  readonly onPlaceInNamespace: (nodeIds: readonly string[], namespace: string | null) => void;
  readonly onPlaceInFrame: (nodeId: string, frameId: string | null, at?: Point) => boolean;
  readonly onNestFrame: (frameId: string, parent: string | null) => void;
  readonly onPlaceInLane: (nodeIds: readonly string[], lane: string | null) => void;
  /** 動かした後のレーンの ID を返す。動かせなければ `null` */
  readonly onMoveLane: (frameId: string, by: -1 | 1) => string | null;
  /** `place` は、シーケンス図でメッセージを足す場所。なければ最後に足す */
  readonly onConnect: (
    from: string,
    to: string,
    place?: MessagePlace,
    until?: MessagePlace | null,
  ) => void;
  /** シーケンス図のメッセージの矢印の種類を変える */
  readonly onSetMessageArrow: (edgeId: string, arrow: MessageArrow) => void;
  /** フローチャートのノードの形を変える */
  readonly onSetNodeShape: (nodeId: string, shape: BracketShape) => void;
  readonly onSetDirection: (direction: DirectionWord) => void;
  /** フローチャートの矢印の種類を変える */
  readonly onSetArrowKind: (edgeId: string, arrow: ArrowKind) => void;
  /** 付け替えた後の矢印の ID を返す。付け替えられなければ `null` */
  readonly onReconnect: (edgeId: string, side: EdgeSide, nodeId: string) => string | null;
  readonly onMove: (nodeId: string, to: Point) => void;
  readonly onResetPositions: () => void;
  /** 動かした後のメッセージの ID を返す。動かせなければ `null` */
  readonly onMoveMessage: (edgeId: string, by: -1 | 1) => string | null;
  readonly onSetRelation: (edgeId: string, relation: Relation) => void;
  readonly onSetActivation: (edgeId: string, activation: Activation | null) => void;
  /** 続いたメッセージを、新しい枠で囲む */
  /** 新しい囲みの ID を返す。囲めなければ `null` */
  readonly onBox: (nodeIds: readonly string[]) => string | null;
  /** 足した題の ID を返す。足せなければ `null` */
  readonly onAddTitle: () => string | null;
  readonly onWrap: (edgeIds: readonly string[], word: WrapWord) => void;
  /** メッセージの前に、枠の区切りを入れる */
  readonly onSplit: (edgeId: string) => void;
  /** 参加者を、左から `to` 番目（0 から）に動かす */
  readonly onMoveParticipant: (nodeId: string, to: number, boxKey: string | null) => void;
  /** 足した属性か操作の ID を返す。足せなければ `null` */
  readonly onAddMember: (nodeId: string, kind: 'attribute' | 'method') => string | null;
  /** 属性か操作の行を書き換える */
  readonly onSetMember: (memberId: string, written: string) => void;
  /** 動かした後の ID を返す。動かせなければ `null` */
  readonly onMoveMember: (memberId: string, by: -1 | 1) => string | null;
  /** 消せたら `true` を返す */
  readonly onCopyNodes: (points: ReadonlyMap<string, Point>) => NodeCopy | null;
  readonly onPasteNodes: (copy: NodeCopy, count: number) => string[] | null;
  readonly onRemove: (targets: readonly LabelTarget[]) => boolean;
  readonly onExport: (format: ImageFormat) => void;
  readonly onCopyImage: () => void;
  readonly onPreview: () => void;
};

/** 活性の種類と、付けるボタン、外すボタンの文字。 */
const ACTIVATIONS: readonly (readonly [Activation, Text, Text])[] = [
  ['start', text('Start activation', '活性を始める'), text('Remove activation', '活性を外す')],
  [
    'end',
    text('End activation', '活性を終える'),
    text('Remove activation end', '活性の終わりを外す'),
  ],
];

/** 選んだメッセージを囲める枠。 */
const WRAPS: readonly WrapWord[] = ['alt', 'opt', 'loop'];

/** 公開範囲のボタン。 */
const VISIBILITIES: readonly (readonly [Exclude<Visibility, ''>, Text])[] = [
  ['+', text('Public', '公開')],
  ['-', text('Private', '非公開')],
  ['#', text('Protected', '保護')],
  ['~', text('Package', 'パッケージ')],
];
const CLASSIFIERS: readonly (readonly [Exclude<Classifier, ''>, Text])[] = [
  ['*', text('Abstract', '抽象')],
  ['$', text('Static', '静的')],
];

/** これより短い移動（画面の px）は、クリックとみなす。 */
const MIN_DRAG = 5;

/** 押した・動かした・離した、画面での場所。指を離したときは、`touches` が空になる */
const pointerOf = (event: MouseEvent | TouchEvent): Point => {
  const { clientX, clientY } = 'changedTouches' in event ? (event.changedTouches[0] ?? {}) : event;
  return { x: clientX ?? 0, y: clientY ?? 0 };
};

const C4_ELEMENTS: readonly [C4Macro, Text, Text][] = [
  ['Person', text('Person', '人'), text('Add person', '人を足す')],
  ['System', text('System', 'システム'), text('Add system', 'システムを足す')],
  ['Container', text('Container', 'コンテナ'), text('Add container', 'コンテナを足す')],
  ['ContainerDb', text('Database', 'データベース'), text('Add database', 'データベースを足す')],
  ['ContainerQueue', text('Queue', 'キュー'), text('Add queue', 'キューを足す')],
];

/** 空の図を開いたときの、欄の左上の位置。負の位置は書けないので、左や上にも足せるように原点から離す */
const EMPTY_VIEW = { x: -500, y: -500, zoom: 1 };

/** 負の位置は本文に書けないので、そこへは動かさない。 */
const NODE_EXTENT: CoordinateExtent = [
  [0, 0],
  [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY],
];
/** シーケンス図は位置を書かない。左端の囲みの外へも出せるように、制限しない。 */
const ANYWHERE: CoordinateExtent = [
  [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY],
  [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY],
];

function Canvas({
  graph,
  isPresenting,
  onPresent,
  wholeGraph,
  folds,
  onFold,
  onOpenAbove,
  canPack,
  onPack,
  view,
  rangeUse,
  sizes,
  autoLayout: standardLayout,
  onChoose,
  cursor,
  pointed,
  onLeaveCode,
  canEditLabel,
  onEditLabel,
  onAdd,
  canAddAt,
  onAddAt,
  onAddC4,
  onC4Boundary,
  onAddNote,
  onAddBranch,
  onMoveBranch,
  onSwapBranches,
  onTimeline,
  onAddTask,
  onMoveTask,
  onScore,
  onShiftTask,
  onResizeTask,
  onSetTaskState,
  onGroup,
  onBlock,
  onUsecase,
  onRequirement,
  onReverse,
  onPlaceInNamespace,
  onPlaceInFrame,
  onNestFrame,
  onPlaceInLane,
  onMoveLane,
  onConnect,
  onReconnect,
  onSetArrowKind,
  onSetMessageArrow,
  onSetNodeShape,
  onSetDirection,
  onMove,
  onResetPositions,
  onMoveMessage,
  onSetRelation,
  onSetActivation,
  onBox,
  onAddTitle,
  onWrap,
  onSplit,
  onMoveParticipant,
  onAddMember,
  onSetMember,
  onMoveMember,
  onCopyNodes,
  onPasteNodes,
  onRemove,
  onExport,
  onCopyImage,
  onPreview,
}: Props) {
  const say = useSay();
  const { fitView, getViewport, getZoom, setCenter, screenToFlowPosition } = useReactFlow();
  const pane = useRef<HTMLDivElement>(null);
  const [paneWidth, setPaneWidth] = useState(0);
  useLayoutEffect(() => {
    if (!pane.current) return;
    const { current } = pane;
    const measure = () => setPaneWidth(Math.round(current.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(current);
    return () => observer.disconnect();
  }, []);
  // ガントチャートは、欄の幅に合わせて並べる。全体を縮めて収めると、文字が読めなくなる
  const autoLayout = useMemo(
    () =>
      graph.gantt && paneWidth > 0
        ? layoutGantt(graph, graph.gantt, sizes, paneWidth - SIDE_PADDING * 2)
        : standardLayout,
    [graph, sizes, standardLayout, paneWidth],
  );
  /** つかんでいるノードの、今の位置。離すまで本文には書かない */
  const [dragging, setDragging] = useState<{ id: string; to: Point } | null>(null);
  /** 引いているガントチャートのタスク */
  const [heldTask, setHeldTask] = useState<HeldTask | null>(null);
  const positions = useMemo(() => positionsOf(graph), [graph]);
  /** 位置を決めたノードを動かす前の、線を引き終えた配置 */
  const autoDrawn = useMemo(
    () => finishLines(graph, autoLayout, autoLayout, sizes),
    [graph, autoLayout, sizes],
  );
  const flow = useMemo(() => {
    if (graph.gantt) return toFlow(graph, autoLayout, sizes, heldTask);
    const held = dragging && graph.sequence && autoLayout.nodes.get(dragging.id);
    if (held) {
      // 参加者は左右にだけ動く。メッセージは、離して順番が決まってから引き直す
      const nodes = new Map(autoLayout.nodes).set(dragging.id, { ...held, x: dragging.to.x });
      return toFlow(graph, { ...autoLayout, nodes }, sizes);
    }
    const lifted = dragging && (graph.swimlane || graph.state) && autoLayout.nodes.get(dragging.id);
    if (lifted) {
      // レーンや枠の形は変えずに、つかんだノードだけを動かす
      const nodes = new Map(autoLayout.nodes).set(dragging.id, { ...lifted, ...dragging.to });
      return toFlow(graph, { ...autoDrawn, nodes }, sizes);
    }
    const caption = dragging && graph.state && frameCaption(graph, autoLayout, dragging.id);
    if (caption) {
      const { frameId, box } = caption;
      const by = { x: dragging.to.x - box.x, y: dragging.to.y - box.y };
      const moved = toFlow(graph, liftFrame(graph, autoDrawn, frameId, by), sizes);
      // 後に書いた枠の下に隠れないように、つかんだ枠を、枠の中でいちばん前に出す
      const isHeld = (n: (typeof moved.nodes)[number]) =>
        n.type === 'frame' && (n.id === frameId || isWithin(graph, n.id, frameId));
      const others = moved.nodes.filter((n) => !isHeld(n));
      const at = others.findLastIndex((n) => n.type === 'frame') + 1;
      return { ...moved, nodes: others.toSpliced(at, 0, ...moved.nodes.filter(isHeld)) };
    }
    if (!dragging && positions.size === 0) return toFlow(graph, autoDrawn, sizes);
    const placed = dragging
      ? liftNode(graph, autoLayout, positions, dragging)
      : placeNodes(graph, autoLayout, positions);
    return toFlow(graph, finishLines(graph, autoLayout, placed, sizes), sizes);
  }, [graph, sizes, autoLayout, autoDrawn, positions, dragging, heldTask]);

  // 図の中身が変わったときだけ、全体を収め直す。動かすたびに収めると、動かした先が分からなくなる
  const contents = useMemo(
    () =>
      JSON.stringify([
        [...autoLayout.nodes],
        // 空のレーンを足すと、枠だけが増える
        graph.swimlane && [...autoLayout.frames],
        autoLayout.timeline?.size,
        autoLayout.journey?.size,
        [...autoLayout.edges.keys()],
        [...(autoLayout.notes ?? [])].map(([id, { box }]) => [id, box]),
      ]),
    [autoLayout, graph],
  );
  const toolbar = useRef<HTMLDivElement>(null);
  /** 上の欄の高さ。React Flow は、全体を収めるときに `fitViewOptions` の値を使う */
  const [toolbarHeight, setToolbarHeight] = useState(28);
  // 図種や選択肢が変わると、欄の段の数も変わる
  useLayoutEffect(() => setToolbarHeight(toolbar.current?.offsetHeight ?? 0));
  // @trace SPEC-VIEW-046
  /** 編集しているときの、上の欄の高さ。プレゼンモードから戻ったときに、図を隠さないように空けておく */
  const [editingHeight, setEditingHeight] = useState(28);
  useLayoutEffect(() => {
    if (!isPresenting) setEditingHeight(toolbar.current?.offsetHeight ?? 0);
  });
  /** 見つけたものを、描き終えてから見に行く */
  const goToFound = useRef(false);
  // @trace SPEC-EDIT-029 SPEC-GROUP-012
  /** ダブルクリックで足したか、枠を移した直後。収め直すと、その場所が分からなくなる */
  const keepsView = useRef(false);
  /** 空の図では、収めるものがない。頼んでおくと、はじめの 1 つを足したときに動く */
  const isEmpty = flow.nodes.length === 0;
  const [wasEmpty] = useState(isEmpty);
  useEffect(() => {
    const isKept = keepsView.current;
    keepsView.current = false;
    if (goToFound.current || isKept || isEmpty) return;
    const shown = toolbar.current?.offsetHeight ?? 0;
    const height = isPresenting ? Math.max(shown, editingHeight) : shown;
    void fitView(fitOptions(height, graph, pane.current));
  }, [contents, fitView]);

  const [hasMinimap, setHasMinimap] = useState(false);
  const minimap = useMemo(() => toMinimap(flow), [flow]);

  /** 探している文字。欄を閉じていれば `null` */
  const [query, setQuery] = useState<string | null>(null);
  const [foundAt, setFoundAt] = useState(0);
  // @trace SPEC-VIEW-018 SPEC-VIEW-019 SPEC-VIEW-020
  /** 見つけたものと、その中央。描いていないものは除くが、閉じた枝の下のものは、中央なしで入れる */
  const centers = useMemo(
    () => ({
      node: new Map(
        flow.nodes.map(({ id, position, width = 0, height = 0 }) => [
          id,
          { x: position.x + width / 2, y: position.y + height / 2 },
        ]),
      ),
      edge: new Map(flow.edges.map(({ id, data }) => [id, data?.anchor])),
    }),
    [flow],
  );
  const found = useMemo(() => {
    if (query === null) return [];
    return findText(wholeGraph, query).flatMap((t) => {
      const center = centers[t.kind].get(t.id);
      return center || wholeGraph.mindmap ? [{ ...t, center }] : [];
    });
  }, [wholeGraph, centers, query]);
  // コードを変えて、見つけたものが減ることがある
  const foundIndex = Math.min(foundAt, found.length - 1);
  const goTo = (point: Point | undefined) => {
    if (point) void setCenter(point.x, point.y, { zoom: Math.max(1, getZoom()) });
  };
  // @trace SPEC-MIND-014
  const show = (target: (typeof found)[number] | undefined) => {
    // 隠れていれば、開いてから見に行く
    goToFound.current = !!target && !target.center;
    if (target && !target.center) onOpenAbove(target.id);
    else goTo(target?.center);
  };
  useEffect(() => {
    if (goToFound.current) show(found[foundIndex]);
  });
  const search = (next: string) => {
    setQuery(next);
    setFoundAt(0);
    goToFound.current = true;
  };
  const stepFound = (by: -1 | 1) => {
    if (found.length === 0) return;
    const next = (foundIndex + by + found.length) % found.length;
    setFoundAt(next);
    show(found[next]);
  };
  const findBar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      if (event.key.toLowerCase() !== 'f' || isCovered()) return;
      const input = findBar.current?.querySelector('input');
      // コードの欄では、ブラウザの検索を使えるようにしておく
      if (isTyping(event) && event.target !== input) return;
      event.preventDefault();
      // VS Code にも届くと、コードの検索欄が開いて、カーソルを奪う
      event.stopPropagation();
      if (!input) return setQuery('');
      input.focus();
      input.select();
    };
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, []);

  const [target, setTarget] = useState<LabelTarget | null>(null);
  const [chosen, setChosen] = useState<readonly LabelTarget[]>([]);
  const editing = useMemo(
    () => ({
      target,
      commit: (edited: LabelTarget, label: string) => {
        setTarget(null);
        const id = onEditLabel(edited, label);
        if (id !== null) setChosen((now) => now.map((t) => (isSame(t, edited) ? { ...t, id } : t)));
      },
      cancel: () => setTarget(null),
    }),
    [target, onEditLabel],
  );

  // @trace SPEC-EDIT-026 SPEC-EDIT-027 SPEC-EDIT-028
  /** ダブルクリックした所に書いている、新しいノード。確定するまで本文には書かない */
  const [draft, setDraft] = useState<{ center: Point; parent: string | null } | null>(null);
  const startDraft = (event: ReactMouseEvent) => {
    const isPane =
      event.target instanceof Element && event.target.classList.contains('react-flow__pane');
    // スイムレーン図とほかの図種には、位置を書けない
    if (!isPane || !isFlowchart(graph) || graph.swimlane) return;
    const center = screenToFlowPosition({ x: event.clientX, y: event.clientY });
    // 枠は、外側から順に並んでいる
    const around = graph.frames.findLast((f) =>
      flow.nodes.some(
        ({ id, type, position, width = 0, height = 0 }) =>
          type === 'frame' && id === f.id && holds({ ...position, width, height }, center),
      ),
    );
    const parent = around?.id ?? null;
    if (canAddAt(center, parent)) setDraft({ center, parent });
  };
  const commitDraft = (label: string) => {
    setDraft(null);
    if (draft && onAddAt(label, draft.center, draft.parent)) keepsView.current = true;
  };

  const members = useMemo(
    () =>
      graph.nodes.flatMap<{ id: string; written: string }>((n) =>
        n.classBox ? [...n.classBox.attributes, ...n.classBox.methods] : (n.attributeRows ?? []),
      ),
    [graph],
  );
  // コードを変えて消えたものは、選択からも外す
  const selection = useMemo(
    () =>
      chosen.filter((t) =>
        t.kind === 'frame'
          ? graph.sequence?.statements.some((s) => s.key === t.id && s.frame) ||
            graph.frames.some((f) => f.id === t.id)
          : t.kind === 'node' || t.kind === 'edge' || t.kind === 'note' || t.kind === 'member'
            ? [
                ...{
                  node: graph.nodes,
                  edge: graph.edges,
                  note: graph.notes ?? [],
                  member: members,
                }[t.kind],
              ].some(({ id }) => id === t.id)
            : false,
      ),
    [chosen, graph, members],
  );
  useEffect(() => onChoose(selection), [selection, onChoose]);
  // @trace SPEC-VIEW-024 SPEC-VIEW-025
  // コードと図の、後から操作したほうに合わせる
  useEffect(() => {
    if (cursor) setChosen((now) => (now.length > 0 ? [] : now));
  }, [cursor]);
  /** 図の中で、その要素を描いているもの。属性や操作なら、その箱 */
  const drawnId = ({ kind, id }: Target) => {
    if (kind === 'frame') return centers.node.has(captionId(id)) ? captionId(id) : id;
    if (kind !== 'member') return id;
    const owns = (list: readonly { readonly id: string }[] = []) => list.some((m) => m.id === id);
    return graph.nodes.find(
      (n) => owns(n.classBox?.attributes) || owns(n.classBox?.methods) || owns(n.attributeRows),
    )?.id;
  };
  const shownContents = useRef(contents);
  // カーソルが動いたときだけ動かす。図を動かして見ている間は、引き戻さない
  useEffect(() => {
    // 図の中身が変わったときは、全体を収め直している
    const isRefitted = shownContents.current !== contents;
    shownContents.current = contents;
    const [first] = pointed;
    if (isRefitted || !first || !pane.current) return;
    const id = drawnId(first) ?? '';
    const center = first.kind === 'edge' ? centers.edge.get(id) : centers.node.get(id);
    if (!center) return;
    const { x, y, zoom } = getViewport();
    const at = { x: center.x * zoom + x, y: center.y * zoom + y };
    const top = toolbar.current?.offsetHeight ?? 0;
    const { clientWidth, clientHeight } = pane.current;
    const isShown = at.x >= 0 && at.x <= clientWidth && at.y >= top && at.y <= clientHeight;
    if (!isShown) void setCenter(center.x, center.y, { zoom });
  }, [pointed]);
  const shown = useMemo(() => {
    const isSelected = (kind: LabelTarget['kind'], id: string) =>
      selection.some((t) => t.kind === kind && t.id === id);
    const classes = new Map<string, string>();
    const mark = (key: string, name: string) =>
      classes.set(key, `${classes.get(key) ?? ''} ${name}`.trim());
    found.forEach(({ kind, id }, i) => {
      mark(`${kind} ${id}`, i === foundIndex ? 'found found-current' : 'found');
    });
    for (const { kind, id } of pointed) {
      if (kind === 'edge') mark(`edge ${id}`, 'pointed');
      else if (kind === 'frame') {
        // 囲みがなく、題だけのものがある
        const hasBox = flow.nodes.some((n) => n.id === id);
        mark(`node ${hasBox ? id : captionId(id)}`, 'pointed');
      } else if (kind !== 'member') mark(`node ${id}`, 'pointed');
    }
    const marked = (key: string) => {
      const className = classes.get(key);
      return className ? { className } : {};
    };
    return {
      nodes: flow.nodes.map((node) => {
        // つかめないノードの上から引くと、画面が動く
        const held = isPresenting ? { draggable: false } : {};
        const n = { ...node, ...held, ...marked(`node ${node.id}`) };
        // `selected` を付けると、枠が前に出て中身を隠してしまう
        if (n.type === 'frame')
          return { ...n, data: { ...n.data, isSelected: isSelected('frame', n.id) } };
        const isChosen =
          n.type === 'caption'
            ? isSelected('frame', n.data.caption.id)
            : isSelected(n.type === 'note' ? 'note' : 'node', n.id);
        return isChosen ? { ...n, selected: true } : n;
      }),
      edges: flow.edges.map((edge) => {
        const e = { ...edge, ...marked(`edge ${edge.id}`) };
        return isSelected('edge', e.id) ? { ...e, selected: true } : e;
      }),
    };
  }, [flow, selection, found, foundIndex, pointed, isPresenting]);

  /** 状態遷移図で、開始や終了とつなげる状態を 1 つだけ選んでいれば、その ID。 */
  const [first] = selection;
  const only = selection.length === 1 ? first : undefined;
  const onlyState =
    graph.state &&
    only?.kind === 'node' &&
    graph.nodes.some((n) => n.id === only.id && n.shape !== 'start' && n.shape !== 'end')
      ? only.id
      : null;
  const onlyMarks = onlyState === null ? null : frameMarks(graph, onlyState);
  /** シーケンス図で、1 つだけ選んでいる参加者の番号。なければ -1 */
  const onlyPerson =
    graph.sequence && only?.kind === 'node' ? graph.nodes.findIndex((n) => n.id === only.id) : -1;
  /** クラス図で、1 つだけ選んでいる線。 */
  const onlyRelation =
    graph.classes && only?.kind === 'edge' ? graph.edges.find((e) => e.id === only.id) : undefined;
  /** ER 図で、1 つだけ選んでいる線。 */
  const onlyErLine =
    graph.er && only?.kind === 'edge' ? graph.edges.find((e) => e.id === only.id) : undefined;
  /** シーケンス図で、1 つだけ選んでいるメッセージ。 */
  const onlyMessage =
    graph.sequence && only?.kind === 'edge' ? graph.edges.find((e) => e.id === only.id) : undefined;
  /** シーケンス図で、選んでいるメッセージ。ほかのものも選んでいれば空 */
  const messages =
    graph.sequence && selection.every((t) => t.kind === 'edge') ? selection.map((t) => t.id) : [];
  /** シーケンス図で、選んでいる参加者。ほかのものも選んでいれば空 */
  const people =
    graph.sequence && selection.every((t) => t.kind === 'node') ? selection.map((t) => t.id) : [];
  const divider = onlyMessage && dividerAt(graph.sequence?.statements ?? [], onlyMessage.id);
  /** 選んでいる、シーケンス図の枠か区切り。 */
  const onlyFrame =
    only?.kind === 'frame' ? graph.sequence?.statements.find((s) => s.key === only.id) : undefined;
  /** クラス図で、1 つだけ選んでいるクラス。 */
  const onlyClass =
    graph.classes && graph.nodes.some((n) => n.id === only?.id && n.shape === 'class')
      ? only?.id
      : undefined;
  /** クラス図で、1 つだけ選んでいる属性か操作。 */
  const onlyMember = only?.kind === 'member' ? members.find((m) => m.id === only.id) : undefined;
  const marks = graph.classes && onlyMember && memberMarks(onlyMember.written);
  const attributeOwner = onlyClass ?? (graph.er && only?.kind === 'node' ? only.id : undefined);
  const addMember = (nodeId: string, kind: 'attribute' | 'method') => {
    const id = onAddMember(nodeId, kind);
    if (id === null) return;
    setChosen([{ kind: 'member', id }]);
    setTarget({ kind: 'member', id });
  };
  const moveMember = (by: -1 | 1) => {
    const moved = onlyMember && onMoveMember(onlyMember.id, by);
    if (moved) setChosen([{ kind: 'member', id: moved }]);
  };
  /** 選んでいる、サブグラフか入れ子の状態。 */
  const onlyGroup = only?.kind === 'frame' ? graph.frames.find((f) => f.id === only.id) : undefined;
  /** 選んだものに付けるメモの相手。付けられなければ `null` */
  const noteTargets = ((): readonly string[] | null => {
    if (onlyMessage) return [...new Set([onlyMessage.from, onlyMessage.to])];
    const canHave =
      onlyState !== null ||
      onlyPerson >= 0 ||
      (graph.state && onlyGroup?.kind === 'state') ||
      (graph.classes && graph.nodes.some((n) => n.id === only?.id && n.shape === 'class'));
    return only && canHave ? [only.id] : null;
  })();
  /** 枠で囲めるノード。ほかのものも選んでいれば空 */
  const groupable =
    !graph.sequence &&
    !graph.er &&
    !graph.requirement &&
    !graph.mindmap &&
    !graph.timeline &&
    !graph.journey &&
    !graph.block &&
    !graph.gantt &&
    // ユースケース図の境界は 1 段だけ
    !(graph.usecase && selection.some((t) => graph.frames.some((f) => f.nodeIds.includes(t.id)))) &&
    selection.every((t) => t.kind === 'node') &&
    // () で書いたインターフェースは、namespace に入れられない
    !(
      graph.classes &&
      selection.some((t) => graph.nodes.some((n) => n.id === t.id && n.shape !== 'class'))
    )
      ? selection.map((t) => t.id)
      : [];
  /** 足した枠を選び、題を書けるようにする */
  const nameFrame = (id: string | null) => {
    if (id === null) return;
    setChosen([{ kind: 'frame', id }]);
    setTarget({ kind: 'frame', id });
  };
  const moveMessage = (by: -1 | 1) => {
    const moved = only && onMoveMessage(only.id, by);
    if (moved) setChosen([{ kind: 'edge', id: moved }]);
  };
  // @trace SPEC-SEQ-023
  /** 離した所の左にいる参加者の数が、新しい順番になる。囲みの幅の中で離すと、その囲みに入る。 */
  const participantDrop = (id: string, to: Point) => {
    const held = autoLayout.nodes.get(id);
    if (!held) return null;
    const others = [...autoLayout.nodes].filter(([other]) => other !== id);
    const center = to.x + held.width / 2;
    const around = autoLayout.sequence?.boxes.find(
      ({ box }) => center >= box.x && center <= box.x + box.width,
    );
    return {
      to: others.filter(([, other]) => centerOf(other).x < center).length,
      boxKey: around?.caption.id ?? null,
    };
  };
  const dropParticipant = (id: string, to: Point) => {
    const drop = participantDrop(id, to);
    if (drop) onMoveParticipant(id, drop.to, drop.boxKey);
  };
  const stepTo = (id: string, by: -1 | 1) => {
    const { to, boxKey } = stepParticipant(graph, id, by);
    onMoveParticipant(id, to, boxKey);
  };

  const select = (
    event: Pick<MouseEvent, 'ctrlKey' | 'metaKey' | 'shiftKey'>,
    next: LabelTarget,
  ) => {
    if (!(event.ctrlKey || event.metaKey || event.shiftKey)) return setChosen([next]);
    // 枠は、ほかのものと一緒には選べない
    if (next.kind === 'frame') return setChosen([next]);
    const rest = selection.filter((t) => t.kind !== 'frame');
    const others = rest.filter((t) => t.kind !== next.kind || t.id !== next.id);
    setChosen(others.length < rest.length ? others : [...rest, next]);
  };
  // @trace SPEC-VIEW-036
  /** Shift を押しながらのクリックと同じく、選んだものに足す */
  const range = useRange(MIN_DRAG, (from, to) => {
    const area = boxBetween(screenToFlowPosition(from), screenToFlowPosition(to));
    const ids = new Set(graph.nodes.map((n) => n.id));
    const rest = selection.filter((t) => t.kind !== 'frame');
    const added = flow.nodes.flatMap(({ id, position, width = 0, height = 0 }): LabelTarget[] => {
      const isNew = ids.has(id) && !rest.some((t) => t.kind === 'node' && t.id === id);
      return isNew && touches(area, { ...position, width, height }) ? [{ kind: 'node', id }] : [];
    });
    if (added.length === 0) return;
    setChosen([...rest, ...added]);
    if (!rangeUse.isUsed) rangeUse.onUsed();
  });
  const isDragging = dragging !== null || range.shown !== null;
  const rangeOrigin = range.shown && pane.current?.getBoundingClientRect();
  // @trace SPEC-VIEW-033 SPEC-VIEW-046
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || isTyping(event) || isCovered()) return;
      // 選択欄を閉じるためや、線を引くのをやめるための Escape では、選択を残す
      if (event.target instanceof HTMLSelectElement) return;
      if (document.querySelector('.react-flow :active')) return;
      setChosen((now) => (now.length > 0 ? [] : now));
      onPresent(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPresent]);
  const [clipboard, setClipboard] = useState<{ copy: NodeCopy; count: number } | null>(null);
  const canPaste = isFlowchart(graph) && !graph.swimlane && !isPresenting;
  const canCopy = canPaste && selection.some((t) => t.kind === 'node');
  function paste(copy: NodeCopy, count: number) {
    const ids = onPasteNodes(copy, count);
    if (!ids) return;
    setChosen(ids.map((id) => ({ kind: 'node', id })));
    if (clipboard?.copy === copy) setClipboard({ copy, count: count + 1 });
  }
  // @trace SPEC-EDIT-030
  function copySelection(duplicate: boolean) {
    const points = new Map<string, Point>();
    for (const target of selection) {
      if (target.kind !== 'node') continue;
      const point = positions.get(target.id) ?? autoLayout.nodes.get(target.id);
      if (!point) {
        points.clear();
        break;
      }
      points.set(target.id, point);
    }
    const copy = onCopyNodes(points);
    if (!copy) return;
    if (duplicate) paste(copy, 1);
    else setClipboard({ copy, count: 1 });
  }
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        !canPaste ||
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.shiftKey ||
        !(event.ctrlKey || event.metaKey) ||
        isTyping(event) ||
        isCovered()
      )
        return;
      const key = event.key.toLowerCase();
      if (key === 'v' && clipboard) paste(clipboard.copy, clipboard.count);
      else if (canCopy && (key === 'c' || key === 'd')) copySelection(key === 'd');
      else return;
      event.preventDefault();
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  });
  const removeSelection = useCallback(() => {
    if (selection.length > 0 && onRemove(selection)) setChosen([]);
  }, [selection, onRemove]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Delete' && event.key !== 'Backspace') return;
      if (!isTyping(event) && !isCovered()) removeSelection();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [removeSelection]);

  /** クリックのときのわずかなずれは、動かしたことにしない。 */
  const isMoved = (id: string, to: Point) => {
    const from =
      positions.get(id) ??
      autoLayout.nodes.get(id) ??
      (graph.state && frameCaption(graph, autoLayout, id)?.box);
    return !!from && Math.hypot(to.x - from.x, to.y - from.y) * getZoom() >= MIN_DRAG;
  };

  // @trace SPEC-MOVE-007
  /**
   * ノードを押してから離すまで。押している間に図が並び直すか、全体を収め直すと、
   * React Flow はポインターが動かなくてもドラッグとして知らせるので、画面での動きを自分で見る。
   */
  const press = useRef({ at: { x: 0, y: 0 }, isPulled: false, isSlid: false });
  /** 押してから一度でも、ポインターをクリックとみなせないほど動かしたか */
  const isPulled = (event: MouseEvent | TouchEvent) => {
    const { at } = press.current;
    const now = pointerOf(event);
    if (Math.hypot(now.x - at.x, now.y - at.y) >= MIN_DRAG) press.current.isPulled = true;
    return press.current.isPulled;
  };
  /**
   * React Flow は、ドラッグとして知らせたときと、ノードの外で離したときに、続くクリックを止める。
   * 止めないときにもこちらで選ぶと、Shift を押しながらのクリックが 2 回分になる。
   */
  const isClickBlocked = ({ target }: MouseEvent | TouchEvent, id: string) => {
    const under = target instanceof Element ? target.closest('.react-flow__node') : null;
    return press.current.isSlid || under?.getAttribute('data-id') !== id;
  };

  /** マインドマップで、1 つだけ選んでいる枝と、それが根か */
  const onlyBranch =
    graph.mindmap && only?.kind === 'node' ? graph.mindmap.places[only.id] : undefined;
  const addBranch = (target: string | null, place: 'child' | 'sibling') => {
    const id = onAddBranch(target, place);
    if (id === null) return;
    setChosen([{ kind: 'node', id }]);
    setTarget({ kind: 'node', id });
  };
  /** 同じ名前の枝の ID は順番で変わるので、選んだままになるように替える */
  const moveBranch = (nodeId: string, parent: string) => {
    const ids = onMoveBranch(nodeId, parent);
    if (ids) setChosen((now) => now.map((t) => ({ ...t, id: ids.get(t.id) ?? t.id })));
  };
  /** マインドマップで、ちょうど 2 つ選んでいる枝 */
  const [oneBranch, otherBranch] = graph.mindmap && selection.length === 2 ? selection : [];
  const canSwap = oneBranch?.kind === 'node' && otherBranch?.kind === 'node';
  const swapBranches = () => {
    const ids = canSwap && onSwapBranches(oneBranch.id, otherBranch.id);
    if (ids) setChosen(ids.map((id) => ({ kind: 'node', id })));
  };
  // @trace SPEC-MIND-009 SPEC-MIND-010
  const sprouts = useSprouting();
  const cancelConnection = useOptionsStore((s) => s.cancelConnection);
  /** 枝か参加者から引いている線を、Escape でやめた。ボタンを離すまで、React Flow は終わりを知らせてくる */
  const isPullCancelled = useRef(false);
  /** シーケンス図で、参加者の縦の線から引き始めた高さ */
  const [pullHeight, setPullHeight] = useState<number | null>(null);
  const isMindmap = !!graph.mindmap;
  const canCancelPull = isMindmap || !!graph.sequence;
  useEffect(() => {
    if (!canCancelPull) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      isPullCancelled.current = true;
      cancelConnection();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canCancelPull, cancelConnection]);
  // @trace SPEC-GROUP-009 SPEC-GROUP-011 SPEC-GROUP-012 SPEC-SEQ-023
  /** 状態・枠・ノード・参加者のドラッグを、Escape でやめた。ボタンを離すまで、React Flow は動きを知らせてくる */
  const isDragCancelled = useRef(false);
  const canCancelDrag =
    !!graph.state || !!graph.sequence || (isFlowchart(graph) && !graph.swimlane);
  useEffect(() => {
    if (!canCancelDrag) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      isDragCancelled.current = true;
      setDragging(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canCancelDrag]);
  // @trace SPEC-GROUP-012
  /** ノードをドラッグで枠へ出し入れできる図か。スイムレーン図は、レーンへ移す */
  const hasOpenFrames = isFlowchart(graph) && !graph.swimlane && graph.frames.length > 0;
  /** 決めた位置に合わせて囲み直した枠。つかんでいる間も、形は変えない */
  const frameBoxes = useMemo(
    () => (hasOpenFrames ? placeNodes(graph, autoLayout, positions).frames : autoLayout.frames),
    [hasOpenFrames, graph, autoLayout, positions],
  );
  /** 状態・ノード・枠の題をその位置で離すと入る、いちばん内側の枠の ID。枠の外なら `null` */
  const frameAt = (id: string, to: Point): string | null => {
    const held = frameCaption(graph, autoLayout, id);
    const box = held?.box ?? autoLayout.nodes.get(id);
    if (!box) return null;
    const center = centerOf({ ...box, ...to });
    const under = graph.frames.filter((f) => {
      // つかんだ枠と、その中の枠には入らない
      if (held && (f.id === held.frameId || isWithin(graph, f.id, held.frameId))) return false;
      const around = frameBoxes.get(f.id);
      return !!around && holds(around, center);
    });
    // 位置を決めたノードがあると、となりの枠と重なることがある。今の枠から出るまでは、ほかへ移さない
    const own = hasOpenFrames ? frameOf(graph, id) : null;
    const isInOwn = under.some((f) => f.id === own);
    // 枠は、外側から順に並んでいる
    const frame = under.findLast(
      (f) => !isInOwn || f.id === own || (own !== null && isWithin(graph, f.id, own)),
    );
    return frame?.id ?? null;
  };
  /** 今離すと状態かノードが入る枠。今と同じ枠なら出さない */
  const landing =
    (graph.state || hasOpenFrames) && dragging ? frameAt(dragging.id, dragging.to) : null;
  /** 状態か、題をつかんだ枠が、今入っている枠 */
  const currentFrame = (id: string) => {
    const held = frameCaption(graph, autoLayout, id);
    if (!held) return frameOf(graph, id);
    return graph.frames.find((f) => f.id === held.frameId)?.parent ?? null;
  };
  const dropFrame = dragging && landing !== currentFrame(dragging.id) ? landing : null;
  /** 今離すと参加者が入る囲み。今と同じ囲みなら出さない */
  const landingBox =
    (graph.sequence && dragging && participantDrop(dragging.id, dragging.to)?.boxKey) ?? null;
  const dropBox =
    graph.sequence && dragging && landingBox !== boxHolding(graph.sequence.boxes, dragging.id)
      ? landingBox
      : null;
  const markLanding = (n: (typeof shown.nodes)[number]) => {
    if (dropBox !== null && n.type === 'lifelines')
      return { ...n, data: { ...n.data, landing: dropBox } };
    return n.id === dropFrame ? { ...n, className: `${n.className ?? ''} landing`.trim() } : n;
  };
  // @trace SPEC-SWIMLANE-005
  /** 離した所のレーンの ID。題のないレーンなら `null`、どのレーンでもなければ `undefined` */
  const laneAt = (id: string, to: Point) => {
    const box = autoLayout.nodes.get(id);
    if (!box) return undefined;
    const center = centerOf({ ...box, ...to });
    const isOn = (lane: FrameBox | undefined) => !!lane && holds(lane, center);
    if (isOn(autoLayout.looseLane)) return null;
    return graph.frames.find((f) => f.parent === null && isOn(autoLayout.frames.get(f.id)))?.id;
  };
  const moveLane = (frameId: string, by: -1 | 1) => {
    const moved = onMoveLane(frameId, by);
    if (moved) setChosen([{ kind: 'frame', id: moved }]);
  };
  /** 離した所にある、ほかの枝。なければ `undefined` */
  const branchAt = (id: string, to: Point) => {
    const box = autoLayout.nodes.get(id);
    if (!box) return undefined;
    const center = { x: to.x + box.width / 2, y: to.y + box.height / 2 };
    return graph.nodes.find((n) => {
      const other = n.id === id ? undefined : autoLayout.nodes.get(n.id);
      return (
        !!other &&
        center.x >= other.x &&
        center.x <= other.x + other.width &&
        center.y >= other.y &&
        center.y <= other.y + other.height
      );
    });
  };

  /** フローチャートで、1 つだけ選んでいるノード。 */
  const onlyNode =
    isFlowchart(graph) && only?.kind === 'node' ? graph.nodes.find((n) => n.id === only.id) : null;
  /** フローチャートで、1 本だけ選んでいる矢印。 */
  const onlyArrow =
    isFlowchart(graph) && only?.kind === 'edge' ? flow.edges.find((e) => e.id === only.id) : null;
  const nodeBoxAt = (at: Point) =>
    flow.nodes.flatMap((n) => {
      if (n.type !== 'shape') return [];
      const { id, position, width = 0, height = 0 } = n;
      const { x, y } = position;
      const isInside = at.x >= x && at.x <= x + width && at.y >= y && at.y <= y + height;
      return isInside ? [{ id, x, y, width, height }] : [];
    })[0];
  // @trace SPEC-SEQ-024
  /** 自分のライフラインの上で離したら、自分へのメッセージと活性を足す。 */
  const pullOnSelf = (event: MouseEvent | TouchEvent, node: Pick<Node, 'id' | 'type' | 'data'>) => {
    const slots = autoLayout.sequence?.slots;
    const end = 'changedTouches' in event ? event.changedTouches[0] : event;
    if (isPullCancelled.current || !slots || !end || pullHeight === null) return;
    const { y } = screenToFlowPosition({ x: end.clientX, y: end.clientY });
    const pulled = selfPull(pullHeight, y);
    if (!pulled) return;
    const id = pulledId(node);
    const until = messagePlaceAt(slots, pulled.bottom) ?? null;
    onConnect(id, id, messagePlaceAt(slots, pulled.top), until);
  };
  const connectedId = (id: string) => {
    const drawn = flow.nodes.find((n) => n.id === id);
    return drawn ? pulledId(drawn) : id;
  };
  const reconnect = (side: EdgeSide, nodeId: string) => {
    const id = onlyArrow && onReconnect(onlyArrow.id, side, nodeId);
    if (id) setChosen([{ kind: 'edge', id }]);
  };

  const { gantt, journey } = graph;
  const chart = autoLayout.gantt;
  const taskOf = (id: string) => gantt?.tasks.find((t) => t.id === id);
  /** 棒を横に引いた後の、始まりと終わり。動かせないタスクなら、もとのまま */
  const shiftedTo = (id: string, x: number): HeldTask | null => {
    const task = taskOf(id);
    const box = autoLayout.nodes.get(id);
    if (!gantt || !chart || !box || !task || task.start === null || task.drawnEnd === null)
      return null;
    const start = moveTime(gantt, chart, task.start, timeOf(chart, x - box.x));
    return { id, start, end: task.drawnEnd + start - task.start };
  };
  const resizeTask = (id: string, width: number, isDone: boolean) => {
    const task = taskOf(id);
    if (!gantt || !chart || !task || task.start === null || task.drawnEnd === null) return;
    const end = moveTime(gantt, chart, task.drawnEnd, timeOf(chart, width));
    if (!isDone) {
      if (task.endBy !== 'until') setHeldTask({ id, start: task.start, end });
      return;
    }
    setHeldTask(null);
    if (end !== task.drawnEnd) onResizeTask(id, end);
  };
  const step = only?.kind === 'node' ? journey?.tasks.find((t) => t.id === only.id) : undefined;
  const ganttTask = only?.kind === 'node' ? taskOf(only.id) : undefined;
  const onlyTask = step ?? ganttTask;
  const addTask = (after: string | null) => {
    const id = onAddTask(after);
    if (id === null) return;
    setChosen([{ kind: 'node', id }]);
    setTarget({ kind: 'node', id });
  };
  const runTimeline = (op: TimelineOperation) => {
    const id = onTimeline(op);
    if (id === null) return;
    setChosen([{ kind: 'node', id }]);
    if (op.kind === 'addTimelineItem') setTarget({ kind: 'node', id });
  };
  const addNote = (targets: readonly string[], after?: string) => {
    const id = onAddNote(targets, after);
    if (id !== null) setTarget({ kind: 'note', id });
  };
  const moveTask = (by: -1 | 1) => {
    const id = onlyTask && onMoveTask(onlyTask.id, by);
    if (id) setChosen([{ kind: 'node', id }]);
  };

  // @trace SPEC-BLOCK-004 SPEC-BLOCK-005
  const selectedBlock = only?.kind === 'node' || onlyGroup ? only?.id : undefined;
  const containing = graph.block?.grids.find((g) => g.cells.some((c) => c.id === selectedBlock));
  const cell = containing?.cells.find((c) => c.id === selectedBlock);
  const grid = containing ?? graph.block?.grids[0];
  const columns =
    grid && grid.columns > 0
      ? grid.columns
      : Math.max(1, grid?.cells.reduce((n, c) => n + c.span, 0) ?? 1);

  const addable =
    graph.mindmap || gantt || journey || graph.timeline || graph.c4
      ? []
      : graph.sequence
        ? PEOPLE
        : graph.state
          ? STATES
          : graph.classes
            ? CLASSES
            : graph.er
              ? ENTITIES
              : graph.usecase
                ? USECASES
                : graph.requirement
                  ? REQUIREMENTS
                  : SHAPES;
  const targetOf = (node: (typeof shown.nodes)[number]): LabelTarget =>
    node.type === 'caption'
      ? { kind: 'frame', id: node.data.caption.id }
      : { kind: node.type === 'note' ? 'note' : 'node', id: node.id };
  /** 書いた場所を 1 つに決められない枠の題。つかむと理由を出すだけで、選べない */
  const isLockedCaption = (node: (typeof shown.nodes)[number]) =>
    !!graph.state &&
    node.type === 'caption' &&
    !graph.frames.find((f) => f.id === node.data.caption.id)?.place;
  /** 図の何もない所を押した */
  const leaveAll = () => {
    setChosen([]);
    onLeaveCode();
  };
  const clickNode = (
    event: Pick<MouseEvent, 'ctrlKey' | 'metaKey' | 'shiftKey' | 'target'>,
    node: (typeof shown.nodes)[number],
  ) => {
    if (isOnLink(event)) return;
    if (node.type === 'lifeline') leaveAll();
    else if (!isLockedCaption(node)) select(event, targetOf(node));
  };
  const startEditing = (next: LabelTarget) => {
    if (canEditLabel(next)) setTarget(next);
  };

  // @trace SPEC-VIEW-031 SPEC-VIEW-032 SPEC-VIEW-033
  const boxOf = ({ kind, id }: Target): Box | undefined => {
    if (kind === 'edge') {
      const data = flow.edges.find((e) => e.id === id)?.data;
      if (!data) return undefined;
      const { width, height } = data.labelSize ?? { width: 16, height: 16 };
      return { x: data.anchor.x - width / 2, y: data.anchor.y - height / 2, width, height };
    }
    const drawn = flow.nodes.find((n) => n.id === drawnId({ kind, id }));
    if (!drawn) return undefined;
    const { position, width = 0, height = 0 } = drawn;
    // 枠は大きいので、題のある上の端の近くに出す
    return { ...position, width, height: kind === 'frame' ? Math.min(height, 32) : height };
  };
  const chosenBoxes = selection.flatMap((t) => boxOf(t) ?? []);
  /** 操作の欄を出す相手。プレゼンモードでは出さない */
  const barAnchor = chosenBoxes.length > 0 && !isPresenting ? unionOf(chosenBoxes) : undefined;
  const chosenIds = new Set(selection.map(drawnId));
  const barOthers = [
    ...flow.nodes.flatMap(({ id, type, position, width = 0, height = 0 }) =>
      BACKGROUNDS.has(type ?? '') || chosenIds.has(id) ? [] : [{ ...position, width, height }],
    ),
    ...flow.edges.flatMap(({ id, data }) =>
      data?.labelSize && !chosenIds.has(id) ? (boxOf({ kind: 'edge', id }) ?? []) : [],
    ),
    // 選んだ矢印の両端の、付け替える丸
    ...(onlyArrow?.data
      ? [onlyArrow.data.points[0], onlyArrow.data.points.at(-1)].flatMap((p) =>
          p ? [{ x: p.x - 20, y: p.y - 20, width: 40, height: 40, isOwn: true }] : [],
        )
      : []),
  ];
  const caption = flow.nodes.find((n) => n.type === 'caption' && n.data.caption.id === only?.id);
  const chosenName = say(
    selectionName(graph, selection, caption?.type === 'caption' ? caption.data.name : undefined),
  );
  /** 図の欄の上の端から、上の欄の下の端まで。欄の外側の余白も入る */
  const toolbarBottom = () => {
    const { offsetTop = 0, offsetHeight = 0 } = toolbar.current ?? {};
    return offsetTop + offsetHeight;
  };
  /** 文字を書き換えられる、1 つだけ選んだもの */
  const editable =
    only && !graph.nodes.some((n) => n.id === only.id && isMark(n.shape)) ? only : undefined;
  // @trace SPEC-VIEW-044
  /** プレゼンモードでも出すので、2 か所で使う */
  const findButton = (
    <button
      type="button"
      data-tip={say(text('Find text in the diagram (Ctrl+F)', '図の中の文字を探す（Ctrl+F）'))}
      aria-pressed={query !== null}
      onClick={() => setQuery(query === null ? '' : null)}
    >
      {say(text('Find', '検索'))}
    </button>
  );

  return (
    <LabelEditingContext
      value={{
        ...editing,
        chosen: selection,
        pointed,
        choose: select,
        edit: startEditing,
        resize: resizeTask,
        folds,
        fold: onFold,
        pullHeight,
        activationDepth: (id, y) => activationDepthAt(graph, autoLayout, id, y),
      }}
    >
      <ReactFlow
        ref={pane}
        {...(isPresenting ? { className: 'presenting' } : {})}
        {...range.handlers}
        nodes={dropFrame === null && dropBox === null ? shown.nodes : shown.nodes.map(markLanding)}
        edges={shown.edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        nodesDraggable={!graph.block && !journey && !graph.timeline && !graph.c4 && !graph.usecase}
        nodeExtent={graph.sequence ? ANYWHERE : NODE_EXTENT}
        // しきい値を使うと、超えるまでに動かした分だけ、つかんだ場所からずれる
        nodeDragThreshold={0}
        onNodeDrag={(event, { id, position }) => {
          press.current.isSlid = true;
          if (!isPulled(event)) return;
          if (graph.state) {
            const shape = graph.nodes.find((n) => n.id === id)?.shape;
            if (shape === 'start' || shape === 'end') return;
          }
          if (isDragCancelled.current) return;
          // クラス図などには位置を書けない。動かさずにおき、離したときに理由を出す
          if (graph.classes || graph.er || graph.requirement) return;
          if (gantt) {
            // after で決めた始まりは動かさずにおき、離したときに理由を出す
            const next = taskOf(id)?.startBy === 'after' ? null : shiftedTo(id, position.x);
            if (next && (heldTask || isMoved(id, position))) setHeldTask(next);
            return;
          }
          if (dragging || isMoved(id, position)) setDragging({ id, to: position });
        }}
        onNodeDragStart={(event) => {
          isDragCancelled.current = false;
          press.current = { at: pointerOf(event), isPulled: false, isSlid: false };
        }}
        onNodeDragStop={(event, node) => {
          const { id, position } = node;
          setDragging(null);
          setHeldTask(null);
          if (isDragCancelled.current) return;
          if (!isPulled(event)) {
            if (isClickBlocked(event, id)) clickNode(event, node);
            return;
          }
          if (!isMoved(id, position)) return;
          if (graph.state) {
            const frame = frameAt(id, position);
            const held = frameCaption(graph, autoLayout, id)?.frameId;
            if (frame === currentFrame(id)) onMove(held ?? id, position);
            else if (held !== undefined) onNestFrame(held, frame);
            else onPlaceInFrame(id, frame);
            return;
          }
          if (gantt) {
            const next = shiftedTo(id, position.x);
            if (next && next.start !== taskOf(id)?.start) onShiftTask(id, next.start);
            return;
          }
          if (hasOpenFrames) {
            const frame = frameAt(id, position);
            if (frame !== frameOf(graph, id)) {
              // 所属が変わると、自動配置のノードはみな並び直す。位置を決めたノードだけ、離した所に置く
              const at = positions.has(id) ? position : undefined;
              if (onPlaceInFrame(id, frame, at) && at) keepsView.current = true;
              return;
            }
          }
          const lane = graph.swimlane && laneAt(id, position);
          if (lane !== undefined && lane !== laneOf(graph, id)) return onPlaceInLane([id], lane);
          const onto = graph.mindmap && branchAt(id, position);
          if (graph.sequence) dropParticipant(id, position);
          else if (onto) moveBranch(id, onto.id);
          else onMove(id, position);
        }}
        connectionRadius={0}
        connectionLineType={ConnectionLineType.Straight}
        {...(isMindmap ? { connectionLineComponent: BranchLine } : {})}
        {...(graph.sequence ? { connectionLineComponent: MessageLine } : {})}
        // 縦の線を押しただけで、次に押した参加者へつながらないようにする
        connectOnClick={!graph.sequence}
        onConnectStart={(event, { nodeId }) => {
          isPullCancelled.current = false;
          const { clientX: x, clientY: y } = 'touches' in event ? (event.touches[0] ?? {}) : event;
          const isLifeline = flow.nodes.some((n) => n.id === nodeId && n.type === 'lifeline');
          const isAt = isLifeline && x !== undefined && y !== undefined;
          setPullHeight(isAt ? screenToFlowPosition({ x, y }).y : null);
        }}
        onConnect={({ source, target }) => {
          if (isPullCancelled.current) return;
          // 同じ縦の線の上で離したときは、離した高さも要るので `onConnectEnd` で足す
          if (source === target && pullHeight !== null) return;
          const slots = autoLayout.sequence?.slots;
          const place =
            slots && pullHeight !== null ? messagePlaceAt(slots, pullHeight) : undefined;
          if (isMindmap) moveBranch(target, source);
          else onConnect(connectedId(source), connectedId(target), place);
        }}
        onConnectEnd={(event, { from, fromNode, to, toNode, isValid }) => {
          if (isValid && fromNode && fromNode === toNode) pullOnSelf(event, fromNode);
          if (!isMindmap || isPullCancelled.current || toNode || !from || !fromNode || !to) return;
          if (sprouts(from, to)) addBranch(fromNode.id, 'child');
        }}
        deleteKeyCode={null}
        // 選択は、消す操作と合わせてこちらで持つ
        elementsSelectable={false}
        selectionKeyCode={null}
        onNodeClick={clickNode}
        onEdgeClick={(event, { id }) => select(event, { kind: 'edge', id })}
        onPaneClick={leaveAll}
        zoomOnDoubleClick={false}
        onDoubleClick={startDraft}
        onNodeDoubleClick={(event, node) => {
          if (isOnLink(event)) return;
          if (node.type !== 'lifeline' && !isLockedCaption(node)) startEditing(targetOf(node));
        }}
        onEdgeDoubleClick={(_event, { id }) => startEditing({ kind: 'edge', id })}
        minZoom={0.05}
        defaultViewport={EMPTY_VIEW}
        fitView={!wasEmpty}
        fitViewOptions={fitOptions(
          isPresenting ? Math.max(toolbarHeight, editingHeight) : toolbarHeight,
          graph,
          pane.current,
        )}
      >
        {range.shown && rangeOrigin && (
          <div
            className="range"
            style={{
              left: range.shown.x - rangeOrigin.x,
              top: range.shown.y - rangeOrigin.y,
              width: range.shown.width,
              height: range.shown.height,
            }}
          />
        )}
        {draft && (
          <ViewportPortal>
            <div
              // 続けて別の所に書くときは、欄を作り直す
              key={`${draft.center.x} ${draft.center.y}`}
              className="draft-note shape shape-rectangle"
              style={{
                transform: `translate(-50%, -50%) translate(${draft.center.x}px, ${draft.center.y}px)`,
              }}
            >
              <LabelField initialLabel="" onCommit={commitDraft} onCancel={() => setDraft(null)} />
            </div>
          </ViewportPortal>
        )}
        {onlyArrow?.data && !isPresenting && !dragging && !editing.target && (
          <EdgeEnds
            key={onlyArrow.id}
            points={onlyArrow.data.points}
            boxAt={nodeBoxAt}
            onDrop={reconnect}
            onEdit={() => startEditing({ kind: 'edge', id: onlyArrow.id })}
          />
        )}
        <Panel ref={toolbar} position="top-left" className="toolbar">
          {isPresenting && (
            <div className="tool-group">
              <button
                type="button"
                data-tip={say(
                  text('Go back to editing the diagram (Esc)', '図の編集に戻る（Esc）'),
                )}
                onClick={() => onPresent(false)}
              >
                {say(text('End', '終わる'))}
              </button>
              {findButton}
            </div>
          )}
          {/* biome-ignore lint/a11y/useSemanticElements: fieldset は、横に並べると見出しの位置がそろわない */}
          <div
            role="group"
            aria-label={say(text('Add', '足す'))}
            className="tool-group"
            hidden={isPresenting}
          >
            <span>{say(text('Add', '足す'))}</span>
            {graph.c4 &&
              C4_ELEMENTS.map(([macro, name, title]) => (
                <button
                  type="button"
                  key={macro}
                  aria-label={say(title)}
                  onClick={() => {
                    const id = onAddC4(macro, say(name), onlyGroup?.id);
                    if (id) setTarget({ kind: 'node', id });
                  }}
                >
                  + {say(name)}
                </button>
              ))}
            {addable.map(([shape, name, title]) => (
              <button
                key={shape}
                type="button"
                aria-label={say(title)}
                onClick={() => {
                  const added = onAdd(shape, onlyGroup?.id);
                  if (added !== null) setTarget({ kind: 'node', id: added });
                }}
              >
                {isBracketShape(shape) && isFlowchart(graph) ? (
                  <ShapePicture shape={shape} />
                ) : (
                  '+ '
                )}
                {say(name)}
              </button>
            ))}
            {graph.usecase && (
              <button
                data-tip={say(
                  text('Add a boundary around use cases', 'ユースケースを囲む境界を足す'),
                )}
                type="button"
                onClick={() => nameFrame(onGroup([]))}
              >
                {say(text('+ Boundary', '+ 境界'))}
              </button>
            )}
            {graph.swimlane && (
              <button
                data-tip={say(text('Add a lane', 'レーンを足す'))}
                type="button"
                onClick={() => nameFrame(onGroup([]))}
              >
                {say(text('+ Lane', '+ レーン'))}
              </button>
            )}
            {graph.mindmap && graph.nodes.length === 0 && (
              <button
                data-tip={say(text('Add the root in the middle', '真ん中の根を足す'))}
                type="button"
                onClick={() => addBranch(null, 'child')}
              >
                {say(text('+ Root', '+ 根'))}
              </button>
            )}
            {graph.timeline && (
              <button
                type="button"
                aria-label={say(text('Add period', '+ 時期'))}
                onClick={() =>
                  runTimeline({
                    kind: 'addTimelineItem',
                    item: 'period',
                    after: only?.kind === 'node' ? only.id : null,
                    label: say(text('New period', '新しい時期')),
                  })
                }
              >
                {say(text('+ Period', '+ 時期'))}
              </button>
            )}
            {journey && (
              <button
                data-tip={say(text('Add a task at the end', '作業を最後に足す'))}
                type="button"
                onClick={() => addTask(null)}
              >
                {say(text('Add task', '+ 作業'))}
              </button>
            )}
            {gantt && (
              <button
                data-tip={say(text('Add a task at the end', 'タスクを最後に足す'))}
                type="button"
                onClick={() => addTask(null)}
              >
                {say(text('+ Task', '+ タスク'))}
              </button>
            )}
            {graph.classes && (
              <button
                data-tip={say(text('Add a note to the whole diagram', '図全体へのメモを足す'))}
                type="button"
                onClick={() => addNote([])}
              >
                {say(text('+ Note', '+ メモ'))}
              </button>
            )}
            {graph.sequence && !graph.sequence.statements.some(isTitle) && (
              <button
                data-tip={say(text('Add a title above the diagram', '図の上に出る題を足す'))}
                type="button"
                onClick={() => nameFrame(onAddTitle())}
              >
                {say(text('Add a title', '題を足す'))}
              </button>
            )}
          </div>
          {/* biome-ignore lint/a11y/useSemanticElements: 同上 */}
          <div
            role="group"
            aria-label={say(text('Diagram', '図全体'))}
            className="tool-group"
            hidden={isPresenting}
          >
            <span>{say(text('Diagram', '図全体'))}</span>
            {graph.directionPlace && (
              <Choice
                name={text('Direction', '向き')}
                value={graph.directionPlace.word}
                options={DIRECTION_NAMES}
                other={undefined}
                onChange={onSetDirection}
              />
            )}
            {grid && (
              <>
                <button
                  type="button"
                  aria-label={say(text('Fewer columns', '列を減らす'))}
                  disabled={columns <= 1}
                  onClick={() =>
                    onBlock({ kind: 'setColumns', parent: grid.parent, columns: columns - 1 })
                  }
                >
                  −
                </button>
                <span>
                  {say(text('Columns', '列数'))}{' '}
                  {grid.columns > 0 ? columns : say(text('Auto', '自動'))}
                </span>
                <button
                  type="button"
                  aria-label={say(text('More columns', '列を増やす'))}
                  onClick={() =>
                    onBlock({ kind: 'setColumns', parent: grid.parent, columns: columns + 1 })
                  }
                >
                  +
                </button>
              </>
            )}
            {FORMATS.map(([format, name]) => (
              <button
                key={format}
                type="button"
                aria-label={say(text(`Export ${name}`, `${name} で書き出す`))}
                onClick={() => onExport(format)}
              >
                ↓ {name}
              </button>
            ))}
            <button
              type="button"
              data-tip={say(
                text(
                  'Copy the whole diagram as a PNG image',
                  '図全体を、PNG の画像としてコピーする',
                ),
              )}
              onClick={onCopyImage}
            >
              {say(text('Copy image', '画像をコピー'))}
            </button>
            <button
              data-tip={say(
                text(
                  'See how Mermaid itself draws the diagram',
                  'Mermaid 本体での見え方を確かめる',
                ),
              )}
              type="button"
              onClick={onPreview}
            >
              {say(text('Preview in Mermaid', 'Mermaid で確認'))}
            </button>
            {findButton}
            <button
              type="button"
              data-tip={say(
                text(
                  'Only highlight what you click, without editing',
                  '編集せずに、押したものの強調だけを見せる',
                ),
              )}
              onClick={() => onPresent(true)}
            >
              {say(text('Present', 'プレゼン'))}
            </button>
            {/* @trace SPEC-VIEW-040 */}
            {hasDecisions(graph) && (
              <button
                type="button"
                data-tip={say(
                  text(
                    'Draw the lines of decisions from corner to corner. The code does not change, and Mermaid itself draws them as before',
                    '分岐の線を、ひし形の角に揃えて描く。コードは変わらず、Mermaid 本体での見え方も変わらない',
                  ),
                )}
                aria-pressed={view.settings.toCorners}
                onClick={() =>
                  view.onChange({ ...view.settings, toCorners: !view.settings.toCorners })
                }
              >
                {say(text('Align decisions', '分岐を角に揃える'))}
              </button>
            )}
            {/* @trace SPEC-VIEW-042 */}
            {isAlignable(graph) && graph.edges.length > 0 && (
              <button
                type="button"
                data-tip={say(
                  text(
                    'Lines come into each step only at the top and leave only at the bottom (left and right in a sideways diagram). The code does not change, and Mermaid itself draws them as before',
                    '処理の箱には、上からだけ入り、下からだけ出る線にする（横向きの図では、左から右）。コードは変わらず、Mermaid 本体での見え方も変わらない',
                  ),
                )}
                aria-pressed={view.settings.toFlow}
                onClick={() => view.onChange({ ...view.settings, toFlow: !view.settings.toFlow })}
              >
                {say(text('Align to flow', '流れに揃える'))}
              </button>
            )}
            {/* @trace SPEC-VIEW-049 */}
            {canJump(graph) && (
              <button
                type="button"
                data-tip={say(
                  text(
                    'Where lines cross, one of them jumps over the other in an arc. The code does not change, and Mermaid itself draws them as before',
                    '線が交わる所で、片方の線を円弧にして飛び越えさせる。コードは変わらず、Mermaid 本体での見え方も変わらない',
                  ),
                )}
                aria-pressed={view.settings.hasJumps}
                onClick={() =>
                  view.onChange({ ...view.settings, hasJumps: !view.settings.hasJumps })
                }
              >
                {say(text('Line jumps', '線のジャンプ'))}
              </button>
            )}
            {/* @trace SPEC-MIND-016 */}
            {canPack && (
              <button
                data-tip={say(
                  text(
                    'Close the gaps left by collapsed branches and center the diagram',
                    '折りたたんで空いた所を詰め、図を中央に寄せる',
                  ),
                )}
                type="button"
                onClick={onPack}
              >
                {say(text('Re-center', '中央に寄せる'))}
              </button>
            )}
            {positions.size > 0 && (
              <button
                data-tip={say(
                  text(
                    'Remove positions set by hand and arrange all nodes',
                    '手で決めた位置を消し、すべて並べ直す',
                  ),
                )}
                type="button"
                onClick={onResetPositions}
              >
                {say(text('Reset layout', '自動配置に戻す'))}
              </button>
            )}
          </div>
          {query !== null && (
            <div ref={findBar} className="find-row">
              <FindBar
                query={query}
                count={found.length}
                index={foundIndex}
                onQuery={search}
                onStep={stepFound}
                onClose={() => setQuery(null)}
              />
            </div>
          )}
        </Panel>
        {selection.length > 0 && barAnchor && !isDragging && !heldTask && !editing.target && (
          <SelectionBar name={chosenName} anchor={barAnchor} others={barOthers} top={toolbarBottom}>
            {onlyNode && (
              <PickSet
                name={text('Shape', '形')}
                value={onlyNode.shape}
                options={SHAPES}
                picture={(shape) => <ShapePicture shape={shape} />}
                other={
                  SHAPES.some(([shape]) => shape === onlyNode.shape)
                    ? undefined
                    : text('Other', 'ほかの形')
                }
                onChange={(shape) => onSetNodeShape(onlyNode.id, shape)}
              />
            )}
            {onlyArrow && (
              <ArrowTools
                kind={graph.edges.find((e) => e.id === onlyArrow.id)?.kind ?? 'other'}
                onChange={(arrow) => onSetArrowKind(onlyArrow.id, arrow)}
              />
            )}
            {graph.c4 && onlyGroup && (
              <C4BoundaryTools graph={graph} frameId={onlyGroup.id} run={onC4Boundary} />
            )}
            {editable && (
              <button
                data-tip={say(
                  text(
                    'Edit what is written (double-click)',
                    '書いてある文字を変える（ダブルクリック）',
                  ),
                )}
                type="button"
                onClick={() => startEditing(editable)}
              >
                {say(
                  editable.kind === 'frame' ? text('Edit title', '題') : text('Edit text', '文字'),
                )}
              </button>
            )}
            {graph.c4 && only?.kind === 'node' && (
              <>
                <button
                  data-tip={say(text('Edit the technology', '使っている技術を書き換える'))}
                  type="button"
                  onClick={() => startEditing({ id: only.id, kind: 'techn' })}
                >
                  {say(text('Technology', '技術'))}
                </button>
                <button
                  data-tip={say(text('Edit the description', '説明の文を書き換える'))}
                  type="button"
                  onClick={() => startEditing({ id: only.id, kind: 'descr' })}
                >
                  {say(text('Description', '説明'))}
                </button>
              </>
            )}
            {graph.swimlane && (
              <SwimlaneTools
                graph={graph}
                selection={selection}
                onPlace={onPlaceInLane}
                onMove={moveLane}
              />
            )}
            {graph.requirement && (
              <RequirementTools
                graph={graph}
                only={only}
                run={onRequirement}
                onReverse={(edgeId) => {
                  const id = onReverse(edgeId);
                  if (id !== null) setChosen([{ kind: 'edge', id }]);
                }}
                onEdit={startEditing}
              />
            )}
            {graph.usecase && <UsecaseTools graph={graph} selection={selection} run={onUsecase} />}
            {graph.classes && groupable.length > 0 && (
              <FrameChoice
                name={text('Namespace', '名前空間')}
                none={text('None', 'なし')}
                graph={graph}
                frames={graph.frames}
                selection={selection}
                onPlace={onPlaceInNamespace}
              />
            )}
            {cell && containing && (
              <>
                <button
                  data-tip={say(
                    text('Move the block one place earlier', '箱の順番を 1 つ前にする'),
                  )}
                  type="button"
                  onClick={() => onBlock({ kind: 'moveBlock', nodeId: cell.id, by: -1 })}
                  disabled={containing.cells[0] === cell}
                >
                  {say(text('Earlier', '前へ'))}
                </button>
                <button
                  data-tip={say(
                    text('Move the block one place later', '箱の順番を 1 つ後ろにする'),
                  )}
                  type="button"
                  onClick={() => onBlock({ kind: 'moveBlock', nodeId: cell.id, by: 1 })}
                  disabled={containing.cells.at(-1) === cell}
                >
                  {say(text('Later', '後ろへ'))}
                </button>
                <button
                  type="button"
                  aria-label={say(text('Decrease width', '幅を狭くする'))}
                  disabled={cell.span <= 1}
                  onClick={() =>
                    onBlock({ kind: 'resizeBlock', nodeId: cell.id, width: cell.span - 1 })
                  }
                >
                  −
                </button>
                <span>
                  {say(text('Width', '幅'))} {cell.span}
                </span>
                <button
                  type="button"
                  aria-label={say(text('Increase width', '幅を広くする'))}
                  onClick={() =>
                    onBlock({ kind: 'resizeBlock', nodeId: cell.id, width: cell.span + 1 })
                  }
                >
                  +
                </button>
              </>
            )}
            {graph.timeline && (
              <TimelineTools
                timeline={graph.timeline}
                id={only?.kind === 'node' ? only.id : null}
                run={runTimeline}
              />
            )}
            {step && (
              <button
                data-tip={say(text('Add a task after this one', 'この作業の次に足す'))}
                type="button"
                onClick={() => addTask(step.id)}
              >
                {say(text('Add next task', '+ 次に作業'))}
              </button>
            )}
            {step && (
              <>
                <button
                  data-tip={say(text('Move the task one place earlier', '順番を 1 つ前にする'))}
                  type="button"
                  onClick={() => moveTask(-1)}
                >
                  {say(text('Move left', '左へ'))}
                </button>
                <button
                  data-tip={say(text('Move the task one place later', '順番を 1 つ後ろにする'))}
                  type="button"
                  onClick={() => moveTask(1)}
                >
                  {say(text('Move right', '右へ'))}
                </button>
                <div className="button-set">
                  {say(text('Score', '点数'))}
                  {[0, 1, 2, 3, 4, 5].map((score) => (
                    <button
                      type="button"
                      key={score}
                      aria-label={say(text(`Score ${score}`, `${score} 点`))}
                      aria-pressed={step.score === score}
                      onClick={() => onScore(step.id, score)}
                    >
                      {score}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  data-tip={say(
                    text('Separate names with commas', '名前をカンマで区切ってください'),
                  )}
                  onClick={() => startEditing({ kind: 'actors', id: step.id })}
                >
                  {say(text('Actors', '関わる人'))}
                </button>
              </>
            )}
            {ganttTask && (
              <button
                data-tip={say(text('Add a task below this one', 'このタスクの下に足す'))}
                type="button"
                onClick={() => addTask(ganttTask.id)}
              >
                {say(text('+ Task below', '+ 下にタスク'))}
              </button>
            )}
            {ganttTask && (
              <>
                <GanttTools task={ganttTask} onSetState={onSetTaskState} />
                <button
                  data-tip={say(text('Move the task one place earlier', '順番を 1 つ前にする'))}
                  type="button"
                  onClick={() => moveTask(-1)}
                >
                  {say(text('Move up', '上へ'))}
                </button>
                <button
                  data-tip={say(text('Move the task one place later', '順番を 1 つ後ろにする'))}
                  type="button"
                  onClick={() => moveTask(1)}
                >
                  {say(text('Move down', '下へ'))}
                </button>
              </>
            )}
            {canSwap && (
              <button
                data-tip={say(
                  text('Swap the places of the two branches', '2 つの枝の場所を入れ替える'),
                )}
                type="button"
                onClick={swapBranches}
              >
                {say(text('Swap', '入れ替える'))}
              </button>
            )}
            {onlyBranch && only && (
              <>
                <button
                  data-tip={say(
                    text('Add a branch under this one', 'この枝の下に、新しい枝を足す'),
                  )}
                  type="button"
                  onClick={() => addBranch(only.id, 'child')}
                >
                  {say(text('+ Child', '+ 子'))}
                </button>
                {onlyBranch.parent !== null && (
                  <button
                    data-tip={say(
                      text('Add a branch next to this one', 'この枝と同じ段に、新しい枝を足す'),
                    )}
                    type="button"
                    onClick={() => addBranch(only.id, 'sibling')}
                  >
                    {say(text('+ Sibling', '+ となり'))}
                  </button>
                )}
              </>
            )}
            {noteTargets && (
              <button
                data-tip={say(text('Add a note to the selection', '選んだものにメモを付ける'))}
                type="button"
                onClick={() => addNote(noteTargets, onlyMessage?.id)}
              >
                {say(
                  onlyMessage
                    ? text('+ Note below', '+ 下にメモ')
                    : text('+ Note here', '+ メモを付ける'),
                )}
              </button>
            )}
            {onlyState && (
              <>
                <button
                  data-tip={say(
                    text(
                      'Draw an arrow from the start to this state',
                      '開始の丸から、この状態へ矢印を引く',
                    ),
                  )}
                  type="button"
                  onClick={() => onConnect(START_ID, onlyState)}
                >
                  {say(text('Connect from start', '開始からつなぐ'))}
                </button>
                <button
                  data-tip={say(
                    text(
                      'Draw an arrow from this state to the end',
                      'この状態から、終了の丸へ矢印を引く',
                    ),
                  )}
                  type="button"
                  onClick={() => onConnect(onlyState, END_ID)}
                >
                  {say(text('Connect to end', '終了へつなぐ'))}
                </button>
                {onlyMarks && (
                  <>
                    <button
                      data-tip={say(
                        text(
                          'Draw an arrow from the start inside this frame to this state',
                          'この枠の中の開始の丸から、この状態へ矢印を引く',
                        ),
                      )}
                      type="button"
                      onClick={() => onConnect(onlyMarks.start, onlyState)}
                    >
                      {say(text('Connect from frame start', '枠の開始からつなぐ'))}
                    </button>
                    <button
                      data-tip={say(
                        text(
                          'Draw an arrow from this state to the end inside this frame',
                          'この状態から、この枠の中の終了の丸へ矢印を引く',
                        ),
                      )}
                      type="button"
                      onClick={() => onConnect(onlyState, onlyMarks.end)}
                    >
                      {say(text('Connect to frame end', '枠の終了へつなぐ'))}
                    </button>
                  </>
                )}
              </>
            )}
            {only && onlyPerson >= 0 && (
              <>
                <button
                  data-tip={say(
                    text('Move the participant to the left', '参加者を 1 つ左に動かす'),
                  )}
                  type="button"
                  onClick={() => stepTo(only.id, -1)}
                >
                  {say(text('Move left', '左へ'))}
                </button>
                <button
                  data-tip={say(
                    text('Move the participant to the right', '参加者を 1 つ右に動かす'),
                  )}
                  type="button"
                  onClick={() => stepTo(only.id, 1)}
                >
                  {say(text('Move right', '右へ'))}
                </button>
                <button
                  data-tip={say(
                    text(
                      'Add a message to the same participant',
                      'この参加者から、自分へのメッセージを足す',
                    ),
                  )}
                  type="button"
                  onClick={() => onConnect(only.id, only.id)}
                >
                  {say(text('Message to self', '自分に送る'))}
                </button>
              </>
            )}
            {attributeOwner && (
              <button
                type="button"
                aria-label={say(text('Add an attribute', '属性を足す'))}
                onClick={() => addMember(attributeOwner, 'attribute')}
              >
                {say(text('+ Attribute', '+ 属性'))}
              </button>
            )}
            {onlyClass && (
              <>
                <button
                  type="button"
                  aria-label={say(text('Add a method', '操作を足す'))}
                  onClick={() => addMember(onlyClass, 'method')}
                >
                  {say(text('+ Method', '+ 操作'))}
                </button>
                <button
                  type="button"
                  aria-label={say(text('Change the annotation', '種類を変える'))}
                  onClick={() => startEditing({ kind: 'annotation', id: onlyClass })}
                >
                  {say(text('Annotation', '種類'))}
                </button>
                <button
                  type="button"
                  aria-label={say(text('Change the type parameter', '型引数を変える'))}
                  onClick={() => startEditing({ kind: 'typeParameter', id: onlyClass })}
                >
                  {say(text('Type parameter', '型引数'))}
                </button>
              </>
            )}
            {onlyMember && marks && (
              <>
                {VISIBILITIES.map(([sign, name]) => (
                  <button
                    key={sign}
                    type="button"
                    aria-pressed={marks.visibility === sign}
                    aria-label={say(name)}
                    onClick={() =>
                      onSetMember(
                        onlyMember.id,
                        withVisibility(onlyMember.written, marks.visibility === sign ? '' : sign),
                      )
                    }
                  >
                    {say(name)} {sign}
                  </button>
                ))}
                {CLASSIFIERS.map(([sign, name]) => (
                  <button
                    key={sign}
                    type="button"
                    aria-pressed={marks.classifier === sign}
                    aria-label={say(name)}
                    onClick={() =>
                      onSetMember(
                        onlyMember.id,
                        withClassifier(onlyMember.written, marks.classifier === sign ? '' : sign),
                      )
                    }
                  >
                    {say(name)} {sign}
                  </button>
                ))}
              </>
            )}
            {onlyMember && (
              <>
                <button
                  data-tip={say(text('Move the row up', 'この行を 1 つ上に動かす'))}
                  type="button"
                  onClick={() => moveMember(-1)}
                >
                  {say(text('Move up', '上へ'))}
                </button>
                <button
                  data-tip={say(text('Move the row down', 'この行を 1 つ下に動かす'))}
                  type="button"
                  onClick={() => moveMember(1)}
                >
                  {say(text('Move down', '下へ'))}
                </button>
              </>
            )}
            {onlyRelation?.relation && (
              <>
                {RELATIONS.map(([type, name]) => (
                  <button
                    data-tip={say(text('Change the line to this kind', '線をこの種類に変える'))}
                    key={type}
                    type="button"
                    onClick={() =>
                      onSetRelation(onlyRelation.id, relationOf(type, onlyRelation.relation))
                    }
                  >
                    {say(name)}
                  </button>
                ))}
                <button
                  data-tip={say(
                    text('Swap the start and the end of the line', '線の始点と終点を逆にする'),
                  )}
                  type="button"
                  onClick={() =>
                    onlyRelation.relation &&
                    onSetRelation(onlyRelation.id, reversed(onlyRelation.relation))
                  }
                >
                  {say(text('Reverse', '向きを逆に'))}
                </button>
                <button
                  data-tip={say(
                    text('Edit the number at the start of the line', '線の始まりに書く数を変える'),
                  )}
                  type="button"
                  onClick={() => startEditing({ kind: 'startText', id: onlyRelation.id })}
                >
                  {say(text('Start multiplicity', '始点の多重度'))}
                </button>
                <button
                  data-tip={say(
                    text('Edit the number at the end of the line', '線の終わりに書く数を変える'),
                  )}
                  type="button"
                  onClick={() => startEditing({ kind: 'endText', id: onlyRelation.id })}
                >
                  {say(text('End multiplicity', '終点の多重度'))}
                </button>
              </>
            )}
            {onlyErLine?.relation && (
              <>
                {(['start', 'end'] as const).map((end) => (
                  <span key={end} className="button-group">
                    {say(end === 'start' ? text('Start', '始点') : text('End', '終点'))}
                    {CARDINALITIES.map(([cardinality, name]) => (
                      <button
                        key={cardinality}
                        type="button"
                        aria-label={`${say(end === 'start' ? text('Start', '始点') : text('End', '終点'))} ${say(name)}`}
                        aria-pressed={onlyErLine.relation?.[end] === cardinality}
                        onClick={() =>
                          onlyErLine.relation &&
                          onSetRelation(onlyErLine.id, {
                            ...onlyErLine.relation,
                            [end]: cardinality,
                          })
                        }
                      >
                        {say(name)}
                      </button>
                    ))}
                  </span>
                ))}
                <button
                  data-tip={say(
                    text('Switch between a solid and a dotted line', '実線と点線を切り替える'),
                  )}
                  type="button"
                  aria-pressed={onlyErLine.relation.dotted}
                  onClick={() =>
                    onlyErLine.relation &&
                    onSetRelation(onlyErLine.id, {
                      ...onlyErLine.relation,
                      dotted: !onlyErLine.relation.dotted,
                    })
                  }
                >
                  {say(text('Dotted', '点線'))}
                </button>
              </>
            )}
            {onlyMessage && (
              <>
                <MessageTools
                  message={onlyMessage}
                  onChange={(arrow) => onSetMessageArrow(onlyMessage.id, arrow)}
                />
                <button
                  data-tip={say(text('Move the message up', 'メッセージを 1 つ上に動かす'))}
                  type="button"
                  onClick={() => moveMessage(-1)}
                >
                  {say(text('Move up', '上へ'))}
                </button>
                <button
                  data-tip={say(text('Move the message down', 'メッセージを 1 つ下に動かす'))}
                  type="button"
                  onClick={() => moveMessage(1)}
                >
                  {say(text('Move down', '下へ'))}
                </button>
                {ACTIVATIONS.filter(([a]) => (onlyMessage.activation ?? a) === a).map(
                  ([activation, set, unset]) => (
                    <button
                      data-tip={say(
                        text(
                          'Change the bar that shows when a participant is active',
                          '動いている間を示す棒を変える',
                        ),
                      )}
                      key={activation}
                      type="button"
                      onClick={() =>
                        onSetActivation(onlyMessage.id, onlyMessage.activation ? null : activation)
                      }
                    >
                      {say(onlyMessage.activation ? unset : set)}
                    </button>
                  ),
                )}
              </>
            )}
            {groupable.length > 0 && (
              <button
                data-tip={say(
                  text(
                    'Put the selected nodes in a frame with a title. Hold Shift and drag to select several',
                    '選んだノードを、題の付いた枠で囲む。Shift を押しながらドラッグすると、まとめて選べる',
                  ),
                )}
                type="button"
                onClick={() => nameFrame(onGroup(groupable))}
              >
                {say(text('Wrap in a frame', '枠で囲む'))}
              </button>
            )}
            {people.length > 0 && (
              <button
                data-tip={say(
                  text(
                    'Put the selected participants in a box',
                    '選んだ参加者を、見出しの付いた囲みに入れる',
                  ),
                )}
                type="button"
                onClick={() => nameFrame(onBox(people))}
              >
                {say(text('Wrap in box', 'box で囲む'))}
              </button>
            )}
            {messages.length > 0 &&
              WRAPS.map((word) => (
                <button
                  data-tip={say(
                    text(
                      'Put the selected messages in this frame',
                      '選んだメッセージを、この枠で囲む',
                    ),
                  )}
                  key={word}
                  type="button"
                  onClick={() => onWrap(messages, word)}
                >
                  {say(text(`Wrap in ${word}`, `${word} で囲む`))}
                </button>
              ))}
            {onlyMessage && divider && (
              <button
                data-tip={say(
                  text('Divide the frame above this message', 'このメッセージの前で、枠を区切る'),
                )}
                type="button"
                onClick={() => onSplit(onlyMessage.id)}
              >
                {say(text(`Add ${divider} above`, `上に ${divider} を入れる`))}
              </button>
            )}
            {canCopy && (
              <button
                type="button"
                data-tip={say(
                  text('Copy selected nodes (Ctrl+C)', '選んだノードをコピー（Ctrl+C）'),
                )}
                onClick={() => copySelection(false)}
              >
                {say(text('Copy', 'コピー'))}
              </button>
            )}
            {canPaste && clipboard && (
              <button
                type="button"
                data-tip={say(
                  text('Paste copied nodes (Ctrl+V)', 'コピーしたノードを貼り付け（Ctrl+V）'),
                )}
                onClick={() => paste(clipboard.copy, clipboard.count)}
              >
                {say(text('Paste', '貼り付け'))}
              </button>
            )}
            {canCopy && (
              <button
                type="button"
                data-tip={say(
                  text('Duplicate selected nodes (Ctrl+D)', '選んだノードを複製（Ctrl+D）'),
                )}
                onClick={() => copySelection(true)}
              >
                {say(text('Duplicate', '複製'))}
              </button>
            )}
            {selection.length > 0 && !(onlyGroup && graph.block) && (
              <button
                type="button"
                onClick={removeSelection}
                data-tip={say(
                  text(
                    'Remove the selection from the diagram (Delete)',
                    '選んだものを図から消す（Delete）',
                  ),
                )}
              >
                {say(
                  (!onlyFrame && !onlyGroup) || (onlyFrame && isTitle(onlyFrame))
                    ? text('Delete', '削除')
                    : onlyFrame?.kind === 'section'
                      ? text('Remove divider only', '区切りだけ外す')
                      : text('Remove frame only', '枠だけ外す'),
                )}
              </button>
            )}
            {/* @trace SPEC-VIEW-043 */}
            {groupable.length === 1 && graph.nodes.length > 1 && !rangeUse.isUsed && (
              <span className="selection-hint">
                {say(
                  text(
                    'Hold Shift and drag to select several at once',
                    'Shift を押しながらドラッグすると、まとめて選べます',
                  ),
                )}
              </span>
            )}
            {onlyGroup && (addable.length > 0 || graph.c4) && (
              <span className="selection-hint">
                {say(
                  text('New elements go inside this frame', '足したものは、この枠の中に入ります'),
                )}
              </span>
            )}
          </SelectionBar>
        )}
        <div aria-live="polite" className="selection-status">
          {selection.length > 0 &&
            (isPresenting
              ? chosenName
              : say(
                  text(
                    `${chosenName}. Actions are shown next to it`,
                    `${chosenName}。近くに操作の欄が出ました`,
                  ),
                ))}
        </div>
        <Tips root={pane} />
        <ArrowHeads />
        <Background />
        <Controls
          showInteractive={false}
          fitViewOptions={fitOptions(toolbarHeight, graph, pane.current)}
        >
          <ControlButton
            title={say(MINIMAP)}
            aria-label={say(MINIMAP)}
            aria-pressed={hasMinimap}
            onClick={() => setHasMinimap(!hasMinimap)}
          >
            <svg aria-hidden="true" viewBox="0 0 32 32">
              <path d="M2 5h28v22H2zM5 8v16h22V8zM15 15h10v7H15z" fillRule="evenodd" />
            </svg>
          </ControlButton>
        </Controls>
        {hasMinimap && <Minimap content={minimap} />}
      </ReactFlow>
    </LabelEditingContext>
  );
}

// @trace SPEC-VIEW-016 SPEC-VIEW-017 SPEC-VIEW-008 SPEC-VIEW-009 SPEC-VIEW-015 SPEC-VIEW-053 SPEC-CLASS-001 SPEC-CLASS-002 SPEC-CLASS-003 SPEC-CLASS-004 SPEC-CLASS-009 SPEC-CLASS-010 SPEC-STATE-002 SPEC-STATE-003 SPEC-STATE-004 SPEC-STATE-009 SPEC-SEQ-002 SPEC-SEQ-003 SPEC-SEQ-004 SPEC-SEQ-010 SPEC-SEQ-011 SPEC-SEQ-012 SPEC-SEQ-013 SPEC-GROUP-001 SPEC-GROUP-002 SPEC-GROUP-003 SPEC-GROUP-004 SPEC-NOTE-001 SPEC-NOTE-002 SPEC-NOTE-003 SPEC-NOTE-004 SPEC-EDIT-001 SPEC-EDIT-004 SPEC-EDIT-005 SPEC-EDIT-007 SPEC-EDIT-008 SPEC-EDIT-009 SPEC-MOVE-001 SPEC-MOVE-003 SPEC-MOVE-004 SPEC-MOVE-005 SPEC-MIND-002 SPEC-MIND-004 SPEC-GANTT-003 SPEC-GANTT-004
export function Diagram(props: Props) {
  return (
    <ReactFlowProvider>
      <Canvas {...props} />
    </ReactFlowProvider>
  );
}
