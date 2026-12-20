/** 使い方: `npm run images`。Marketplace の説明に使う画像とアイコンを、今の画面から作り直す。 */
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { test } from './fixtures.ts';

const EXAMPLES = [
  {
    displayLanguage: 'en',
    button: 'Add a rectangle node',
    file: 'vscode.png',
    content:
      'flowchart TD\n  %% Change the code or the diagram\n  A[Receive order] --> B{In stock?}\n  B -->|Yes| C(Ship)\n  B -->|No| D(Reorder)\n  D --> B\n  C --> E[Done]\n',
  },
  {
    displayLanguage: 'ja',
    button: '四角のノードを足す',
    file: 'vscode.ja.png',
    content:
      'flowchart TD\n  %% コードと図のどちらからでも直せます\n  A[注文を受ける] --> B{在庫はある?}\n  B -->|はい| C(発送する)\n  B -->|いいえ| D(取り寄せる)\n  D --> B\n  C --> E[完了]\n',
  },
];

for (const { displayLanguage, button, file, content } of EXAMPLES) {
  test.describe(displayLanguage, () => {
    test.use({
      content,
      displayLanguage,
      settings: {
        'workbench.colorTheme': 'Default Light Modern',
        'workbench.activityBar.location': 'hidden',
        'workbench.sideBar.location': 'right',
        'workbench.secondarySideBar.defaultVisibility': 'hidden',
        'chat.disableAIFeatures': true,
        'window.commandCenter': false,
        'editor.minimap.enabled': false,
      },
    });
    test(`画面 ${file}`, async ({ vscode }) => {
      const { page, diagram } = vscode;
      await vscode.waitForDiagram(button);
      await page.keyboard.press('Control+B');
      await diagram.locator('.react-flow__node[data-id="B"]').click();
      // 列の幅が変わった後の図の位置を、全体が見えるように直す
      await diagram.locator('.react-flow__controls-fitview').click();
      await page.waitForTimeout(400);
      // 図の上端がボタンに重ならない大きさにする
      await diagram.locator('.react-flow__controls-zoomout').click();
      await page.waitForTimeout(800);
      await page.locator('.part.editor').screenshot({ path: `docs/images/${file}` });
    });
  });
}

// biome-ignore lint/correctness/noEmptyPattern: Playwright は、最初の引数に分割代入を求める
test('アイコン', async ({}) => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 256, height: 256 } });
  await page.goto(pathToFileURL(resolve('docs/images/icon.svg')).href);
  await page.screenshot({ path: 'extension/icon.png', omitBackground: true });
  await browser.close();
});
