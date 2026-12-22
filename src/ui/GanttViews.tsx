import { type Node, type NodeProps, useReactFlow } from '@xyflow/react';
import { type PointerEvent, useContext, useRef } from 'react';
import { spanText, timeOf } from '../application/gantt-layout.ts';
import {
  BAND_FILLS,
  type BarLook,
  barLook,
  diamondPoints,
  GRID,
  SHADE,
  TICK_FONT,
  TODAY,
} from '../application/gantt-shape.ts';
import type { GanttLayout, GraphLayout } from '../application/layout-engine.ts';
import { textLines } from '../application/text-lines.ts';
import type { FlowGraph } from '../domain/graph.ts';
import { text } from '../domain/text.ts';
import { LabelField } from './LabelField.tsx';
import { LabelEditingContext } from './label-editing.ts';
import { useSay } from './language.ts';
import { shownLabel } from './measure.ts';

/** 棒の後ろに描くもの。図の全体と同じ大きさにする */
export type ChartNode = Node<{ chart: GanttLayout }, 'chart'>;
export type TaskNode = Node<
  {
    label: string;
    shown: string;
    shape: 'task' | 'milestone' | 'vert';
    side: 'inside' | 'right' | 'below';
    look: BarLook;
    /** 始まりと終わり */
    span: string;
    isHeld: boolean;
  },
  'task'
>;

const CHART_ID = '\n';

/** 引いているタスクの、今の始まりと終わり。離すまで本文には書かない */
export type HeldTask = { readonly id: string; readonly start: number; readonly end: number };

/** ガントチャートのノード。ガントチャートでなければ空 */
export function ganttNodes(
  graph: FlowGraph,
  layout: GraphLayout,
  held: HeldTask | null,
): (ChartNode | TaskNode)[] {
  const { gantt: details } = graph;
  const { gantt: chart } = layout;
  if (!details || !chart) return [];
  const tasks = new Map(details.tasks.map((t) => [t.id, t]));
  const back: ChartNode = {
    id: CHART_ID,
    type: 'chart',
    position: { x: 0, y: 0 },
    ...chart.size,
    measured: chart.size,
    data: { chart },
    zIndex: -1,
    draggable: false,
    connectable: false,
    focusable: false,
    style: { pointerEvents: 'none' },
  };
  const bars = graph.nodes.flatMap((n): TaskNode[] => {
    const box = layout.nodes.get(n.id);
    const task = tasks.get(n.id);
    const { shape } = n;
    if (!box || !task || task.start === null || task.drawnEnd === null) return [];
    if (shape !== 'task' && shape !== 'milestone' && shape !== 'vert') return [];
    const isHeld = held?.id === n.id;
    const [start, end] = isHeld ? [held.start, held.end] : [task.start, task.drawnEnd];
    const pixels = chart.plot.width / timeOf(chart, chart.plot.width);
    const size = {
      width: Math.max(2, box.width + (end - start - (task.drawnEnd - task.start)) * pixels),
      height: box.height,
    };
    return [
      {
        id: n.id,
        type: 'task',
        position: { x: box.x + (start - task.start) * pixels, y: box.y },
        ...size,
        measured: size,
        data: {
          label: n.label,
          shown: shownLabel(graph, n),
          shape,
          side: chart.labels.get(n.id) ?? 'inside',
          look: barLook(task.tags),
          span: spanText(details, start, end),
          isHeld,
        },
        connectable: false,
      },
    ];
  });
  return [back, ...bars];
}

function Line({ label, x, y, size }: { label: string; x: number; y: number; size: number }) {
  return textLines(label, { x, y }, size).map((l) => (
    <text key={l.y} x={l.x} y={l.y} fontSize={size}>
      {l.text}
    </text>
  ));
}

// @trace SPEC-GANTT-001
/** 区分の帯・休みの日・日付の目盛り・題。 */
export function ChartView({ data: { chart } }: NodeProps<ChartNode>) {
  const { plot, bands, shaded, ticks, tickRows, today, titles } = chart;
  const [top, bottom] = [plot.y, plot.y + plot.height];
  return (
    <svg className="gantt-chart" aria-hidden="true">
      {bands.map(({ slot, ...box }) => (
        <rect key={slot} {...box} fill={BAND_FILLS[slot % 2]} />
      ))}
      {shaded.map((box) => (
        <rect key={box.x} {...box} fill={SHADE} />
      ))}
      {ticks.map(({ x, label }) => (
        <g key={x}>
          <line x1={x} x2={x} y1={top} y2={bottom} stroke={GRID} />
          {tickRows.map((y) => (
            <Line key={y} label={label} x={x} y={y} size={TICK_FONT} />
          ))}
        </g>
      ))}
      {today !== null && (
        <line x1={today} x2={today} y1={top} y2={bottom} stroke={TODAY} strokeWidth={2} />
      )}
      {titles.map(({ text, at }) => (
        <Line key={`${at.x} ${at.y}`} label={text} x={at.x} y={at.y} size={14} />
      ))}
    </svg>
  );
}

/** 棒の右の端。引くと長さが変わる */
function ResizeHandle({ id }: { readonly id: string }) {
  const say = useSay();
  const { resize } = useContext(LabelEditingContext);
  const { getZoom } = useReactFlow();
  const from = useRef<number | null>(null);
  const report = (event: PointerEvent, isDone: boolean) => {
    if (from.current === null) return;
    resize?.(id, (event.clientX - from.current) / getZoom(), isDone);
  };
  return (
    <div
      className="resize-handle nodrag nopan"
      title={say(text('Drag to change the length', '引いて長さを変える'))}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        from.current = event.clientX;
      }}
      onPointerMove={(event) => report(event, false)}
      onPointerUp={(event) => {
        report(event, true);
        from.current = null;
      }}
      onPointerCancel={() => {
        if (from.current !== null) resize?.(id, 0, true);
        from.current = null;
      }}
    />
  );
}

// @trace SPEC-GANTT-001 SPEC-GANTT-002 SPEC-GANTT-004
/** タスクの棒か、区切りの点か、縦の線。 */
export function TaskView({ id, data, selected, width = 0, height = 0 }: NodeProps<TaskNode>) {
  const { target, commit, cancel } = useContext(LabelEditingContext);
  const { label, shown, shape, side, look, span, isHeld } = data;
  const box = { x: 0, y: 0, width, height };
  const isEditing = target?.kind === 'node' && target.id === id;
  return (
    <div className={`task${selected ? ' selected' : ''}`} title={span}>
      <svg role="img" aria-label={`${label} ${span}`}>
        {shape === 'task' && <rect className="task-bar" {...box} rx={4} {...look} />}
        {shape === 'milestone' && (
          <polygon className="task-bar" points={diamondPoints(box)} {...look} />
        )}
        {shape === 'vert' && (
          <line
            className="task-bar"
            x1={width / 2}
            x2={width / 2}
            y1={0}
            y2={height}
            stroke={look.stroke}
            strokeWidth={3}
          />
        )}
      </svg>
      {isEditing ? (
        <LabelField
          initialLabel={label}
          onCommit={(next) => commit({ kind: 'node', id }, next)}
          onCancel={cancel}
        />
      ) : (
        <span className={`task-label ${side}`}>{shown}</span>
      )}
      {isHeld && <span className="task-span">{span}</span>}
      {shape === 'task' && <ResizeHandle id={id} />}
    </div>
  );
}
