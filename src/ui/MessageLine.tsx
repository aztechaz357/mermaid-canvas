import type { ConnectionLineComponentProps } from '@xyflow/react';
import { useContext } from 'react';
import { LabelEditingContext } from './label-editing.ts';

// @trace SPEC-SEQ-021
/** シーケンス図で引いている線。縦の線から引いたら、メッセージが入る高さに、横にまっすぐ出す。 */
export function MessageLine({ fromNode, fromX, fromY, toX, toY }: ConnectionLineComponentProps) {
  const { pullHeight: height = null } = useContext(LabelEditingContext);
  const center = fromNode.internals.positionAbsolute.x + (fromNode.measured.width ?? 0) / 2;
  const path =
    height === null
      ? `M${fromX},${fromY} L${toX},${toY}`
      : `M${center},${height} L${toX},${height}`;
  return <path className="react-flow__connection-path" d={path} />;
}
