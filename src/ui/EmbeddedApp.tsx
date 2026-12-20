import { useEffect, useRef } from 'react';
import type { DiagramParser } from '../application/diagram-parser.ts';
import type { LayoutEngine } from '../application/layout-engine.ts';
import type { SourceDocument } from '../application/source-document.ts';
import './app.css';
import { Diagram } from './Diagram.tsx';
import { historyKey, isTyping } from './diagram-keys.ts';
import { Messages } from './Messages.tsx';
import { useDiagram } from './use-diagram.ts';

/** 外で起きたことを、画面に伝える口。 */
export type EmbeddedEvents = {
  onText: (source: string) => void;
  onRefused: () => void;
};

type Props = {
  readonly parser: DiagramParser;
  readonly layoutEngine: LayoutEngine;
  readonly document: SourceDocument;
  readonly onSave: () => void;
  readonly onHistory: (action: 'undo' | 'redo') => void;
  /** 画面が使える間だけ、口を渡す。片付けるときは `null` */
  readonly onReady: (events: EmbeddedEvents | null) => void;
};

// @trace SPEC-VSC-004 SPEC-VSC-005 SPEC-VSC-006 SPEC-VSC-007
/** 本文の編集欄を持たない、図だけの画面。本文は、埋め込む側のエディタが持つ。 */
export function EmbeddedApp({ parser, layoutEngine, document, onSave, onHistory, onReady }: Props) {
  const initialSource = useRef(document.getSource()).current;
  const { stale, notice, updateSoon, refuse, remarks, diagram } = useDiagram({
    parser,
    layoutEngine,
    document,
    initialSource,
  });
  useEffect(() => {
    onReady({
      onText: updateSoon,
      onRefused: () =>
        refuse(
          '操作の間に本文が変わったか、書き換えられないファイルです。もう一度操作してください',
        ),
    });
    return () => onReady(null);
  }, [onReady, updateSoon, refuse]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const action = historyKey(event);
      if (action && !isTyping(event)) {
        // VS Code は、図の画面にあるときの Ctrl+Z を、文書ではなく画面の中の文字に使ってしまう
        event.preventDefault();
        event.stopImmediatePropagation();
        onHistory(action);
        return;
      }
      const isSave = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey;
      // ラベルの編集欄はキーの操作を外に伝えないので、文字を本文に入れてから保存を頼む
      if (!isSave || event.key.toLowerCase() !== 's' || !isTyping(event)) return;
      if (event.isComposing) return;
      event.preventDefault();
      if (event.target instanceof HTMLElement) event.target.blur();
      onSave();
    };
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [onSave, onHistory]);

  return (
    <main className="embedded">
      <section aria-label="図" data-stale={stale}>
        <Diagram {...diagram} />
      </section>
      <Messages messages={[...(notice ? [notice] : []), ...remarks]} />
    </main>
  );
}
