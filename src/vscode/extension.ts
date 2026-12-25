import * as vscode from 'vscode';
import {
  type HostDocument,
  hostEnd,
  isMovedInCode,
  offsetOf,
  positionOf,
  type ToHost,
} from '../application/document-link.ts';
import { type ImageFile, imageFileName } from '../application/image-file.ts';
import { type LineChange, mermaidBlocks } from '../application/markdown-block.ts';
import { blockDocument } from '../application/markdown-link.ts';
import type { Range } from '../domain/graph.ts';
import { languageOf, say, text } from '../domain/text.ts';
import { codeHighlighter } from './highlight.ts';
import { watchProblems } from './problems.ts';

const VIEW_TYPE = 'mermaidCanvas.diagram';
/** VS Code の表示言語 */
const language = languageOf(vscode.env.language);
/** VS Code のふつうのエディタ */
const CODE = 'default';
/** Markdown の、mermaid のブロックを開くコマンド */
const OPEN_BLOCK = 'mermaidCanvas.openBlock';

const isMarkdown = ({ languageId }: vscode.TextDocument) => languageId === 'markdown';

/** 本文の変化を、後ろのものから順に、行の変化にする。 */
const lineChanges = (changes: readonly vscode.TextDocumentContentChangeEvent[]): LineChange[] =>
  [...changes]
    .sort((a, b) => b.range.start.compareTo(a.range.start))
    .map(({ range, text: inserted }) => ({
      startLine: range.start.line,
      endLine: range.end.line,
      lines: inserted.split('\n').length - 1,
    }));

/** 「図エディタで開く」を押さずに開いたときは、はじめのブロックを出す。 */
const firstBlock = (document: vscode.TextDocument) =>
  mermaidBlocks(document.getText().replaceAll('\r\n', '\n'))[0]?.openLine ?? 0;

// @trace SPEC-VSC-014
/** Markdown の mermaid のブロックの上に、「図エディタで開く」を出す。 */
const blockLenses: vscode.CodeLensProvider = {
  provideCodeLenses(document) {
    const title = say(text('Open in Diagram Editor', '図エディタで開く'), language);
    return mermaidBlocks(document.getText().replaceAll('\r\n', '\n')).map(
      ({ openLine }) =>
        new vscode.CodeLens(new vscode.Range(openLine, 0, openLine, 0), {
          title,
          command: OPEN_BLOCK,
          arguments: [document.uri, openLine],
        }),
    );
  },
};

// @trace SPEC-VSC-009 SPEC-VSC-010
/** 保存先を選んでもらって、画像を置く。はじめは、図と同じフォルダを出す。 */
async function saveImage({ uri, isUntitled }: vscode.TextDocument, image: ImageFile) {
  const { workspace, window, Uri } = vscode;
  const folder = isUntitled ? workspace.workspaceFolders?.[0]?.uri : Uri.joinPath(uri, '..');
  const name = imageFileName(uri.path.split('/').at(-1) ?? null, image);
  const target = await window.showSaveDialog({
    ...(folder ? { defaultUri: Uri.joinPath(folder, name) } : {}),
    filters: { [image.format.toUpperCase()]: [image.format] },
  });
  if (!target) return;
  try {
    await workspace.fs.writeFile(target, image.data);
    const saved = target.path.split('/').at(-1);
    window.setStatusBarMessage(
      say(text(`Saved ${saved}`, `${saved} を保存しました`), language),
      5000,
    );
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    await window.showErrorMessage(
      say(
        text(`Could not save the image: ${reason}`, `画像を保存できませんでした: ${reason}`),
        language,
      ),
    );
  }
}

/** 使用中の列が替わるのを待つ長さ。替わらないときに、後の操作まで止めないため */
const ACTIVATE_TIMEOUT_MS = 1000;

/**
 * 図の列を使用中にする。入力先がコードと図の間をすばやく行き来すると、キーは図に届くのに、
 * コードの列が使用中のまま残ることがある。
 */
