import { useEffect, useRef, useState } from 'react';
import type { DiagramParser } from '../application/diagram-parser.ts';
import type { DiagramRenderer } from '../application/diagram-renderer.ts';
import type { ImageFile } from '../application/image-file.ts';
import type { LayoutEngine } from '../application/layout-engine.ts';
import type { SourceDocument } from '../application/source-document.ts';
import type { ViewSettings } from '../application/view-settings.ts';
import { text } from '../domain/text.ts';
import './app.css';
import { Diagram } from './Diagram.tsx';
import { historyKey, isCovered, isTyping } from './diagram-keys.ts';
import { useSay } from './language.ts';
import { Messages } from './Messages.tsx';
import { useDiagram } from './use-diagram.ts';
import { useImages } from './use-images.tsx';

/** 外で起きたことを、画面に伝える口。 */
export type EmbeddedEvents = {
  onText: (source: string) => void;
  onRefused: () => void;
  onCursor: (base: string, offset: number | null) => void;
  onSettings: (settings: ViewSettings) => void;
};

type Props = {
  readonly parser: DiagramParser;
  readonly layoutEngine: LayoutEngine;
  readonly renderer: DiagramRenderer;
  readonly document: SourceDocument;
  /** はじめの設定。後の変化は `onSettings` で届く */
  readonly initialSettings: ViewSettings;
  readonly onSettings: (settings: ViewSettings) => void;
  /** 前に、範囲を引いて選んだことがある */
  readonly initialRangeUsed: boolean;
  readonly onRangeUsed: () => void;
  readonly onSave: () => void;
  readonly onSaveImage: (image: ImageFile) => void;
  readonly onHistory: (action: 'undo' | 'redo') => void;
  /** 画面が使える間だけ、口を渡す。片付けるときは `null` */
  readonly onReady: (events: EmbeddedEvents | null) => void;
};

// @trace SPEC-VSC-004 SPEC-VSC-005 SPEC-VSC-006 SPEC-VSC-007
/** 本文の編集欄を持たない、図だけの画面。本文は、埋め込む側のエディタが持つ。 */
export function EmbeddedApp(props: Props) {
  const { parser, layoutEngine, renderer, document, onSave, onSaveImage, onHistory, onReady } =
    props;
  const { onSettings, onRangeUsed } = props;
  const say = useSay();
  const [settings, setSettings] = useState(props.initialSettings);
  const [isRangeUsed, setIsRangeUsed] = useState(props.initialRangeUsed);
  const initialSource = useRef(document.getSource()).current;
  const { stale, notice, setNotice, updateSoon, onCursor, refuse, visiblePart, remarks, diagram } =
    useDiagram({
      parser,
      layoutEngine,
      document,
      initialSource,
      settings,
    });
  const { isPresenting } = diagram;
  const images = useImages({
    parser,
    renderer,
    document,
    visiblePart,
    setNotice,
    refuse,
    onSave: onSaveImage,
  });
  useEffect(() => {
    onReady({
      onText: updateSoon,
      onCursor,
      onSettings: setSettings,
      onRefused: () =>
        refuse(
          text(
            'The code changed while you were editing, or the file is read-only. Please try again',
            '操作の間に本文が変わったか、書き換えられないファイルです。もう一度操作してください',
          ),
        ),
    });
    return () => onReady(null);
  }, [onReady, updateSoon, onCursor, refuse]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const action = historyKey(event);
      if (action && !isTyping(event)) {
        // VS Code は、図の画面にあるときの Ctrl+Z を、文書ではなく画面の中の文字に使ってしまう
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!isCovered() && !isPresenting) onHistory(action);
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
  }, [onSave, onHistory, isPresenting]);

  // @trace SPEC-VSC-023
  const view = {
    settings,
    onChange: (next: ViewSettings) => {
      // 設定を書く間も待たせない。書けなければ、もとの設定が届く
      setSettings(next);
      onSettings(next);
    },
  };

  // @trace SPEC-VSC-025
  const rangeUse = {
    isUsed: isRangeUsed,
    onUsed: () => {
      setIsRangeUsed(true);
      onRangeUsed();
    },
  };

  return (
    <main className="embedded">
      <section aria-label={say(text('Diagram', '図'))} data-stale={stale}>
        <Diagram {...diagram} {...images.actions} view={view} rangeUse={rangeUse} />
      </section>
      {images.preview}
      <Messages messages={[...(notice ? [notice] : []), ...remarks]} />
    </main>
  );
}
