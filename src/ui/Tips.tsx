import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';

/** ボタンとの間と、画面の端との間 */
const GAP = 6;

const buttonOf = (target: EventTarget | null) =>
  target instanceof Element ? target.closest<HTMLElement>('.toolbar button') : null;
/** 説明。書いていなければ、読み上げ用の名前を使う */
const tipOf = (button: HTMLElement) => button.dataset.tip ?? button.ariaLabel;

// @trace SPEC-VIEW-035
/** 欄のボタンにマウスを重ねるか、キーボードで移ると出す、短い説明。 */
export function Tips({ root }: { readonly root: RefObject<HTMLElement | null> }) {
  const [button, setButton] = useState<HTMLElement | null>(null);
  const tip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const { current } = root;
    if (!current) return;
    const onOver = (event: PointerEvent) => setButton(buttonOf(event.target));
    const onFocus = (event: FocusEvent) => {
      const next = buttonOf(event.target);
      if (next?.matches(':focus-visible')) setButton(next);
    };
    const hide = () => setButton(null);
    current.addEventListener('pointerover', onOver);
    current.addEventListener('pointerleave', hide);
    current.addEventListener('focusin', onFocus);
    current.addEventListener('focusout', hide);
    current.addEventListener('click', hide);
    return () => {
      current.removeEventListener('pointerover', onOver);
      current.removeEventListener('pointerleave', hide);
      current.removeEventListener('focusin', onFocus);
      current.removeEventListener('focusout', hide);
      current.removeEventListener('click', hide);
    };
  }, [root]);
  const shown = button?.isConnected ? tipOf(button) : null;
  useLayoutEffect(() => {
    if (!button || !tip.current) return;
    const at = button.getBoundingClientRect();
    const { offsetWidth, offsetHeight, style } = tip.current;
    const x = Math.min(at.x + (at.width - offsetWidth) / 2, innerWidth - offsetWidth - GAP);
    const below = at.bottom + GAP;
    style.left = `${Math.max(GAP, x)}px`;
    style.top = `${below + offsetHeight > innerHeight ? at.top - offsetHeight - GAP : below}px`;
  });
  return shown ? (
    <div ref={tip} role="tooltip" className="tip">
      {shown}
    </div>
  ) : null;
}
