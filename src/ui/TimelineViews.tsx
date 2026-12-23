import type { Node, NodeProps } from '@xyflow/react';
import { Children, useContext } from 'react';
import {
  drawTimeline,
  drawTimelineCard,
  type TimelineCard,
  type TimelineLayout,
} from '../application/timeline-layout.ts';
import type { TimelineDetails } from '../domain/graph.ts';
import { text } from '../domain/text.ts';
import { type TimelineOperation, timelinePosition } from '../domain/timeline-edit.ts';
import { drawing } from './JourneyViews.tsx';
import { LabelField } from './LabelField.tsx';
import { LabelEditingContext } from './label-editing.ts';
import { useSay } from './language.ts';

export type TimelineNode = Node<{ chart: TimelineLayout }, 'timeline'>;
export type TimelineItemNode = Node<{ card: TimelineCard }, 'timelineItem'>;

export function timelineNodes(
  chart: TimelineLayout | undefined,
): (TimelineNode | TimelineItemNode)[] {
  if (!chart) return [];
  const back: TimelineNode = {
    id: '\n',
    type: 'timeline',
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
  return [
    back,
    ...chart.cards.map((card): TimelineItemNode => {
      const { x, y, width, height } = card.box;
      return {
        id: card.id,
        type: 'timelineItem',
        position: { x, y },
        width,
        height,
        measured: { width, height },
        data: { card },
        draggable: false,
        connectable: false,
      };
    }),
  ];
}

// @trace SPEC-TIMELINE-001 SPEC-TIMELINE-002
export function TimelineView({ data: { chart } }: NodeProps<TimelineNode>) {
  return (
    <svg className="timeline-chart" aria-hidden="true">
      {Children.toArray(drawTimeline(chart, drawing))}
    </svg>
  );
}

// @trace SPEC-TIMELINE-003 SPEC-TIMELINE-004
export function TimelineItemView({ id, data: { card }, selected }: NodeProps<TimelineItemNode>) {
  const { target, commit, cancel } = useContext(LabelEditingContext);
  const { x, y, width, height } = card.box;
  return (
    <div className={selected ? 'timeline-item selected' : 'timeline-item'}>
      <svg
        className="timeline-card"
        viewBox={`${x} ${y} ${width} ${height}`}
        role="img"
        aria-label={card.label}
      >
        {Children.toArray(drawTimelineCard(card, drawing))}
      </svg>
      {target?.kind === 'node' && target.id === id && (
        <LabelField
          initialLabel={card.label}
          onCommit={(label) => commit(target, label)}
          onCancel={cancel}
        />
      )}
    </div>
  );
}

// @trace SPEC-TIMELINE-003 SPEC-TIMELINE-004 SPEC-TIMELINE-005
export function TimelineTools({
  timeline,
  id,
  run,
}: {
  timeline: TimelineDetails;
  id: string | null;
  run: (op: TimelineOperation) => void;
}) {
  const say = useSay();
  const at = id ? timelinePosition(timeline, id) : null;
  const event = at && at.event >= 0;
  const vertical = event ? !timeline.vertical : timeline.vertical;
  const index = at ? (event ? at.event : at.index) : 0;
  const count = event ? at.period.events.length : timeline.periods.length;
  return (
    <>
      <button
        type="button"
        aria-label={say(text('Add period', '+ 時期'))}
        onClick={() =>
          run({
            kind: 'addTimelineItem',
            item: 'period',
            after: id,
            label: say(text('New period', '新しい時期')),
          })
        }
      >
        {say(text('+ Period', '+ 時期'))}
      </button>
      {id && at && (
        <>
          <button
            type="button"
            aria-label={say(text('Add event', '+ 出来事'))}
            onClick={() =>
              run({
                kind: 'addTimelineItem',
                item: 'event',
                after: id,
                label: say(text('New event', '新しい出来事')),
              })
            }
          >
            {say(text('+ Event', '+ 出来事'))}
          </button>
          <button
            type="button"
            disabled={index === 0}
            onClick={() => run({ kind: 'moveTimelineItem', nodeId: id, by: -1 })}
          >
            {say(vertical ? text('Move up', '上へ') : text('Move left', '左へ'))}
          </button>
          <button
            type="button"
            disabled={index + 1 >= count}
            onClick={() => run({ kind: 'moveTimelineItem', nodeId: id, by: 1 })}
          >
            {say(vertical ? text('Move down', '下へ') : text('Move right', '右へ'))}
          </button>
        </>
      )}
    </>
  );
}
