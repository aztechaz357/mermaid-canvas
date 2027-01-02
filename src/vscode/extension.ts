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
import type { ViewSettings } from '../application/view-settings.ts';
import type { Range } from '../domain/graph.ts';
import { languageOf, say, text } from '../domain/text.ts';
import { codeHighlighter } from './highlight.ts';
import { watchProblems } from './problems.ts';

const VIEW_TYPE = 'canvextMermaid.diagram';
/** VS Code の表示言語 */
const language = languageOf(vscode.env.language);
/** VS Code のふつうのエディタ */
const CODE = 'default';
/** Markdown の、mermaid のブロックを開くコマンド */
const OPEN_BLOCK = 'canvextMermaid.openBlock';

/** 図の見せ方の設定の、VS Code での名前 */
const VIEW_SETTINGS = {
  toCorners: 'canvextMermaid.alignDecisions',
  toFlow: 'canvextMermaid.alignToFlow',
  hasJumps: 'canvextMermaid.lineJumps',
} as const satisfies Record<keyof ViewSettings, string>;

/** 範囲を引いて選んだことがあるかを、VS Code に残すときの名前 */
const RANGE_USED = 'rangeUsed';

/** 図だけを書いたファイルの名前 */
const DIAGRAM_FILE = /\.(mmd|mermaid)$/i;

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

/** 新しい面の、はじめの本文 */
const BLANK = 'flowchart TD\n';
/** コマンドで開いた面。閉じるまで覚えておく */
const newBoards = new WeakSet<vscode.TextDocument>();

/** 図の画面の準備ができるか、準備の前に閉じると終わる */
const viewReady = new WeakMap<vscode.TextDocument, Promise<void>>();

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
      // 面の見出しは、利用者の操作ではないので、元に戻さない
      if (newBoards.has(document) && getText() === '')
        await write(() => vscode.commands.executeCommand('redo'));
    },
    async redo() {
      await activatePanel(panel);
      await write(() => vscode.commands.executeCommand('redo'));
    },
  };
}

// @trace SPEC-VSC-022 SPEC-VSC-024
function viewSettings(uri: vscode.Uri): ViewSettings {
  const config = vscode.workspace.getConfiguration(undefined, uri);
  const isOn = (key: keyof ViewSettings) => config.get(VIEW_SETTINGS[key]) === true;
  return { toCorners: isOn('toCorners'), toFlow: isOn('toFlow'), hasJumps: isOn('hasJumps') };
}

// @trace SPEC-VSC-023 SPEC-VSC-024 SPEC-VSC-026
/** 選び直した設定だけを書き換える。 */
async function saveViewSettings(uri: vscode.Uri, next: ViewSettings) {
  const now = viewSettings(uri);
  for (const key of ['toCorners', 'toFlow', 'hasJumps'] as const)
    if (next[key] !== now[key]) await saveSetting(uri, VIEW_SETTINGS[key], next[key]);
}

/** 今効いている所の設定を書き換える。どこにも書いていなければ、利用者の設定に書く。 */
async function saveSetting(uri: vscode.Uri, name: string, value: boolean) {
  const config = vscode.workspace.getConfiguration(undefined, uri);
  const now = config.inspect(name);
  const { ConfigurationTarget: Target } = vscode;
  const target =
    now?.workspaceFolderValue !== undefined
      ? Target.WorkspaceFolder
      : now?.workspaceValue !== undefined
        ? Target.Workspace
        : Target.Global;
  try {
    await config.update(name, value, target);
  } catch {
    void vscode.window.showWarningMessage(
      say(
        text(
          `Could not change the setting ${name}. Check that settings.json is saved and has no errors`,
          `設定 ${name} を変えられませんでした。settings.json に、保存していない変更や誤りがないか確かめてください`,
        ),
        language,
      ),
    );
  }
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
  if (content?.viewType !== CODE || !DIAGRAM_FILE.test(content.uri.path)) return;
  const { uri } = content;
  // 利用者が図を同じ列に置いたなら、コードを隠さない
  const isDiagram = (other: vscode.Tab) => {
    const shown = contentOf(other);
    return shown?.viewType === VIEW_TYPE && shown.uri.toString() === uri.toString();
  };
  if (tab.group.tabs.some(isDiagram)) return;
  // 過去の版など、書き換えられないものは、比べるために開くことが多い
  if (vscode.workspace.fs.isWritableFileSystem(content.uri.scheme) === false) return;
  const settings = vscode.workspace.getConfiguration('canvextMermaid', content.uri);
  if (settings.get('openAutomatically')) await openBeside(content.uri, VIEW_TYPE, tab.group, true);
}

