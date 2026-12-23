import { type KeyboardEvent, useEffect, useRef } from 'react';

import { text } from '../domain/text.ts';
import { useSay } from './language.ts';

type Props = {
  readonly query: string;
  /** 見つけた数と、今いる番号（0 から） */
  readonly count: number;
  readonly index: number;
  readonly onQuery: (query: string) => void;
  readonly onStep: (by: -1 | 1) => void;
  readonly onClose: () => void;
};

// @trace SPEC-VIEW-019 SPEC-VIEW-020
/** 図の中の文字を探す欄。Enter で次、Shift+Enter で前、Escape で閉じる。 */
export function FindBar({ query, count, index, onQuery, onStep, onClose }: Props) {
  const say = useSay();
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus(), []);

  const handleKeyDown = (event: KeyboardEvent) => {
    // 229 は、日本語入力が処理中のキー
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key !== 'Enter' && event.key !== 'Escape') return;
    // この欄だけに効かせ、VS Code には渡さない
    event.stopPropagation();
    if (event.key === 'Enter') {
      event.preventDefault();
      onStep(event.shiftKey ? -1 : 1);
    } else onClose();
  };

  return (
    <search className="find-bar">
      <input
        ref={field}
        type="search"
        aria-label={say(text('Find in diagram', '図の中を検索'))}
        placeholder={say(text('Node or arrow text', 'ノードや矢印の文字'))}
        value={query}
        onChange={(event) => onQuery(event.target.value)}
        onKeyDown={handleKeyDown}
      />
      <output className="find-count">
        {query.trim() === ''
          ? ''
          : count === 0
            ? say(text('No results', '見つかりません'))
            : `${index + 1} / ${count}`}
      </output>
      <button type="button" disabled={count === 0} onClick={() => onStep(-1)}>
        {say(text('Previous', '前へ'))}
      </button>
      <button type="button" disabled={count === 0} onClick={() => onStep(1)}>
        {say(text('Next', '次へ'))}
      </button>
      <button type="button" onClick={onClose}>
        {say(text('Close', '閉じる'))}
      </button>
    </search>
  );
}
