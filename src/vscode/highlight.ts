import * as vscode from 'vscode';

/** 図で選んだものの色（`app.css` の `--selected`）と同じ */
const COLOR = '#e07a1f';

// @trace SPEC-VSC-018 SPEC-VIEW-022
/** 図で選んだものを書いた所を、コードの側で強調する。カーソルは動かさない。 */
export function codeHighlighter() {
  const mark = vscode.window.createTextEditorDecorationType({
    light: { backgroundColor: `${COLOR}4d` },
    dark: { backgroundColor: `${COLOR}66` },
    overviewRulerColor: COLOR,
    overviewRulerLane: vscode.OverviewRulerLane.Center,
    rangeBehavior: vscode.DecorationRangeBehavior.ClosedClosed,
  });
  /** 文書ごとの強調と、付けたときの版 */
  const shown = new Map<string, { ranges: readonly vscode.Range[]; version: number }>();
  const editorsOf = (document: vscode.TextDocument) =>
    vscode.window.visibleTextEditors.filter((editor) => editor.document === document);
  // 隠れていたコードをもう一度出すと、強調は消えている
  const listener = vscode.window.onDidChangeVisibleTextEditors((editors) => {
    for (const editor of editors) {
      const known = shown.get(editor.document.uri.toString());
      if (known?.version === editor.document.version) editor.setDecorations(mark, known.ranges);
    }
  });
  return {
    show(document: vscode.TextDocument, ranges: readonly vscode.Range[], reveals: boolean) {
      const key = document.uri.toString();
      if (ranges.length === 0) shown.delete(key);
      else shown.set(key, { ranges, version: document.version });
      const [first] = ranges;
      for (const editor of editorsOf(document)) {
        editor.setDecorations(mark, ranges);
        if (first && reveals)
          editor.revealRange(first, vscode.TextEditorRevealType.InCenterIfOutsideViewport);
      }
    },
    dispose() {
      listener.dispose();
      mark.dispose();
    },
  };
}
