import * as vscode from 'vscode';
import {
  type HostDocument,
  hostEnd,
  positionOf,
  type ToHost,
} from '../application/document-link.ts';
import { type ImageFile, imageFileName } from '../application/image-file.ts';
import { languageOf, say, text } from '../domain/text.ts';
import { watchProblems } from './problems.ts';

const VIEW_TYPE = 'mermaidCanvas.diagram';
/** VS Code の表示言語 */
const language = languageOf(vscode.env.language);
/** VS Code のふつうのエディタ */
const CODE = 'default';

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

/** VS Code の文書。1 つの文書の改行は 1 種類なので、`\n` にそろえても行と桁は変わらない。 */
function hostDocument(document: vscode.TextDocument): HostDocument {
  const getText = () => document.getText().replaceAll('\r\n', '\n');
  return {
    getText,
    async replace(edits) {
      const text = getText();
      const toPosition = (offset: number) => {
        const { line, character } = positionOf(text, offset);
        return new vscode.Position(line, character);
      };
      const change = new vscode.WorkspaceEdit();
      change.set(
        document.uri,
        edits.map(({ range, insert }) =>
          vscode.TextEdit.replace(
            new vscode.Range(toPosition(range.start), toPosition(range.end)),
            insert,
          ),
        ),
      );
      return vscode.workspace.applyEdit(change);
    },
    async save() {
      await document.save();
    },
    saveImage: (image) => saveImage(document, image),
    // 図の画面にフォーカスがあるので、その文書の履歴に効く
    async undo() {
      await vscode.commands.executeCommand('undo');
    },
    async redo() {
      await vscode.commands.executeCommand('redo');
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
/** 利用者が開いたコードの右に、図も開く。図を閉じた後は、コードを開き直すまで開かない。 */
async function openDiagramOf(tab: vscode.Tab) {
  const content = contentOf(tab);
  if (content?.viewType !== CODE || !/\.(mmd|mermaid)$/i.test(content.uri.path)) return;
  // 過去の版など、書き換えられないものは、比べるために開くことが多い
  if (vscode.workspace.fs.isWritableFileSystem(content.uri.scheme) === false) return;
  const settings = vscode.workspace.getConfiguration('mermaidCanvas', content.uri);
  if (settings.get('openAutomatically')) await openBeside(content.uri, VIEW_TYPE, tab.group, true);
}

export function activate(context: vscode.ExtensionContext): void {
  const { tabGroups } = vscode.window;
  const dist = vscode.Uri.joinPath(context.extensionUri, 'dist');
  const opener = (viewType: string) => async (uri?: vscode.Uri) => {
    const tab = tabGroups.activeTabGroup.activeTab;
    const target = uri ?? (tab && contentOf(tab)?.uri);
    if (target) await openBeside(target, viewType, tabGroups.activeTabGroup, false);
  };

  // 最初の .mmd を開いたときに動き始めるので、そのタブはすでに開いている
  const first = tabGroups.activeTabGroup.activeTab;
  if (first) void openDiagramOf(first);
  context.subscriptions.push(
    watchProblems(language),
    tabGroups.onDidChangeTabs(({ opened }) => {
      for (const tab of opened) void openDiagramOf(tab);
    }),
    vscode.commands.registerCommand('mermaidCanvas.openDiagram', opener(VIEW_TYPE)),
    vscode.commands.registerCommand('mermaidCanvas.openCode', opener(CODE)),
    // @trace SPEC-VSC-013
    vscode.window.registerCustomEditorProvider(VIEW_TYPE, {
      resolveCustomTextEditor(document, panel) {
        const { webview } = panel;
        // コードのタブと同じ名前では、どちらが図か分からない
        const name = document.uri.path.split('/').at(-1);
        panel.title = say(text(`Diagram Editor: ${name}`, `図エディタ: ${name}`), language);
        webview.options = { enableScripts: true, localResourceRoots: [dist] };
        const host = hostEnd(hostDocument(document), (message) => {
          void webview.postMessage(message);
        });
        const listeners = [
          webview.onDidReceiveMessage((message: ToHost) => host.receive(message)),
          vscode.workspace.onDidChangeTextDocument((event) => {
            if (event.document === document && event.contentChanges.length > 0) host.changed();
          }),
        ];
        panel.onDidDispose(() => {
          for (const listener of listeners) listener.dispose();
        });
        webview.html = pageOf(webview, dist);
      },
    }),
  );
}