const isSameTab = (tab: vscode.Tab, uri: vscode.Uri, viewType: string) => {
  const content = contentOf(tab);
  return content?.viewType === viewType && content.uri.toString() === uri.toString();
};

/** 図の画面の準備を待つ長さ。準備ができないときに、コマンドを終わらないままにしないため */
const VIEW_READY_TIMEOUT_MS = 10_000;

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

// @trace SPEC-VSC-020
/** 名前のない新しい文書を、図だけで開く。保存先は、保存するときに選ぶ。 */
async function openNewBoard() {
  const { all, activeTabGroup } = vscode.window.tabGroups;
  const isDiagram = ({ activeTab }: vscode.TabGroup) =>
    !!activeTab && contentOf(activeTab)?.viewType === VIEW_TYPE;
  // 図の列は、並べて開いたコードの図のために空けておく
  const group = isDiagram(activeTabGroup)
    ? (all.find((g) => !isDiagram(g)) ?? activeTabGroup)
    : activeTabGroup;
  // 中身のある文書は、図の画面ができるより先に、VS Code がコードのタブで開くことがある。空のまま開いてから書く
  const document = await vscode.workspace.openTextDocument({ language: 'mermaid' });
  const { uri } = document;
  await vscode.commands.executeCommand('vscode.openWith', uri, VIEW_TYPE, {
    viewColumn: group.viewColumn,
    preview: false,
  });
  newBoards.add(document);
  const start = new vscode.WorkspaceEdit();
  start.insert(uri, new vscode.Position(0, 0), BLANK);
  await vscode.workspace.applyEdit(start);
  // 図の画面は、読み込みの途中でカーソルを失う。その前に移すと、カーソルがどこにもなくなり、キーが効かない
  await Promise.race([viewReady.get(document), wait(VIEW_READY_TIMEOUT_MS)]);
  await vscode.commands.executeCommand('workbench.action.focusActiveEditorGroup');
}

/** 名前のない文書の図 */
type Board = { readonly document: vscode.TextDocument; readonly panel: vscode.WebviewPanel };

/** 置き換わったタブが閉じるのを待つ長さ。閉じないときに、図を開けないままにしないため */
const REPLACE_TIMEOUT_MS = 1000;

/** その列から、名前のない文書のタブがなくなるまで待つ。 */
async function waitReplaced(uri: vscode.Uri, viewColumn: vscode.ViewColumn): Promise<void> {
  const { tabGroups } = vscode.window;
  const isLeft = () =>
    tabGroups.all.some(
      (g) =>
        g.viewColumn === viewColumn &&
        g.tabs.some((t) => isSameTab(t, uri, VIEW_TYPE) || isSameTab(t, uri, CODE)),
    );
  if (!isLeft()) return;
  await new Promise<void>((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      listener.dispose();
      resolve();
    };
    const timer = setTimeout(finish, REPLACE_TIMEOUT_MS);
    const listener = tabGroups.onDidChangeTabs(() => {
      if (!isLeft()) finish();
    });
  });
}

// @trace SPEC-VSC-021
/**
 * 名前のない文書を保存すると、VS Code は、保存したときに使っていたタブを、新しいファイルのコードに置き換える。
 * 図が消えたままにならないよう、コードの隣に開き直す。
 */