async function activatePanel(panel: vscode.WebviewPanel): Promise<void> {
  if (panel.active) return;
  await new Promise<void>((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      listener.dispose();
      resolve();
    };
    const timer = setTimeout(finish, ACTIVATE_TIMEOUT_MS);
    const listener = panel.onDidChangeViewState(() => {
      if (panel.active) finish();
    });
    panel.reveal(panel.viewColumn);
  });
}

/** VS Code の文書。1 つの文書の改行は 1 種類なので、`\n` にそろえても行と桁は変わらない。 */
function hostDocument(
  document: vscode.TextDocument,
  panel: vscode.WebviewPanel,
  highlighter: ReturnType<typeof codeHighlighter>,
): HostDocument & { readonly isWriting: () => boolean } {
  const getText = () => document.getText().replaceAll('\r\n', '\n');
  /** 本文の範囲を、行と桁にする関数を作る。 */
  const rangeMaker = () => {
    const text = getText();
    const toPosition = (offset: number) => {
      const { line, character } = positionOf(text, offset);
      return new vscode.Position(line, character);
    };
    return ({ start, end }: Range) => new vscode.Range(toPosition(start), toPosition(end));
  };
  let writing = 0;
  const write = async <T>(change: () => Thenable<T>): Promise<T> => {
    writing++;
    try {
      return await change();
    } finally {
      writing--;
    }
  };
  return {
    getText,
    /** 図からの書き換えの途中か。カーソルが動いた知らせは、書き換えの終わりより先に届く */
    isWriting: () => writing > 0,
    async replace(edits) {
      const toRange = rangeMaker();
      const change = new vscode.WorkspaceEdit();
      change.set(
        document.uri,
        edits.map(({ range, insert }) => vscode.TextEdit.replace(toRange(range), insert)),
      );
      return write(() => vscode.workspace.applyEdit(change));
    },
    highlight(ranges, reveals) {
      highlighter.show(document, ranges.map(rangeMaker()), reveals);
    },
    async save() {
      await document.save();
    },
    saveImage: (image) => saveImage(document, image),
    // @trace SPEC-VSC-006
    // 図の列が使用中のときだけ、文書の履歴に効く。ほかの列なら、画面の中の文字の履歴に使われてしまう
    async undo() {
      await activatePanel(panel);
      await write(() => vscode.commands.executeCommand('undo'));
    },
    async redo() {
      await activatePanel(panel);
      await write(() => vscode.commands.executeCommand('redo'));
    },
  };
}

function pageOf(webview: vscode.Webview, dist: vscode.Uri): string {
  const uriOf = (file: string) => webview.asWebviewUri(vscode.Uri.joinPath(dist, file));
  const policy = [
    "default-src 'none'",
    `script-src ${webview.cspSource}`,
    // React Flow が、要素ごとの位置を style で指定する
    `style-src ${webview.cspSource} 'unsafe-inline'`,
    `img-src ${webview.cspSource} data: blob:`,
  ].join('; ');
  return `<!doctype html>
<html lang="${language}">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="${policy}" />
    <link rel="stylesheet" href="${uriOf('view.css')}" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="${uriOf('view.js')}"></script>
  </body>
</html>`;
}

/** コードか図のタブなら、その種類とファイル。 */
function contentOf({ input }: vscode.Tab): { viewType: string; uri: vscode.Uri } | null {
  if (input instanceof vscode.TabInputText) return { viewType: CODE, uri: input.uri };
  if (input instanceof vscode.TabInputCustom) return { viewType: input.viewType, uri: input.uri };
  return null;
}

/** 開く列。同じものを開いている列、図ならほかの図がある列の順に選び、なければ `from` の右隣。 */
function columnFor(uri: vscode.Uri, viewType: string, from: vscode.TabGroup): vscode.ViewColumn {
  const { all } = vscode.window.tabGroups;
  const find = (isWanted: (content: ReturnType<typeof contentOf>) => boolean) =>
    all.find(({ tabs }) => tabs.some((tab) => isWanted(contentOf(tab))));
  const same = find((c) => c?.viewType === viewType && c.uri.toString() === uri.toString());
  if (same) return same.viewColumn;
  const others = viewType === VIEW_TYPE ? find((c) => c?.viewType === viewType) : undefined;
  const isFree = others && others.viewColumn !== from.viewColumn;
  return isFree ? others.viewColumn : from.viewColumn + 1;
}

