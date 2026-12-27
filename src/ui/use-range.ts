import {
  type PointerEvent,
  type MouseEvent as ReactMouseEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { Box, Point } from '../application/layout-engine.ts';

type Range = { readonly from: Point; readonly to: Point; readonly isMoved: boolean };

/** 向かい合う 2 つの角から作る四角 */
export const boxBetween = (a: Point, b: Point): Box => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  width: Math.abs(a.x - b.x),
  height: Math.abs(a.y - b.y),
});

/** 少しでも重なっているか */
export const touches = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const isPane = (target: EventTarget) =>
  target instanceof Element && target.classList.contains('react-flow__pane');

// @trace SPEC-VIEW-036 SPEC-VIEW-037
/**
 * 何もない所から、Shift を押しながら引く範囲。座標は画面のもの。
 * `minDrag` より短ければ、クリックとみなす。離すと、範囲の 2 つの角を `onSelect` に渡す。
 */
export function useRange(minDrag: number, onSelect: (from: Point, to: Point) => void) {
  const [range, setRange] = useState<Range | null>(null);
  /** 引いた後に届くクリックは、選択を外すクリックではない */
  const skipsClick = useRef(false);
  const isActive = range !== null;
  useEffect(() => {
    if (!isActive) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      skipsClick.current = true;
      setRange(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActive]);

  const moved = (now: Range, event: PointerEvent): Range => {
    const to = { x: event.clientX, y: event.clientY };
    const distance = Math.hypot(to.x - now.from.x, to.y - now.from.y);
    return { ...now, to, isMoved: now.isMoved || distance >= minDrag };
  };
  return {
    /** 引いている範囲。クリックと見分けがつくまでは `null` */
    shown: range?.isMoved ? boxBetween(range.from, range.to) : null,
    handlers: {
      onPointerDownCapture: (event: PointerEvent) => {
        skipsClick.current = false;
        if (event.button !== 0 || !event.shiftKey || !isPane(event.target)) return;
        const at = { x: event.clientX, y: event.clientY };
        // 欄の外で離しても、終わりが届くようにする
        (event.target as Element).setPointerCapture(event.pointerId);
        setRange({ from: at, to: at, isMoved: false });
      },
      // 画面を動かす処理に渡さない
      onMouseDownCapture: (event: ReactMouseEvent) => {
        if (event.button === 0 && event.shiftKey && isPane(event.target)) event.stopPropagation();
      },
      onPointerMove: (event: PointerEvent) => {
        if (range) setRange(moved(range, event));
      },
      onPointerUp: (event: PointerEvent) => {
        if (!range) return;
        const { from, to, isMoved } = moved(range, event);
        setRange(null);
        if (!isMoved) return;
        skipsClick.current = true;
        onSelect(from, to);
      },
      onPointerCancel: () => setRange(null),
      onClickCapture: (event: ReactMouseEvent) => {
        if (skipsClick.current) event.stopPropagation();
        skipsClick.current = false;
      },
    },
  };
}
