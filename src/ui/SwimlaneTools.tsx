import type { FlowGraph } from '../domain/graph.ts';
import { laneOf, lanesOf } from '../domain/swimlane-edit.ts';
import { text } from '../domain/text.ts';
import { FrameChoice } from './FrameChoice.tsx';
import type { LabelTarget } from './label-editing.ts';
import { useSay } from './language.ts';

// @trace SPEC-SWIMLANE-003 SPEC-SWIMLANE-004 SPEC-SWIMLANE-005
/** 選んだレーンを並べ替え、選んだノードの入るレーンを選ぶ。 */
export function SwimlaneTools({
  graph,
  selection,
  onPlace,
  onMove,
}: {
  readonly graph: FlowGraph;
  readonly selection: readonly LabelTarget[];
  readonly onPlace: (nodeIds: readonly string[], lane: string | null) => void;
  readonly onMove: (frameId: string, by: -1 | 1) => void;
}) {
  const say = useSay();
  const lanes = lanesOf(graph);
  const [first] = selection;
  if (!first) return null;
  const at = first.kind === 'frame' ? lanes.findIndex((f) => f.id === first.id) : -1;
  if (at >= 0)
    return (
      <>
        <button
          type="button"
          data-tip={say(text('Move the lane one place earlier', 'レーンの順番を 1 つ前にする'))}
          disabled={at === 0}
          onClick={() => onMove(first.id, -1)}
        >
          {say(text('Move lane earlier', 'レーンを前へ'))}
        </button>
        <button
          type="button"
          data-tip={say(text('Move the lane one place later', 'レーンの順番を 1 つ後ろにする'))}
          disabled={at === lanes.length - 1}
          onClick={() => onMove(first.id, 1)}
        >
          {say(text('Move lane later', 'レーンを後ろへ'))}
        </button>
      </>
    );
  return (
    <FrameChoice
      name={text('Lane', 'レーン')}
      none={text('None', 'なし')}
      graph={graph}
      frames={lanes}
      selection={selection}
      placeOf={(id) => laneOf(graph, id)}
      onPlace={onPlace}
    />
  );
}
