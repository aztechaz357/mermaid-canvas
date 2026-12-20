import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { type Diagnostic, setDiagnostics } from '@codemirror/lint';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers } from '@codemirror/view';
import { useEffect, useRef } from 'react';
import type { Problem } from '../application/diagram-parser.ts';

type Props = {
  readonly initialSource: string;
  readonly problems: readonly Problem[];
  /** 日本語入力の変換中は呼ばない */
  readonly onChange: (source: string) => void;
};

export function CodeEditor({ initialSource, problems, onChange }: Props) {
  const parent = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const notify = useRef(onChange);
  notify.current = onChange;
  const firstSource = useRef(initialSource);

  useEffect(() => {
    if (!parent.current) return;
    const created = new EditorView({
      parent: parent.current,
      state: EditorState.create({
        doc: firstSource.current,
        extensions: [
          lineNumbers(),
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          EditorView.contentAttributes.of({ 'aria-label': 'Mermaid の本文' }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !update.view.composing) {
              notify.current(update.state.doc.toString());
            }
          }),
          EditorView.domEventHandlers({
            // 変換の確定が本文に入ってから知らせる
            compositionend: (_event, v) => {
              setTimeout(() => notify.current(v.state.doc.toString()));
            },
          }),
        ],
      }),
    });
    view.current = created;
    return () => created.destroy();
  }, []);

  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const limit = v.state.doc.length;
    const diagnostics = problems.map(
      (p): Diagnostic => ({
        from: Math.min(p.range.start, limit),
        to: Math.min(p.range.end, limit),
        severity: p.severity,
        message: p.message,
      }),
    );
    v.dispatch(setDiagnostics(v.state, diagnostics));
  }, [problems]);

  return <div className="code-editor" ref={parent} />;
}
