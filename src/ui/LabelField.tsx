import { type KeyboardEvent, useEffect, useRef } from 'react';

import { text } from '../domain/text.ts';
import { useSay } from './language.ts';

type Props = {
  readonly initialLabel: string;
  readonly onCommit: (label: string) => void;
  readonly onCancel: () => void;
};

// @trace SPEC-EDIT-002 SPEC-EDIT-003
/** Enter か、ほかの場所を押すと確定。Shift+Enter で改行、Escape で取りやめ。 */
export function LabelField({ initialLabel, onCommit, onCancel }: Props) {
  const say = useSay();
  const field = useRef<HTMLTextAreaElement>(null);
  // 確定や取りやめで欄が消えるときの blur を、もう一度の確定にしない
  const finished = useRef(false);

  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);

  const finish = (action: () => void) => {
    if (finished.current) return;
    finished.current = true;
    action();
  };
  const commit = () => finish(() => onCommit(field.current?.value ?? initialLabel));

  const handleKeyDown = (event: KeyboardEvent) => {
    event.stopPropagation();
    // 229 は、日本語入力が処理中のキー
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      commit();
    } else if (event.key === 'Escape') {
      finish(onCancel);
    }
  };

  return (
    <textarea
      ref={field}
      className="label-field nodrag nopan nowheel"
      aria-label={say(text('Label', 'ラベル'))}
      defaultValue={initialLabel}
      rows={initialLabel.split('\n').length}
      onKeyDown={handleKeyDown}
      onBlur={commit}
    />
  );
}
