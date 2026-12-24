import type { FlowEdge } from '../domain/graph.ts';
import type { MessageArrow } from '../domain/message-arrow.ts';
import { type Text, text } from '../domain/text.ts';
import { Choice } from './Choice.tsx';

const ARROWS: readonly (readonly [MessageArrow, Text])[] = [
  ['arrow', text('Solid ->>', '実線 ->>')],
  ['dotted', text('Dotted -->>', '破線 -->>')],
  ['line', text('Solid, no head ->', '実線・先なし ->')],
  ['dottedLine', text('Dotted, no head -->', '破線・先なし -->')],
  ['cross', text('Solid, cross -x', '実線・× -x')],
  ['dottedCross', text('Dotted, cross --x', '破線・× --x')],
  ['open', text('Solid, async -)', '実線・非同期 -)')],
  ['dottedOpen', text('Dotted, async --)', '破線・非同期 --)')],
];

// @trace SPEC-SEQ-016
/** 選んだメッセージの矢印の種類を選ぶ欄。 */
export function MessageTools({
  message,
  onChange,
}: {
  readonly message: FlowEdge;
  readonly onChange: (arrow: MessageArrow) => void;
}) {
  return (
    <Choice
      name={text('Arrow', '矢印の種類')}
      value={message.isOtherArrow ? 'other' : message.kind}
      options={ARROWS}
      other={message.isOtherArrow ? text('Other', 'ほかの矢印') : undefined}
      onChange={onChange}
    />
  );
}
