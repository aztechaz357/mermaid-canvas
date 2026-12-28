import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DiagramParser } from '../application/diagram-parser.ts';
import type { DiagramRenderer } from '../application/diagram-renderer.ts';
import {
  type DraftStore,
  FileProblem,
  type FileRef,
  type FileStore,
} from '../application/files.ts';
import { imageFileName } from '../application/image-file.ts';
import type { LayoutEngine } from '../application/layout-engine.ts';
import { restoreEndings, toEditorText } from '../application/line-endings.ts';
import type { RangeUseStore } from '../application/range-use.ts';
import type { SourceDocument } from '../application/source-document.ts';
import type { ViewSettings, ViewSettingsStore } from '../application/view-settings.ts';
import { text } from '../domain/text.ts';
import { download } from './download.ts';
import { FileBar } from './FileBar.tsx';
import './app.css';
import { CodeEditor, type CodeEditorHandle } from './CodeEditor.tsx';
import { Diagram } from './Diagram.tsx';
import { historyKey, isCovered, isTyping } from './diagram-keys.ts';
import { useSay } from './language.ts';
import { Messages } from './Messages.tsx';
import { useDiagram } from './use-diagram.ts';
import { useImages } from './use-images.tsx';

const FILE_KIND = text('Mermaid diagram', 'Mermaid の図');
const NEW_DIAGRAM = 'flowchart TD\n';

const EXAMPLE = text(
  `flowchart TD
  %% Change this code and the diagram follows
  A[Start] --> B{Any problems?}
  B -->|Yes| C(Fix)
  C --> B
  B -->|No| D[Done]
`,
  `flowchart TD
  %% 左のコードを変えると、図が変わります
  A[開始] --> B{問題はある?}
  B -->|はい| C(直す)
  C --> B
  B -->|いいえ| D[完了]
`,
);

type Props = {
  readonly parser: DiagramParser;
  readonly layoutEngine: LayoutEngine;
  readonly renderer: DiagramRenderer;
  readonly files: FileStore;
  readonly drafts: DraftStore;
  readonly settingsStore: ViewSettingsStore;
  readonly rangeUse: RangeUseStore;
};

/** 編集している図と、そのファイル。 */
type OpenDocument = {
  /** 上書きできるファイル。新しい図か、再読み込みした後は `null` */
  readonly ref: FileRef | null;
  readonly name: string | null;
  /** 最後に開いたか保存したときの、ファイルの中身そのもの */
  readonly original: string;
};