// @trace SPEC-VSC-001 SPEC-VSC-002
async function openBeside(
  uri: vscode.Uri,
  viewType: string,
  from: vscode.TabGroup,
  preserveFocus: boolean,
) {
  const { executeCommand } = vscode.commands;
  const open = (viewColumn: vscode.ViewColumn, keepsFocus: boolean) =>
    executeCommand('vscode.openWith', uri, viewType, { viewColumn, preserveFocus: keepsFocus });
  const { tabGroups } = vscode.window;
  const column = columnFor(uri, viewType, from);
  // 図のために列を増やすときは、ほかのファイルを開かせないように固定する
  const isNewColumn =
    viewType === VIEW_TYPE && !tabGroups.all.some((group) => group.viewColumn === column);
  if (!isNewColumn) {
    await open(column, preserveFocus);
  } else if (!preserveFocus) {
    await open(column, false);
    await executeCommand('workbench.action.lockEditorGroup');
  } else if (tabGroups.activeTabGroup.viewColumn !== from.viewColumn) {
    // 固定できるのは使っている列だけ。ほかの列を使っているなら、そちらの邪魔をしない
    await open(column, true);
  } else {
    // 図の画面は、読み込みが終わったときにもカーソルを取ることがあり、コードに戻せなくなる。
    // 先に空の列を固定し、コードに戻ってから開いて、図の画面には一度もカーソルを渡さない
    await executeCommand('workbench.action.newGroupRight');
    await executeCommand('workbench.action.lockEditorGroup');
    await executeCommand('workbench.action.focusLeftGroup');
    await open(column, true);
    // 空の列に開くと、カーソルを渡さなくても、その列が使用中になる
    if (tabGroups.activeTabGroup.viewColumn === column) {
      await executeCommand('workbench.action.focusLeftGroup');
    }
  }
}

// @trace SPEC-VSC-001 SPEC-VSC-002 SPEC-VSC-003
/** 利用者が見ているコードの右に、図も出す。 */
async function openDiagramOf(tab: vscode.Tab) {
  const content = contentOf(tab);
  if (content?.viewType !== CODE || !/\.(mmd|mermaid)$/i.test(content.uri.path)) return;
  const { uri } = content;
  // 利用者が図を同じ列に置いたなら、コードを隠さない
  const isDiagram = (other: vscode.Tab) => {
    const shown = contentOf(other);
    return shown?.viewType === VIEW_TYPE && shown.uri.toString() === uri.toString();
  };
  if (tab.group.tabs.some(isDiagram)) return;
  // 過去の版など、書き換えられないものは、比べるために開くことが多い
  if (vscode.workspace.fs.isWritableFileSystem(content.uri.scheme) === false) return;
  const settings = vscode.workspace.getConfiguration('mermaidCanvas', content.uri);
  if (settings.get('openAutomatically')) await openBeside(content.uri, VIEW_TYPE, tab.group, true);
}

/**
 * 列ごとの、前に出ているタブを覚え、替わったタブだけを返す関数を作る。
 * タブの変化は、未保存の印が付いたときなどにも届くため。
 */
function frontWatcher() {
  const fronts = () =>
    new Map(
      vscode.window.tabGroups.all.flatMap(({ viewColumn, activeTab }) => {
        const content = activeTab && contentOf(activeTab);
        if (!activeTab || !content) return [];
        return [[`${viewColumn} ${content.viewType} ${content.uri}`, activeTab] as const];
      }),
    );
  let known = fronts();
  return () => {
    const now = fronts();
    const switched = [...now].filter(([key]) => !known.has(key)).map(([, tab]) => tab);
    known = now;
    return switched;
  };
}

