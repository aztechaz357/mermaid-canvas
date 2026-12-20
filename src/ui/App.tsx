import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type DiagramParser, hasErrors } from '../application/diagram-parser.ts';
import type { DiagramRenderer, RenderedDiagram } from '../application/diagram-renderer.ts';
import { type SvgImage, toSvg } from '../application/diagram-svg.ts';
import { nextView, unsupportedNotes } from '../application/diagram-view.ts';
import {
  type DraftStore,
  FileProblem,
  type FileRef,
  type FileStore,
} from '../application/files.ts';
import type { LayoutEngine } from '../application/layout-engine.ts';
import { restoreEndings, toEditorText } from '../application/line-endings.ts';
import { placeNodes, positionsOf } from '../application/placement.ts';
import { isCleanRemoval } from '../application/removal-check.ts';
import {
  type EditPlan,
  type GraphOperation,
  newNodeId,
  planEdit,
  type WritableShape,
} from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { type ImageFormat, saveImage } from './export-image.ts';
import { FileBar } from './FileBar.tsx';
import './app.css';
import { CodeEditor, type CodeEditorHandle } from './CodeEditor.tsx';
import { Diagram } from './Diagram.tsx';
import { isCovered, isTyping } from './diagram-keys.ts';
import type { LabelTarget } from './label-editing.ts';
import { measureGraph } from './measure.ts';
import { Preview } from './Preview.tsx';

/** 入力がこの時間止まったら、図を作り直す。配置は 300 ノードで 0.2 秒ほどかかる。 */
const UPDATE_DELAY_MS = 150;

const NEW_DIAGRAM = 'flowchart TD\n';

const NEW_LABEL = '新しいノード';

const EXAMPLE = `flowchart TD
  %% 左のコードを変えると、図が変わります
  A[開始] --> B{問題はある?}
  B -->|はい| C(直す)
  C --> B
  B -->|いいえ| D[完了]
`;

function labelOperation({ kind, id }: LabelTarget, label: string): GraphOperation {
  return kind === 'node'
    ? { kind: 'renameLabel', nodeId: id, label }
    : { kind: 'relabelEdge', edgeId: id, label };
}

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

