import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type DiagramParser, hasErrors } from '../application/diagram-parser.ts';
import type { DiagramRenderer, RenderedDiagram } from '../application/diagram-renderer.ts';
import { type SvgImage, toSvg } from '../application/diagram-svg.ts';
import {
  type DraftStore,
  FileProblem,
  type FileRef,
  type FileStore,
} from '../application/files.ts';
import type { LayoutEngine } from '../application/layout-engine.ts';
import { restoreEndings, toEditorText } from '../application/line-endings.ts';
import { placeNodes, positionsOf } from '../application/placement.ts';
import type { SourceDocument } from '../application/source-document.ts';
import { type ImageFormat, saveImage } from './export-image.ts';
import { FileBar } from './FileBar.tsx';
import './app.css';
import { CodeEditor, type CodeEditorHandle } from './CodeEditor.tsx';
import { Diagram } from './Diagram.tsx';
import { historyKey, isCovered, isTyping } from './diagram-keys.ts';
import { Messages } from './Messages.tsx';
import { measureGraph } from './measure.ts';
import { Preview } from './Preview.tsx';
import { useDiagram } from './use-diagram.ts';

const NEW_DIAGRAM = 'flowchart TD\n';

const EXAMPLE = `flowchart TD
  %% 左のコードを変えると、図が変わります
  A[開始] --> B{問題はある?}
  B -->|はい| C(直す)
  C --> B
  B -->|いいえ| D[完了]
`;

type Props = {
  readonly parser: DiagramParser;
  readonly layoutEngine: LayoutEngine;
  readonly renderer: DiagramRenderer;
  readonly files: FileStore;
  readonly drafts: DraftStore;
};

/** 編集している図と、そのファイル。 */
type OpenDocument = {
  /** 上書きできるファイル。新しい図か、再読み込みした後は `null` */
  readonly ref: FileRef | null;
  readonly name: string | null;
  /** 最後に開いたか保存したときの、ファイルの中身そのもの */
  readonly original: string;
};

// @trace SPEC-VIEW-001 SPEC-HIST-001 SPEC-FILE-001 SPEC-FILE-004 SPEC-FILE-005 SPEC-FILE-007 SPEC-FILE-008 SPEC-EXPORT-001 SPEC-EXPORT-003 SPEC-EXPORT-007
export function App({ parser, layoutEngine, renderer, files, drafts }: Props) {
  const [first] = useState(() => drafts.load() ?? { name: null, original: EXAMPLE, text: EXAMPLE });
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
    }),
    [first],
  );
  const { source, problems, stale, notice, setNotice, update, updateSoon, reset, refuse, ...rest } =
    useDiagram({ parser, layoutEngine, document, initialSource: first.text });

  const imageName = () => opened.name?.replace(/\.[^.]+$/, '') || 'diagram';
  const saveAs = async (image: SvgImage, format: ImageFormat, name: string) => {
    try {
      await saveImage(image, format, name);
    } catch {
      refuse('画像を作れませんでした。図が大きすぎるときは、SVG で書き出してください');
    }
  };
  /** 画像にできる今の本文。できなければ理由を出す。 */
  const drawable = () => {
    const text = editor.current?.getSource() ?? '';
    const outcome = parser.parse(text);
    if (hasErrors(outcome)) refuse('図を描くには、先に本文の誤りを直してください');
    else if (outcome.graph.nodes.length === 0) refuse('図に何もないので、書き出せません');
    else {
      setNotice(null);
      return { text, graph: outcome.graph };
    }
    return null;
  };
  const exportImage = async (format: ImageFormat) => {
    const graph = drawable()?.graph;
    if (!graph) return;
    const sizes = measureGraph(graph);
    const layout = placeNodes(graph, layoutEngine.layout(graph, sizes), positionsOf(graph));
    const { fontFamily } = getComputedStyle(window.document.body);
    const image = toSvg(graph, layout, { fontFamily, edgeLabels: sizes.edgeLabels });
    await saveAs(image, format, imageName());
  };
  const [preview, setPreview] = useState<RenderedDiagram | null>(null);
  const openPreview = async () => {
    const text = drawable()?.text;
    if (text === undefined) return;
    try {
      setPreview(await renderer.render(text));
    } catch {
      refuse('Mermaid で描けませんでした。再読み込みしてから、もう一度試してください');
    }
  };

  const storeDraft = useCallback(() => {
    const text = editor.current?.getSource() ?? first.text;
    return drafts.save({ name: opened.name, original: opened.original, text });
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
          ? error.message
          : 'ファイルを読み書きできませんでした。消えたか、許可がないのかもしれません。「別名で保存」なら、別の場所に残せます',
      );
    } finally {
      isBusy.current = false;
    }
  };
  const canDiscard = () =>
    editor.current?.getSource() === toEditorText(opened.original) ||
    window.confirm('保存していない変更があります。捨ててよいですか?');
  const load = (next: OpenDocument) => {
    const text = toEditorText(next.original);
    editor.current?.load(text);
    setOpened(next);
    reset(text);
  };
  const startNew = () => {
    if (canDiscard()) load({ ref: null, name: null, original: NEW_DIAGRAM });
  };
  const open = () =>
    withFiles(async () => {
      // 確かめるのは選んだ後。先に確かめると、その間にブラウザが選ぶ画面を出せなくなる
      const file = await files.open();
      if (file && canDiscard()) {
        load({ ref: file.ref, name: file.ref.name, original: file.content });
      }
    });
  const save = (asNew: boolean) =>
    withFiles(async () => {
      const content = restoreEndings(opened.original, editor.current?.getSource() ?? '');
      let ref = asNew ? null : opened.ref;
      if (!ref) {
        ref = await files.saveAs(opened.name ?? 'diagram.mmd', content);
        if (!ref) return;
      } else if ((await ref.save(content, false)) === 'changed') {
        const question = `${ref.name} は、開いた後にほかで書き換えられています。上書きしてよいですか?`;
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
      if (isCovered()) return;
      const handle = editor.current;
      if (handle?.[action]()) update(handle.getSource());
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [update]);

  const messages = [
    ...(notice ? [notice] : []),
    ...(isDraftLost
      ? ['下書きを残せません。再読み込みすると消えるので、ファイルに保存してください']
      : []),
    ...rest.remarks,
  ];

  return (
    <main>
      <section aria-label="コード">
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
        />
      </section>
      <section aria-label="図" data-stale={stale}>
        <Diagram {...rest.diagram} onExport={exportImage} onPreview={openPreview} />
      </section>
      {preview && (
        <Preview
          diagram={preview}
          onExport={(format) => saveAs(preview, format, `${imageName()}-mermaid`)}
          onClose={() => setPreview(null)}
        />
      )}
      <Messages messages={messages} />
    </main>
  );
}
