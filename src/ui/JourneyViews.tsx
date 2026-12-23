import type { Node, NodeProps } from '@xyflow/react';
import { Children, type ReactNode, useContext } from 'react';
import {
  drawCard,
  drawJourney,
  type JourneyCard,
  type JourneyDrawing,
  type JourneyLayout,
} from '../application/journey-layout.ts';
import { textLines } from '../application/text-lines.ts';
import { LabelField } from './LabelField.tsx';
import { LabelEditingContext } from './label-editing.ts';

export type JourneyNode = Node<{ chart: JourneyLayout }, 'journey'>;
export type StepNode = Node<{ card: JourneyCard }, 'step'>;

export const drawing: JourneyDrawing<ReactNode> = {
  rect: (box, fill, stroke) => <rect {...box} rx={6} fill={fill} stroke={stroke} />,
  circle: (cx, cy, r, fill) => <circle {...{ cx, cy, r, fill }} />,
  path: (d, stroke, dash) => (
    <path
      {...{ d, stroke }}
      fill="none"
      strokeWidth={1.5}
      strokeDasharray={dash ? '4 4' : undefined}
    />
  ),
  text: (label, at, size, fill) => (
    <text fill={fill} fontSize={size}>
      {textLines(label, at, size).map(({ x, y, text }) => (
        <tspan key={y} x={x} y={y}>
          {text}
        </tspan>
      ))}
    </text>
  ),
};

export function journeyNodes(chart: JourneyLayout | undefined): (JourneyNode | StepNode)[] {
  if (!chart) return [];
  const back: JourneyNode = {
    id: '\n',
    type: 'journey',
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
  const cards = chart.cards.map((card): StepNode => {
    const { x, y, width, height } = card.box;
    return {
      id: card.id,
      type: 'step',
      position: { x, y },
      width,
      height,
      measured: { width, height },
      data: { card },
      draggable: false,
      connectable: false,
    };
  });
  return [back, ...cards];
}

// @trace SPEC-JOURNEY-001 SPEC-JOURNEY-002
export function JourneyView({ data: { chart } }: NodeProps<JourneyNode>) {
  return (
    <svg className="journey-chart" aria-hidden="true">
      {Children.toArray(drawJourney(chart, drawing))}
    </svg>
  );
}

// @trace SPEC-JOURNEY-003 SPEC-JOURNEY-005
export function StepView({ id, data: { card }, selected }: NodeProps<StepNode>) {
  const { target, commit, cancel } = useContext(LabelEditingContext);
  const { x, y, width, height } = card.box;
  const editing =
    target?.id === id && (target.kind === 'node' || target.kind === 'actors') ? target : null;
  return (
    <div className={selected ? 'journey-step selected' : 'journey-step'}>
      <svg
        className="journey-card"
        viewBox={`${x} ${y} ${width} ${height}`}
        role="img"
        aria-label={`${card.title} · ${card.score} · ${card.people.map((p) => p.name).join(', ')}`}
      >
        {Children.toArray(drawCard(card, drawing))}
      </svg>
      {editing && (
        <LabelField
          key={editing.kind}
          initialLabel={
            editing.kind === 'actors' ? card.people.map((p) => p.name).join(', ') : card.title
          }
          onCommit={(label) => commit(editing, label)}
          onCancel={cancel}
        />
      )}
    </div>
  );
}
