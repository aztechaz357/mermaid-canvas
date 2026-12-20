import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DiagramParser } from '../application/diagram-parser.ts';
import { nextView, unsupportedNotes } from '../application/diagram-view.ts';
import type { LayoutEngine } from '../application/layout-engine.ts';
import './app.css';
import { CodeEditor } from './CodeEditor.tsx';
import { Diagram } from './Diagram.tsx';
import { measureGraph } from './measure.ts';

/** 入力がこの時間止まったら、図を作り直す。配置は 300 ノードで 0.2 秒ほどかかる。 */
const UPDATE_DELAY_MS = 150;

const EXAMPLE = `flowchart TD
  %% 左のコードを変えると、図が変わります
  A[開始] --> B{問題はある?}
  B -->|はい| C(直す)
  C --> B
  B -->|いいえ| D[完了]
`;

type Props = { readonly parser: DiagramParser; readonly layoutEngine: LayoutEngine };

export function App({ parser, layoutEngine }: Props) {
  const [current, setCurrent] = useState(() => ({
    source: EXAMPLE,
    view: nextView(null, parser.parse(EXAMPLE)),
  }));
  const timer = useRef<number | undefined>(undefined);

  const handleChange = useCallback(
    (source: string) => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        setCurrent((previous) => ({
          source,
          view: nextView(previous.view, parser.parse(source)),
        }));
      }, UPDATE_DELAY_MS);
    },
    [parser],
  );
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const { source, view } = current;
  const { graph, problems, stale } = view;
  const layout = useMemo(
    () => layoutEngine.layout(graph, measureGraph(graph)),
    [graph, layoutEngine],
  );
  const messages = [
    ...problems.map((p) => {
      const line = source.slice(0, p.range.start).split('\n').length;
      return `${line} 行目: ${p.message}`;
    }),
    ...unsupportedNotes(graph),
  ];

  return (
    <main>
      <section aria-label="コード">
        <CodeEditor initialSource={EXAMPLE} problems={problems} onChange={handleChange} />
      </section>
      <section aria-label="図" data-stale={stale}>
        <Diagram graph={graph} layout={layout} />
      </section>
      <footer role="status">
        {messages.map((m) => (
          <p key={m}>{m}</p>
        ))}
      </footer>
    </main>
  );
}
