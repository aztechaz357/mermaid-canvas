import type { FlowGraph } from '../domain/graph.ts';
import { laneOf, lanesOf } from '../domain/swimlane-edit.ts';
import { text } from '../domain/text.ts';
import type { LabelTarget } from './label-editing.ts';
import { useSay } from './language.ts';

/** 選んだものが別々のレーンに入っているときの値。ID には使えない文字にする */
const MIXED = '*';

// @trace SPEC-SWIMLANE-003 SPEC-SWIMLANE-004 SPEC-SWIMLANE-005
/** レーンを足し、並べ替え、選んだノードの入るレーンを選ぶ。 */
export function SwimlaneTools({
  graph,
  selection,
  onAdd,
  onPlace,
  onMove,
}: {
  readonly graph: FlowGraph;
  readonly selection: readonly LabelTarget[];
  readonly onAdd: () => void;
  readonly onPlace: (nodeIds: readonly string[], lane: string | null) => void;
  readonly onMove: (frameId: string, by: -1 | 1) => void;
}) {
  const say = useSay();
  const lanes = lanesOf(graph);
  const [first] = selection;
  if (!first)
    return (
      <button type="button" onClick={onAdd}>
        {say(text('+ Lane', '+ レーン'))}
      </button>
    );
  const at = first.kind === 'frame' ? lanes.findIndex((f) => f.id === first.id) : -1;
  if (at >= 0)
    return (
      <>
        <button type="button" disabled={at === 0} onClick={() => onMove(first.id, -1)}>
          {say(text('Move lane earlier', 'レーンを前へ'))}
        </button>
        <button
          type="button"
          disabled={at === lanes.length - 1}
          onClick={() => onMove(first.id, 1)}
        >
          {say(text('Move lane later', 'レーンを後ろへ'))}
        </button>
      </>
    );
  if (lanes.length === 0 || selection.some((t) => t.kind !== 'node')) return null;
  const nodeIds = selection.map((t) => t.id);
  const places = new Set(nodeIds.map((id) => laneOf(graph, id) ?? ''));
  const [place = ''] = places;
  return (
    <label className="choice">
      {say(text('Lane', 'レーン'))}
      <select
        value={places.size > 1 ? MIXED : place}
        onChange={({ target }) => onPlace(nodeIds, target.value || null)}
      >
        {places.size > 1 && (
          <option value={MIXED} disabled>
            {say(text('(several)', '（別々）'))}
          </option>
        )}
        <option value="">{say(text('None', 'なし'))}</option>
        {lanes.map((f) => (
          <option key={f.id} value={f.id}>
            {f.title.replaceAll('\n', ' ') || f.id}
          </option>
        ))}
      </select>
    </label>
  );
}