export function App({ parser, layoutEngine, renderer, files, drafts }: Props) {
  const [first] = useState(() => drafts.load() ?? { name: null, original: EXAMPLE, text: EXAMPLE });
  const [opened, setOpened] = useState<OpenDocument>({
    ref: null,
    name: first.name,
    original: first.original,
  });
  const [current, setCurrent] = useState(() => ({
    source: first.text,
    view: nextView(null, parser.parse(first.text)),
  }));
  const timer = useRef<number | undefined>(undefined);

  const editor = useRef<CodeEditorHandle>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const update = useCallback(
    (source: string) => {
      window.clearTimeout(timer.current);
      setNotice(null);
      setCurrent((previous) => ({ source, view: nextView(previous.view, parser.parse(source)) }));
    },
    [parser],
  );
  const handleChange = useCallback(
    (source: string) => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => update(source), UPDATE_DELAY_MS);
    },
    [update],
  );
  useEffect(() => () => window.clearTimeout(timer.current), []);

  /** 図の表示は少し遅れるので、いつも今の本文を解析し直してから書き換え箇所を決める。 */
  const plan = useCallback(
    (op: GraphOperation): EditPlan => {
      const source = editor.current?.getSource() ?? '';
      const outcome = parser.parse(source);
      if (hasErrors(outcome)) {
        return { ok: false, reason: '図から編集するには、先に本文の誤りを直してください' };
      }
      const result = planEdit(source, outcome.graph, op);
      if (op.kind !== 'remove' || !result.ok) return result;
      // 消す操作は書き換える所が多いので、ほかに影響がないことを、書き換えた本文で確かめる
      const after = parser.parse(applyEdits(source, result.edits));
      if (!hasErrors(after) && isCleanRemoval(outcome.graph, after.graph, op)) return result;
      return {
        ok: false,
        reason: 'この書き方のままでは安全に消せないので、コードで消してください',
      };
    },
    [parser],
  );
  /** 待っている更新を先に済ませてから、理由を出す。後から更新が走ると、理由が消えてしまう。 */
  const refuse = useCallback(
    (reason: string) => {
      window.clearTimeout(timer.current);
      const source = editor.current?.getSource() ?? '';
      if (source !== current.source) update(source);
      setNotice(reason);
    },
    [current, update],
  );
  const canEditLabel = useCallback(
    (target: LabelTarget) => {
      const { nodes, edges } = current.view.graph;
      const shown = [...(target.kind === 'node' ? nodes : edges)].find((e) => e.id === target.id);
      const result = plan(labelOperation(target, shown?.label ?? ''));
      if (result.ok) setNotice(null);
      else refuse(result.reason);
      return result.ok;
    },
    [current, plan, refuse],
  );
  /** 書き換えたら `true`。できなければ理由を出す。 */
  const run = useCallback(
    (op: GraphOperation): boolean => {
      const result = plan(op);
      if (!result.ok) {
        refuse(result.reason);
        return false;
      }
      if (result.edits.length > 0 && editor.current) {
        editor.current.apply(result.edits);
        update(editor.current.getSource());
      }
      return true;
    },
    [plan, refuse, update],
  );
  const editLabel = useCallback(
    (target: LabelTarget, label: string) => {
      run(labelOperation(target, label));
    },
    [run],
  );
  const remove = useCallback(
    (targets: readonly LabelTarget[]) => {
      const idsOf = (kind: LabelTarget['kind']) =>
        targets.filter((t) => t.kind === kind).map((t) => t.id);
      return run({ kind: 'remove', nodeIds: idsOf('node'), edgeIds: idsOf('edge') });
    },
    [run],
  );
  const addNode = (shape: WritableShape): string | null => {
    const nodeId = newNodeId(editor.current?.getSource() ?? '');
    return run({ kind: 'addNode', nodeId, label: NEW_LABEL, shape }) ? nodeId : null;
  };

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
    const { fontFamily } = getComputedStyle(document.body);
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
  useEffect(() => setIsDraftLost(!storeDraft()), [current, storeDraft]);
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
      if (document.activeElement instanceof HTMLTextAreaElement) document.activeElement.blur();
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
    window.clearTimeout(timer.current);
    editor.current?.load(text);
    setNotice(null);
    setOpened(next);
    setCurrent({ source: text, view: nextView(null, parser.parse(text)) });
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
      if (!(event.ctrlKey || event.metaKey) || event.altKey || isTyping(event)) return;
      const key = event.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      // ブラウザの「元に戻す」も編集欄に効くので、二重に戻さない
      event.preventDefault();
      if (isCovered()) return;
      const handle = editor.current;
      const isRedo = key === 'y' || event.shiftKey;
      if (handle && (isRedo ? handle.redo() : handle.undo())) update(handle.getSource());
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [update]);

  const { source, view } = current;
  const { graph, problems, stale } = view;
  const sizes = useMemo(() => measureGraph(graph), [graph]);
  const autoLayout = useMemo(() => layoutEngine.layout(graph, sizes), [graph, sizes, layoutEngine]);
  const messages = [
    ...(notice ? [notice] : []),
    ...(isDraftLost
      ? ['下書きを残せません。再読み込みすると消えるので、ファイルに保存してください']
      : []),
    ...problems.map((p) => {
      const line = source.slice(0, p.range.start).split('\n').length;
      return `${line} 行目: ${p.message}`;
    }),
    ...unsupportedNotes(graph),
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
          onChange={handleChange}
        />
      </section>
      <section aria-label="図" data-stale={stale}>
        <Diagram
          graph={graph}
          sizes={sizes}
          autoLayout={autoLayout}
          canEditLabel={canEditLabel}
          onEditLabel={editLabel}
          onAdd={addNode}
          onMove={(nodeId, to) => run({ kind: 'moveNode', nodeId, to })}
          onResetPositions={() => run({ kind: 'resetPositions' })}
          onRemove={remove}
          onExport={exportImage}
          onPreview={openPreview}
          onConnect={(from, to) => run({ kind: 'connect', from, to })}
        />
      </section>
      {preview && (
        <Preview
          diagram={preview}
          onExport={(format) => saveAs(preview, format, `${imageName()}-mermaid`)}
          onClose={() => setPreview(null)}
        />
      )}
      <footer role="status">
        {messages.map((m) => (
          <p key={m}>{m}</p>
        ))}
      </footer>
    </main>
  );
}