// @trace SPEC-VIEW-001 SPEC-HIST-001 SPEC-FILE-001 SPEC-FILE-004 SPEC-FILE-005 SPEC-FILE-007 SPEC-FILE-008
export function App({
  parser,
  layoutEngine,
  renderer,
  files,
  drafts,
  settingsStore,
  rangeUse,
}: Props) {
  const say = useSay();
  const [settings, setSettings] = useState(() => settingsStore.load());
  const [isRangeUsed, setIsRangeUsed] = useState(() => rangeUse.isUsed());
  const [first] = useState(() => {
    const example = say(EXAMPLE);
    return drafts.load() ?? { name: null, original: example, text: example };
  });
  const [opened, setOpened] = useState<OpenDocument>({
    ref: null,
    name: first.name,
    original: first.original,
  });
  const editor = useRef<CodeEditorHandle>(null);
  const document = useMemo<SourceDocument>(
    () => ({
      getSource: () => editor.current?.getSource() ?? first.text,
      apply: (edits) => editor.current?.apply(edits),
      highlight: (highlight) => editor.current?.highlight(highlight),
    }),
    [first],
  );
  const {
    source,
    problems,
    stale,
    notice,
    setNotice,
    update,
    updateSoon,
    onCursor,
    reset,
    refuse,
    visiblePart,
    ...rest
  } = useDiagram({ parser, layoutEngine, document, initialSource: first.text, settings });
  const { isPresenting } = rest.diagram;

  const images = useImages({
    parser,
    renderer,
    document,
    visiblePart,
    setNotice,
    refuse,
    onSave: (image) => download(image, imageFileName(opened.name, image)),
  });

  const storeDraft = useCallback(() => {
    const current = editor.current?.getSource() ?? first.text;
    return drafts.save({ name: opened.name, original: opened.original, text: current });
  }, [drafts, first, opened]);
  const [isDraftLost, setIsDraftLost] = useState(false);
  useEffect(() => setIsDraftLost(!storeDraft()), [source, storeDraft]);
  useEffect(() => {
    // 入力してすぐ閉じても残るようにする
    window.addEventListener('pagehide', storeDraft);
    return () => window.removeEventListener('pagehide', storeDraft);
  }, [storeDraft]);

  /** ファイルの操作を 1 つずつ行い、失敗したら理由を出す。 */
  const isBusy = useRef(false);
  const withFiles = async (action: () => Promise<void>) => {
    if (isBusy.current) return;
    isBusy.current = true;
    try {
      setNotice(null);
      // 図の中で入力している文字を、先に本文へ入れる
      const focused = window.document.activeElement;
      if (focused instanceof HTMLTextAreaElement) focused.blur();
      await action();
    } catch (error) {
      refuse(
        error instanceof FileProblem
          ? error.reason
          : text(
              'Could not read or write the file. It may be gone, or you may not have permission. "Save as" keeps your work somewhere else',
              'ファイルを読み書きできませんでした。消えたか、許可がないのかもしれません。「別名で保存」なら、別の場所に残せます',
            ),
      );
    } finally {
      isBusy.current = false;
    }
  };
  const canDiscard = () =>
    editor.current?.getSource() === toEditorText(opened.original) ||
    window.confirm(
      say(
        text(
          'You have unsaved changes. Discard them?',
          '保存していない変更があります。捨ててよいですか?',
        ),
      ),
    );
  const load = (next: OpenDocument) => {
    const source = toEditorText(next.original);
    editor.current?.load(source);
    setOpened(next);
    reset(source);
  };
  const startNew = () => {
    if (canDiscard()) load({ ref: null, name: null, original: NEW_DIAGRAM });
  };
  const open = () =>
    withFiles(async () => {
      // 確かめるのは選んだ後。先に確かめると、その間にブラウザが選ぶ画面を出せなくなる
      const file = await files.open(say(FILE_KIND));
      if (file && canDiscard()) {
        load({ ref: file.ref, name: file.ref.name, original: file.content });
      }
    });
  const save = (asNew: boolean) =>
    withFiles(async () => {
      const content = restoreEndings(opened.original, editor.current?.getSource() ?? '');
      let ref = asNew ? null : opened.ref;
      if (!ref) {
        ref = await files.saveAs(opened.name ?? 'diagram.mmd', content, say(FILE_KIND));
        if (!ref) return;
      } else if ((await ref.save(content, false)) === 'changed') {
        const question = say(
          text(
            `${ref.name} was changed elsewhere after you opened it. Overwrite it?`,
            `${ref.name} は、開いた後にほかで書き換えられています。上書きしてよいですか?`,
          ),
        );
        if (!window.confirm(question)) return;
        await ref.save(content, true);
      }
      setOpened({ ref, name: ref.name, original: content });
    });

  const shortcuts = useRef({ open, save });
  shortcuts.current = { open, save };
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.isComposing) return;
      const key = event.key.toLowerCase();
      if (key !== 's' && (key !== 'o' || event.shiftKey)) return;
      event.preventDefault();
      if (event.repeat) return;
      if (key === 's') void shortcuts.current.save(event.shiftKey);
      else void shortcuts.current.open();
    };
    // ラベルの編集欄はキーの操作を外に伝えないので、先に受け取る
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, []);

  useEffect(() => {
    // 履歴はコードの編集欄の 1 本だけ。図を操作しているときも、そこに伝える
    const onKeyDown = (event: KeyboardEvent) => {
      const action = historyKey(event);
      if (!action || isTyping(event)) return;
      // ブラウザの「元に戻す」も編集欄に効くので、二重に戻さない
      event.preventDefault();
      if (isCovered() || isPresenting) return;
      const handle = editor.current;
      if (handle?.[action]()) update(handle.getSource());
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [update, isPresenting]);

  const view = {
    settings,
    onChange: (next: ViewSettings) => {
      settingsStore.save(next);
      setSettings(next);
    },
  };

  const range = {
    isUsed: isRangeUsed,
    onUsed: () => {
      rangeUse.markUsed();
      setIsRangeUsed(true);
    },
  };

  const messages = [
    ...(notice ? [notice] : []),
    ...(isDraftLost
      ? [
          say(
            text(
              'The draft cannot be kept, and reloading will lose it. Save it to a file',
              '下書きを残せません。再読み込みすると消えるので、ファイルに保存してください',
            ),
          ),
        ]
      : []),
    ...rest.remarks,
  ];

  return (
    <main>
      <section className="code" aria-label={say(text('Code', 'コード'))}>
        <FileBar
          name={opened.name}
          isDirty={source !== toEditorText(opened.original)}
          onNew={startNew}
          onOpen={open}
          onSave={() => save(false)}
          onSaveAs={() => save(true)}
        />
        <CodeEditor
          ref={editor}
          initialSource={first.text}
          problems={problems}
          onChange={updateSoon}
          onCursor={onCursor}
        />
      </section>
      <section aria-label={say(text('Diagram', '図'))} data-stale={stale}>
        <Diagram {...rest.diagram} {...images.actions} view={view} rangeUse={range} />
      </section>
      {images.preview}
      <Messages messages={messages} />
    </main>
  );
}
