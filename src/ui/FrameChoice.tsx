import type { FlowGraph, Frame } from '../domain/graph.ts';
import { type Text, text } from '../domain/text.ts';
import type { LabelTarget } from './label-editing.ts';
import { useSay } from './language.ts';

/** 選んだものが別々の枠に入っているときの値。ID には使えない文字にする */
const MIXED = '*';

const nameOf = (frame: Frame, frames: readonly Frame[]): string => {
  const outer = frames.find((f) => f.id === frame.parent);
  const own = frame.title.replaceAll('\n', ' ') || frame.id;
  return outer ? `${nameOf(outer, frames)} / ${own}` : own;
};

// @trace SPEC-USECASE-005 SPEC-SWIMLANE-004 SPEC-CLASS-012
/** 選んだノードが入る枠を選ぶ欄。ノードのほかも選んでいれば出さない。 */
export function FrameChoice({
  name,
  none,
  graph,
  frames,
  selection,
  placeOf = (id) => frames.find((f) => f.nodeIds.includes(id))?.id ?? null,
  onPlace,
}: {
  readonly name: Text;
  /** どの枠にも入っていないときの名前 */
  readonly none: Text;
  readonly graph: FlowGraph;
  readonly frames: readonly Frame[];
  readonly selection: readonly LabelTarget[];
  /** ノードが入っている枠。なければ、直接入っている枠にする */
  readonly placeOf?: (nodeId: string) => string | null;
  readonly onPlace: (nodeIds: readonly string[], frameId: string | null) => void;
}) {
  const say = useSay();
  if (selection.length === 0 || frames.length === 0 || selection.some((t) => t.kind !== 'node'))
    return null;
  const nodeIds = selection.map((t) => t.id);
  const places = new Set(nodeIds.map((id) => placeOf(id) ?? ''));
  const [place = ''] = places;
  return (
    <label className="choice">
      {say(name)}
      <select
        value={places.size > 1 ? MIXED : place}
        onChange={({ target }) => onPlace(nodeIds, target.value || null)}
      >
        {places.size > 1 && (
          <option value={MIXED} disabled>
            {say(text('(several)', '（別々）'))}
          </option>
        )}
        <option value="">{say(none)}</option>
        {frames
          // 名前の一部としてだけ書いた namespace には、入れられない
          .filter((f) => !graph.classes || f.place || f.id === place)
          .map((f) => (
            <option key={f.id} value={f.id}>
              {nameOf(f, frames)}
            </option>
          ))}
      </select>
    </label>
  );
}
