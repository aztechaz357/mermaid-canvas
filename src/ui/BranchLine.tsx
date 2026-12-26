import { type ConnectionLineComponentProps, useReactFlow } from '@xyflow/react';
import { useLayoutEffect, useState } from 'react';
import type { Point } from '../domain/graph.ts';
import { text } from '../domain/text.ts';
import { useSay } from './language.ts';

/** 画面でこれだけ引いたら、枝を足す。点を押しただけのずれで足さないように、広めに取る */
const MIN_PULL = 20;

/** 図の何もない所か。ノード・ボタン・ミニマップの上と、図の外は含めない。`at` は画面の場所 */
function isEmptyAt(at: Point): boolean {
  const hit = document.elementFromPoint(at.x, at.y);
  return !!hit?.closest('.react-flow') && !hit.closest('.react-flow__node, .react-flow__panel');
}

// @trace SPEC-MIND-009 SPEC-MIND-010
/** 枝を、`from` から `to` まで引いて離したら、新しい枝を足すか。引いている間の表示と、離したときの両方で使う */
export function useSprouting(): (from: Point, to: Point) => boolean {
  const { getZoom, flowToScreenPosition } = useReactFlow();
  return (from, to) =>
    Math.hypot(to.x - from.x, to.y - from.y) * getZoom() >= MIN_PULL &&
    isEmptyAt(flowToScreenPosition(to));
}

const SIZE = { width: 64, height: 32 };

// @trace SPEC-MIND-010
/** マインドマップで引いている線。離すと枝が足される所では、先に新しい枝の形を出す。 */
export function BranchLine({ fromX, fromY, toX, toY }: ConnectionLineComponentProps) {
  const say = useSay();
  const sprouts = useSprouting();
  const [isSprouting, setIsSprouting] = useState(false);
  // 図が動いても合うように、描くたびに、線の先の下にあるものを見る
  useLayoutEffect(() => {
    setIsSprouting(sprouts({ x: fromX, y: fromY }, { x: toX, y: toY }));
  });
  return (
    <>
      <path className="react-flow__connection-path" d={`M${fromX},${fromY} L${toX},${toY}`} />
      {isSprouting && (
        <g className="sprout" transform={`translate(${toX} ${toY})`}>
          <rect className="sprout-box" x={-SIZE.width / 2} y={-SIZE.height / 2} {...SIZE} rx={8} />
          <text className="sprout-label" dominantBaseline="central">
            {say(text('+ Child', '+ 子'))}
          </text>
        </g>
      )}
    </>
  );
}
