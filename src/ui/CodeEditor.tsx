import {
  defaultKeymap,
  history,
  historyKeymap,
  isolateHistory,
  redo,
  undo,
} from '@codemirror/commands';
import { type Diagnostic, setDiagnostics } from '@codemirror/lint';
import { EditorState, StateEffect, StateField } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, keymap, lineNumbers } from '@codemirror/view';
import { type Ref, useEffect, useImperativeHandle, useRef } from 'react';
import type { Problem } from '../application/diagram-parser.ts';
import { type Highlight, rangesFor } from '../application/source-document.ts';
import type { Range } from '../domain/graph.ts';
import { text } from '../domain/text.ts';
import type { TextEdit } from '../domain/text-edit.ts';
import { useSay } from './language.ts';

const setHighlight = StateEffect.define<readonly Range[]>();
const highlightMark = Decoration.mark({ class: 'code-highlight' });
/** 強調する範囲。本文が変わると、文字と一緒に動く */
const highlightField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(shown, { changes, effects }) {
    const set = effects.find((e) => e.is(setHighlight));
    if (!set) return shown.map(changes);
    const marks = (set.value as readonly Range[]).map((r) => highlightMark.range(r.start, r.end));
    return Decoration.set(marks, true);
  },
  provide: (field) => EditorView.decorations.from(field),
});

export type CodeEditorHandle = {
  /** 今の本文。`onChange` で知らせる前の変更も含む */
  readonly getSource: () => string;
  /** GUI の操作による書き換え。1 回で元に戻せる */
  readonly apply: (edits: readonly TextEdit[]) => void;
  /** 図で選んだものを書いた所を強調する */
  readonly highlight: (highlight: Highlight) => void;
  /** 図の側から元に戻す。戻すものがなければ `false` */
  readonly undo: () => boolean;
  readonly redo: () => boolean;
  /** 別の図に入れ替える。元に戻す履歴も消す。`onChange` は呼ばない */
  readonly load: (source: string) => void;
};

type Props = {
  readonly ref: Ref<CodeEditorHandle>;
  readonly initialSource: string;
  readonly problems: readonly Problem[];
  /** 日本語入力の変換中は呼ばない */
  readonly onChange: (source: string) => void;
  /** 利用者がカーソルを動かしたか、文字を打った */
  readonly onCursor: (source: string, offset: number) => void;
};

// @trace SPEC-VIEW-021 SPEC-VIEW-023 SPEC-VIEW-005 SPEC-VIEW-012 SPEC-HIST-001
export function CodeEditor({ ref, initialSource, problems, onChange, onCursor }: Props) {
  const parent = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const say = useSay();
  const notify = useRef(onChange);
  notify.current = onChange;
  const notifyCursor = useRef(onCursor);
  notifyCursor.current = onCursor;
  const firstSource = useRef(initialSource);

  const createState = useRef((doc: string) =>
    EditorState.create({
      doc,
      extensions: [
        lineNumbers(),
        highlightField,
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        EditorView.contentAttributes.of({
          'aria-label': say(text('Mermaid source', 'Mermaid の本文')),
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !update.view.composing) {
            notify.current(update.state.doc.toString());
          }
          // 図からの書き換えでもカーソルは動くが、そのときフォーカスは図にある
          const isMoved = update.selectionSet || update.docChanged;
          if (isMoved && update.view.hasFocus && !update.view.composing)
            notifyCursor.current(update.state.doc.toString(), update.state.selection.main.head);
        }),
        EditorView.domEventHandlers({
          // 変換の確定が本文に入ってから知らせる
          compositionend: (_event, v) => {
            setTimeout(() => {
              const source = v.state.doc.toString();
              notify.current(source);
              notifyCursor.current(source, v.state.selection.main.head);
            });
          },
        }),
      ],
    }),
  );

  useImperativeHandle(
    ref,
    () => ({
      getSource: () => view.current?.state.doc.toString() ?? firstSource.current,
      apply: (edits) =>
        view.current?.dispatch({
          changes: edits.map(({ range, insert }) => ({ from: range.start, to: range.end, insert })),
          annotations: isolateHistory.of('full'),
          userEvent: 'input.diagram',
        }),
      highlight: (highlight) => {
        const v = view.current;
        const ranges = v && rangesFor(v.state.doc.toString(), highlight);
        if (!ranges) return;
        const [first] = ranges;
        const effects: StateEffect<unknown>[] = [setHighlight.of(ranges)];
        if (first && highlight.isNew)
          effects.push(EditorView.scrollIntoView(first.start, { y: 'nearest', yMargin: 48 }));
        v.dispatch({ effects });
      },
      undo: () => !!view.current && undo(view.current),
      redo: () => !!view.current && redo(view.current),
      load: (source) => view.current?.setState(createState.current(source)),
    }),
    [],
  );

  useEffect(() => {
    if (!parent.current) return;
    const created = new EditorView({
      parent: parent.current,
      state: createState.current(firstSource.current),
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
