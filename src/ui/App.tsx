import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type DiagramParser, hasErrors } from '../application/diagram-parser.ts';
import { toSvg } from '../application/diagram-svg.ts';
import { nextView, unsupportedNotes } from '../application/diagram-view.ts';
import type { LayoutEngine } from '../application/layout-engine.ts';
import { placeNodes, positionsOf } from '../application/placement.ts';
import {
  type EditPlan,
  type GraphOperation,
  newNodeId,
  planEdit,
  type WritableShape,
} from '../domain/plan-edit.ts';
import { type ImageFormat, saveImage } from './export-image.ts';
import './app.css';
import { CodeEditor, type CodeEditorHandle } from './CodeEditor.tsx';
import { Diagram } from './Diagram.tsx';
import type { LabelTarget } from './label-editing.ts';
import { measureGraph } from './measure.ts';

/** 入力がこの時間止まったら、図を作り直す。配置は 300 ノードで 0.2 秒ほどかかる。 */
const UPDATE_DELAY_MS = 150;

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

type Props = { readonly parser: DiagramParser; readonly layoutEngine: LayoutEngine };

export function App({ parser, layoutEngine }: Props) {
  const [current, setCurrent] = useState(() => ({
    source: EXAMPLE,
    view: nextView(null, parser.parse(EXAMPLE)),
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
      return planEdit(source, outcome.graph, op);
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
  const addNode = (shape: WritableShape): string | null => {
    const nodeId = newNodeId(editor.current?.getSource() ?? '');
    return run({ kind: 'addNode', nodeId, label: NEW_LABEL, shape }) ? nodeId : null;
  };

  const exportImage = async (format: ImageFormat) => {
    const outcome = parser.parse(editor.current?.getSource() ?? '');
    if (hasErrors(outcome)) return refuse('書き出すには、先に本文の誤りを直してください');
    const { graph } = outcome;
    if (graph.nodes.length === 0) return refuse('図に何もないので、書き出せません');
    setNotice(null);
    const sizes = measureGraph(graph);
    const layout = placeNodes(graph, layoutEngine.layout(graph, sizes), positionsOf(graph));
    const { fontFamily } = getComputedStyle(document.body);
    try {
      await saveImage(toSvg(graph, layout, { fontFamily, edgeLabels: sizes.edgeLabels }), format);
    } catch {
      refuse('画像を作れませんでした。図が大きすぎるときは、SVG で書き出してください');
    }
  };

  const { source, view } = current;
  const { graph, problems, stale } = view;
  const sizes = useMemo(() => measureGraph(graph), [graph]);
  const autoLayout = useMemo(() => layoutEngine.layout(graph, sizes), [graph, sizes, layoutEngine]);
  const messages = [
    ...(notice ? [notice] : []),
    ...problems.map((p) => {
      const line = source.slice(0, p.range.start).split('\n').length;
      return `${line} 行目: ${p.message}`;
    }),
    ...unsupportedNotes(graph),
  ];

  return (
    <main>
      <section aria-label="コード">
        <CodeEditor
          ref={editor}
          initialSource={EXAMPLE}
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
          onExport={exportImage}
          onConnect={(from, to) => run({ kind: 'connect', from, to })}
        />
      </section>
      <footer role="status">
        {messages.map((m) => (
          <p key={m}>{m}</p>
        ))}
      </footer>
    </main>
  );
}
