import { useReactFlow, ViewportPortal } from '@xyflow/react';
import { type PointerEvent, useEffect, useState } from 'react';
import type { Box, Point } from '../application/layout-engine.ts';
import { text } from '../domain/text.ts';
import { useSay } from './language.ts';

export type EdgeSide = 'from' | 'to';
/** 引いている端と、今の位置 */
type Held = { readonly side: EdgeSide; readonly at: Point; readonly isMoved: boolean };

/** 丸を、矢印の先から離す長さ。先に重ねると、ノードの端の、線を引く点が押せなくなる */
const INSET = 14;
/** 画面で、これより小さい動きはクリックとみなす */
const MIN_DRAG = 5;

/** `tip` から線に沿って少し戻った所。短い線では、両端の丸が重ならないようにする */
function inset(tip: Point, next: Point): Point {
  const length = Math.hypot(next.x - tip.x, next.y - tip.y);
  const ratio = length === 0 ? 0 : Math.min(INSET / length, 1 / 3);
  return { x: tip.x + (next.x - tip.x) * ratio, y: tip.y + (next.y - tip.y) * ratio };
}

// @trace SPEC-EDIT-014 SPEC-EDIT-016
/** 選んだ矢印の両端の丸。引いて別のノードの上で離すと、つなぎ先を変える。 */
export function EdgeEnds({
  points,
  boxAt,
  onDrop,
  onEdit,
}: {
  readonly points: readonly Point[];
  /** その位置にあるノード */
  readonly boxAt: (at: Point) => (Box & { readonly id: string }) | undefined;
  readonly onDrop: (side: EdgeSide, nodeId: string) => void;
  /** 矢印をダブルクリックすると、1 回目で出た丸に 2 回目が当たることがある */
  readonly onEdit: () => void;
}) {
  const say = useSay();
  const { screenToFlowPosition, getZoom } = useReactFlow();
  const [held, setHeld] = useState<Held | null>(null);
  const isHeld = held !== null;
  useEffect(() => {
    if (!isHeld) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setHeld(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isHeld]);

  const [start, second] = points;
  const [beforeEnd, end] = points.slice(-2);
  if (!start || !second || !beforeEnd || !end) return null;
  const spots = { from: inset(start, second), to: inset(end, beforeEnd) };
  const pointer = (event: PointerEvent) =>
    screenToFlowPosition({ x: event.clientX, y: event.clientY });
  const target = held?.isMoved ? boxAt(held.at) : undefined;
  const fixed = held?.side === 'from' ? end : start;

  return (
    <ViewportPortal>
      {held?.isMoved && (
        <svg className="reconnecting" aria-hidden="true">
          {target && (
            <rect
              x={target.x - 4}
              y={target.y - 4}
              width={target.width + 8}
              height={target.height + 8}
            />
          )}
          <path d={`M${fixed.x},${fixed.y} L${held.at.x},${held.at.y}`} />
        </svg>
      )}
      {(['from', 'to'] as const).map((side) => {
        const at = held?.side === side ? held.at : spots[side];
        const name =
          side === 'from'
            ? text('Drag to change where the arrow starts', '引いて、矢印の始まりを変える')
            : text('Drag to change where the arrow ends', '引いて、矢印の先を変える');
        return (
          <button
            key={side}
            type="button"
            // 引く操作だけのもの。キーボードでは、コードで変える
            tabIndex={-1}
            className="edge-end nodrag nopan"
            data-side={side}
            title={say(name)}
            style={{ transform: `translate(-50%, -50%) translate(${at.x}px, ${at.y}px)` }}
            onDoubleClick={onEdit}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              event.stopPropagation();
              event.currentTarget.setPointerCapture(event.pointerId);
              setHeld({ side, at: spots[side], isMoved: false });
            }}
            onPointerMove={(event) => {
              if (held?.side !== side) return;
              const to = pointer(event);
              const distance = Math.hypot(to.x - spots[side].x, to.y - spots[side].y) * getZoom();
              if (held.isMoved || distance >= MIN_DRAG) setHeld({ side, at: to, isMoved: true });
            }}
            onPointerUp={(event) => {
              if (held?.side !== side) return;
              setHeld(null);
              const box = held.isMoved ? boxAt(pointer(event)) : undefined;
              if (box) onDrop(side, box.id);
            }}
            onPointerCancel={() => setHeld(null)}
          />
        );
      })}
    </ViewportPortal>
  );
}