export function activate(context: vscode.ExtensionContext): void {
  const { tabGroups } = vscode.window;
  /** Markdown の文書ごとの、開くブロックの行と、開いている図 */
  const chosen = new Map<string, number>();
  const shown = new Map<string, (line: number) => void>();
  const openBlock = async (uri: vscode.Uri, line: number) => {
    chosen.set(uri.toString(), line);
    shown.get(uri.toString())?.(line);
    await openBeside(uri, VIEW_TYPE, tabGroups.activeTabGroup, false);
  };
  const dist = vscode.Uri.joinPath(context.extensionUri, 'dist');
  const opener = (viewType: string) => async (uri?: vscode.Uri) => {
    const tab = tabGroups.activeTabGroup.activeTab;
    const target = uri ?? (tab && contentOf(tab)?.uri);
    if (target) await openBeside(target, viewType, tabGroups.activeTabGroup, false);
  };

  // 最初の .mmd を開いたときに動き始めるので、そのタブはすでに開いている
  const first = tabGroups.activeTabGroup.activeTab;
  if (first) void openDiagramOf(first);
  const switchedTabs = frontWatcher();
  const highlighter = codeHighlighter();
  context.subscriptions.push(
    watchProblems(language),
    highlighter,
    tabGroups.onDidChangeTabs(({ opened }) => {
      // 図を閉じただけでは、コードのタブは替わらないので、開き直さない
      for (const tab of new Set([...opened, ...switchedTabs()])) void openDiagramOf(tab);
    }),
    vscode.commands.registerCommand('mermaidCanvas.openDiagram', opener(VIEW_TYPE)),
    vscode.commands.registerCommand('mermaidCanvas.openCode', opener(CODE)),
    vscode.commands.registerCommand(OPEN_BLOCK, openBlock),
    vscode.languages.registerCodeLensProvider({ language: 'markdown' }, blockLenses),
    // @trace SPEC-VSC-013
    vscode.window.registerCustomEditorProvider(VIEW_TYPE, {
      resolveCustomTextEditor(document, panel) {
        const { webview } = panel;
        // コードのタブと同じ名前では、どちらが図か分からない
        const name = document.uri.path.split('/').at(-1);
        panel.title = say(text(`Diagram Editor: ${name}`, `図エディタ: ${name}`), language);
        webview.options = { enableScripts: true, localResourceRoots: [dist] };
        const key = document.uri.toString();
        const whole = hostDocument(document, panel, highlighter);
        // Markdown なら、選んだ 1 つのブロックだけを図にする
        const block = isMarkdown(document)
          ? blockDocument(whole, chosen.get(key) ?? firstBlock(document), (reason) => {
              void vscode.window.showWarningMessage(say(reason, language));
            })
          : null;
        const host = hostEnd(block?.document ?? whole, (message) => {
          void webview.postMessage(message);
        });
        if (block)
          shown.set(key, (line) => {
            block.show(line);
            host.changed();
          });
        const listeners = [
          webview.onDidReceiveMessage((message: ToHost) => host.receive(message)),
          vscode.workspace.onDidChangeTextDocument((event) => {
            if (event.document !== document || event.contentChanges.length === 0) return;
            block?.changed(lineChanges(event.contentChanges));
            host.changed();
          }),
          // @trace SPEC-VSC-019
          vscode.window.onDidChangeTextEditorSelection(({ textEditor, selections, kind }) => {
            if (textEditor.document !== document) return;
            // 図からの書き換えでもカーソルは動く。利用者がコードで動かしたときだけ伝える
            const byHand =
              kind === vscode.TextEditorSelectionChangeKind.Mouse ||
              kind === vscode.TextEditorSelectionChangeKind.Keyboard;
            const inCode = !panel.active && vscode.window.activeTextEditor === textEditor;
            if (!isMovedInCode({ byHand, inCode, isWriting: whole.isWriting() })) return;
            const [cursor] = selections;
            if (!cursor) return;
            const offset = offsetOf(whole.getText(), cursor.active);
            host.cursor(block ? block.innerOffset(offset) : offset);
          }),
        ];
        panel.onDidDispose(() => {
          if (block) shown.delete(key);
          whole.highlight([], false);
          for (const listener of listeners) listener.dispose();
        });
        webview.html = pageOf(webview, dist);
      },
    }),
  );
}
