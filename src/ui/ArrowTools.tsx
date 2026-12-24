import type { ArrowKind } from '../domain/arrow-kind.ts';
import type { EdgeKind } from '../domain/graph.ts';
import { type Text, text } from '../domain/text.ts';
import { useSay } from './language.ts';

const KINDS: readonly (readonly [ArrowKind, Text])[] = [
  ['arrow', text('Solid arrow', '実線の矢印')],
  ['dotted', text('Dotted arrow', '点線の矢印')],
  ['thick', text('Thick arrow', '太線の矢印')],
  ['line', text('No arrowhead', '矢印なし')],
];
/** 図から選べない種類のときの名前 */
const OTHERS: Partial<Record<EdgeKind, Text>> = {
  dottedLine: text('Dotted, no arrowhead', '点線・矢印なし'),
  thickLine: text('Thick, no arrowhead', '太線・矢印なし'),
  other: text('Other', 'ほかの線'),
};

// @trace SPEC-EDIT-018
/** 選んだ矢印の種類を選ぶ欄。 */
export function ArrowTools({
  kind,
  onChange,
}: {
  readonly kind: EdgeKind;
  readonly onChange: (kind: ArrowKind) => void;
}) {
  const say = useSay();
  const other = OTHERS[kind];
  return (
    <label className="choice">
      {say(text('Line', '線の種類'))}
      <select
        value={kind}
        onChange={({ target }) => {
          const next = KINDS.find(([k]) => k === target.value)?.[0];
          if (next) onChange(next);
        }}
      >
        {other && (
          <option value={kind} disabled>
            {say(other)}
          </option>
        )}
        {KINDS.map(([k, name]) => (
          <option key={k} value={k}>
            {say(name)}
          </option>
        ))}
      </select>
    </label>
  );
}
