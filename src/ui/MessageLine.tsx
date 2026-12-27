import { type ConnectionLineComponentProps, useViewport } from '@xyflow/react';
import { useContext } from 'react';
import { BAR, LOOP, selfPull } from '../application/sequence-layout.ts';
import { LabelEditingContext } from './label-editing.ts';

// @trace SPEC-SEQ-021 SPEC-SEQ-024
/**
 * シーケンス図で引いている線。縦の線から引いたら、メッセージが入る高さに、横にまっすぐ出す。
 * 同じ縦の線の上なら、足される自分へのメッセージと活性の帯を出す。
 */
export function MessageLine(props: ConnectionLineComponentProps) {
  const { fromNode, toNode, fromX, fromY, toX, toY, pointer } = props;
  const { pullHeight: height = null, activationDepth } = useContext(LabelEditingContext);
  const viewport = useViewport();
  const center = fromNode.internals.positionAbsolute.x + (fromNode.measured.width ?? 0) / 2;
  if (height !== null && toNode?.id === fromNode.id) {
    const pulled = selfPull(height, (pointer.y - viewport.y) / viewport.zoom);
    if (!pulled) return null;
    const { top, bottom } = pulled;
    const depth = activationDepth?.(String(fromNode.data.nodeId), top) ?? 0;
    // 続いている帯の、右の縁から出す
    const edge = depth === 0 ? center : center + (depth * BAR.width) / 2;
    return (
      <>
        <path
          className="react-flow__connection-path"
          d={`M${edge},${top} h${LOOP.width} v${LOOP.height} h${-LOOP.width}`}
        />
        {depth > 0 && (
          <rect
            className="pulled-activation"
            x={edge - BAR.width / 2}
            y={top}
            width={BAR.width}
            height={bottom - top}
          />
        )}
      </>
    );
  }
  const path =
    height === null
      ? `M${fromX},${fromY} L${toX},${toY}`
      : `M${center},${height} L${toX},${height}`;
  return <path className="react-flow__connection-path" d={path} />;
}
