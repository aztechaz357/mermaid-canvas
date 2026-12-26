import { useConnection, useViewportStore } from '@xyflow/react';
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { keepInside, type Obstacle, placeBar } from '../application/bar-place.ts';
import type { Box, Point } from '../application/layout-engine.ts';
import { text } from '../domain/text.ts';
import { useSay } from './language.ts';

/** Shift か Ctrl を押している間は `true`。欄の中をキーボードで動いているときは含めない */
function useAddingToSelection(): boolean {
  const [isAdding, setIsAdding] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const isInBar = !!document.activeElement?.closest('.selection-bar');
      setIsAdding((event.shiftKey || event.ctrlKey || event.metaKey) && !isInBar);
    };
    const stop = () => setIsAdding(false);
    window.addEventListener('keydown', onKey, { capture: true });
    window.addEventListener('keyup', onKey, { capture: true });
    window.addEventListener('blur', stop);
    return () => {
      window.removeEventListener('keydown', onKey, { capture: true });
      window.removeEventListener('keyup', onKey, { capture: true });
      window.removeEventListener('blur', stop);
    };
  }, []);
  return isAdding;
}

// @trace SPEC-VIEW-032 SPEC-VIEW-033
/** 選んだもののすぐ近くに出す、それへの操作の欄。 */
export function SelectionBar({
  name,
  anchor,
  others,
  top,
  children,
}: {
  /** 何を選んでいるか */
  readonly name: string;
  /** 選んだものを囲む範囲。図の座標 */
  readonly anchor: Box;
  /** 覆いたくないもの。図の座標 */
  readonly others: readonly Obstacle[];
  /** 図の上の欄の高さ */
  readonly top: () => number;
  readonly children: ReactNode;
}) {
  const say = useSay();
  const [dx, dy, zoom] = useViewportStore((s) => s.transform);
  const width = useViewportStore((s) => s.width);
  const height = useViewportStore((s) => s.height);
  const isConnecting = useConnection((c) => c.inProgress);
  const isAdding = useAddingToSelection();
  const bar = useRef<HTMLDivElement>(null);
  /** 置いた場所と、そのときの図の位置 */
  const placed = useRef<{ at: Point; view: string } | null>(null);
  /** 中のボタンを押してから、ポインターが出るまで `true`。続けて押せるように、欄を動かさない */
  const isInUse = useRef(false);
  const place = () => {
    const { current } = bar;
    if (!current) {
      placed.current = null;
      isInUse.current = false;
      return;
    }
    const size = { width: current.offsetWidth, height: current.offsetHeight };
    const y = top();
    const area = { x: 0, y, width, height: height - y };
    const view = [dx, dy, zoom, width, height].join();
    const toScreen = <T extends Box>(b: T): T => ({
      ...b,
      x: b.x * zoom + dx,
      y: b.y * zoom + dy,
      width: b.width * zoom,
      height: b.height * zoom,
    });
    const at =
      isInUse.current && placed.current?.view === view
        ? keepInside(placed.current.at, size, area)
        : placeBar(toScreen(anchor), others.map(toScreen), size, area);
    placed.current = { at, view };
    current.style.left = `${at.x}px`;
    current.style.top = `${at.y}px`;
  };
  // 中のボタンが変わると大きさも変わるので、描くたびに置き直す
  useLayoutEffect(() => place());

  if (isConnecting) return null;
  return (
    <div
      ref={bar}
      role="toolbar"
      aria-label={say(text('Actions for the selection', '選んだものへの操作'))}
      className={`toolbar selection-bar nopan nodrag nowheel${isAdding ? ' see-through' : ''}`}
      onPointerDown={() => {
        isInUse.current = true;
      }}
      onPointerLeave={() => {
        isInUse.current = false;
        place();
      }}
    >
      <strong title={name}>{name}</strong>
      {children}
    </div>
  );
}