function boardKeeper() {
  const boards = new Set<Board>();
  /** 保存したファイルごとの、元の文書と、図を使っていたか */
  const saved = new Map<string, { from: vscode.Uri; wasActive: boolean }>();
  // 保存するときに、行末の空白や最後の改行を整える設定がある
  const inkOf = (document: vscode.TextDocument) => document.getText().replace(/\s+/g, '');
  return {
    add(board: Board) {
      boards.add(board);
      board.panel.onDidDispose(() => boards.delete(board));
    },
    /** 保存した知らせは、元の文書が閉じるより先に届く */
    onSaved(document: vscode.TextDocument) {
      if (document.isUntitled || !DIAGRAM_FILE.test(document.uri.path)) return;
      const same = [...boards].filter((b) => inkOf(b.document) === inkOf(document));
      const board = same.find((b) => b.panel.active) ?? same[0];
      if (!board) return;
      boards.delete(board);
      const { document: from, panel } = board;
      saved.set(document.uri.toString(), { from: from.uri, wasActive: panel.active });
    },
    isReopening: (tab: vscode.Tab) => saved.has(contentOf(tab)?.uri.toString() ?? ''),
    async reopen(tab: vscode.Tab) {
      const content = contentOf(tab);
      const key = content?.uri.toString() ?? '';
      const source = saved.get(key);
      if (!content || content.viewType !== CODE || !source) return;
      const { tabGroups } = vscode.window;
      try {
        await waitReplaced(source.from, tab.group.viewColumn);
        const group = tabGroups.all.find((g) =>
          g.tabs.some((t) => isSameTab(t, content.uri, CODE)),
        );
        if (!group) return;
        await openBeside(content.uri, VIEW_TYPE, group, !source.wasActive);
        const old = tabGroups.all.flatMap((g) =>
          g.tabs.filter((t) => isSameTab(t, source.from, VIEW_TYPE)),
        );
        await tabGroups.close(old, true);
      } finally {
        saved.delete(key);
      }
    },
  };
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
  const boards = boardKeeper();
  context.subscriptions.push(
    watchProblems(language),
    highlighter,
    tabGroups.onDidChangeTabs(({ opened }) => {
      // 図を閉じただけでは、コードのタブは替わらないので、開き直さない
      for (const tab of opened) void boards.reopen(tab);
      for (const tab of new Set([...opened, ...switchedTabs()]))
        if (!boards.isReopening(tab)) void openDiagramOf(tab);
    }),
    vscode.workspace.onDidSaveTextDocument(boards.onSaved),
    vscode.commands.registerCommand('canvextMermaid.openDiagram', opener(VIEW_TYPE)),
    vscode.commands.registerCommand('canvextMermaid.openCode', opener(CODE)),
    vscode.commands.registerCommand('canvextMermaid.newBoard', openNewBoard),
    vscode.commands.registerCommand(OPEN_BLOCK, openBlock),
    vscode.languages.registerCodeLensProvider({ language: 'markdown' }, blockLenses),
    // @trace SPEC-VSC-013
    vscode.window.registerCustomEditorProvider(VIEW_TYPE, {
      resolveCustomTextEditor(document, panel) {
        const { webview } = panel;
        viewReady.set(
          document,
          new Promise((done) => {
            // 図の画面は、準備ができると最初の知らせを送る
            webview.onDidReceiveMessage(() => done());
            panel.onDidDispose(() => done());
          }),
        );
        // コードのタブと同じ名前では、どちらが図か分からない
        const name = document.uri.path.split('/').at(-1);
        panel.title = say(text(`Diagram Editor: ${name}`, `図エディタ: ${name}`), language);
        webview.options = { enableScripts: true, localResourceRoots: [dist] };
        if (document.isUntitled) boards.add({ document, panel });
        const key = document.uri.toString();
        const whole = hostDocument(document, panel, highlighter);
        // Markdown なら、選んだ 1 つのブロックだけを図にする
        const block = isMarkdown(document)
          ? blockDocument(whole, chosen.get(key) ?? firstBlock(document), (reason) => {
              void vscode.window.showWarningMessage(say(reason, language));
            })
          : null;
        const host = hostEnd(
          block?.document ?? whole,
          (message) => {
            void webview.postMessage(message);
          },
          {
            get: () => viewSettings(document.uri),
            set: (settings) => saveViewSettings(document.uri, settings),
          },
          // @trace SPEC-VSC-025
          {
            isUsed: () => context.globalState.get(RANGE_USED) === true,
            markUsed: async () => context.globalState.update(RANGE_USED, true),
          },
        );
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
          vscode.workspace.onDidChangeConfiguration((event) => {
            const names = Object.values(VIEW_SETTINGS);
            if (names.some((name) => event.affectsConfiguration(name, document.uri)))
              host.settingsChanged();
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
