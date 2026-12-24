import type { FlowGraph, UsecaseArrow } from '../domain/graph.ts';
import { type Text, text } from '../domain/text.ts';
import type { UsecaseOperation } from '../domain/usecase-edit.ts';
import { FrameChoice } from './FrameChoice.tsx';
import type { LabelTarget } from './label-editing.ts';
import { useSay } from './language.ts';

const ARROWS: readonly (readonly [UsecaseArrow, Text])[] = [
  ['point', text('Association →', '関連 →')],
  ['reversedPoint', text('Association ←', '関連 ←')],
  ['line', text('Association —', '関連 —')],
  ['include', text('Include', '包含（include）')],
  ['extend', text('Extend', '拡張（extend）')],
  ['generalization', text('Generalization', '汎化')],
  ['circle', text('Circle at the end', '終点に丸')],
  ['reversedCircle', text('Circle at the start', '始点に丸')],
  ['cross', text('Cross at the end', '終点にばつ')],
  ['reversedCross', text('Cross at the start', '始点にばつ')],
];

// @trace SPEC-USECASE-004 SPEC-USECASE-005
/** 選んだ線の種類と、選んだ要素が入る境界を選ぶ欄。 */
export function UsecaseTools({
  graph,
  selection,
  run,
}: {
  readonly graph: FlowGraph;
  readonly selection: readonly LabelTarget[];
  readonly run: (op: UsecaseOperation) => void;
}) {
  const say = useSay();
  const [first] = selection;
  const edge =
    selection.length === 1 && first?.kind === 'edge'
      ? graph.edges.find((e) => e.id === first.id)
      : undefined;
  if (edge?.usecase)
    return (
      <label className="choice">
        {say(text('Line', '線の種類'))}
        <select
          value={edge.usecase.arrow}
          onChange={({ target }) => {
            const arrow = ARROWS.find(([a]) => a === target.value)?.[0];
            if (arrow) run({ kind: 'setUsecaseArrow', edgeId: edge.id, arrow });
          }}
        >
          {ARROWS.map(([arrow, name]) => (
            <option key={arrow} value={arrow}>
              {say(name)}
            </option>
          ))}
        </select>
      </label>
    );
  return (
    <FrameChoice
      name={text('Boundary', '境界')}
      none={text('Outside', '外')}
      graph={graph}
      frames={graph.frames}
      selection={selection}
      onPlace={(nodeIds, boundary) => run({ kind: 'placeInBoundary', nodeIds, boundary })}
    />
  );
}
