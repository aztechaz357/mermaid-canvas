import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  test as base,
  _electron as electron,
  expect,
  type FrameLocator,
  type Page,
} from '@playwright/test';

const SETTINGS = {
  'workbench.startupEditor': 'none',
  'security.workspace.trust.enabled': false,
  'telemetry.telemetryLevel': 'off',
  'update.mode': 'none',
  'extensions.autoUpdate': false,
  'window.titleBarStyle': 'custom',
  'window.dialogStyle': 'custom',
  // 保存先を選ぶ画面を、OS のものではなく、テストで操作できる VS Code のものにする
  'files.simpleDialog.enable': true,
  'editor.autoClosingBrackets': 'never',
  'editor.acceptSuggestionOnEnter': 'off',
  'editor.quickSuggestions': { other: 'off', comments: 'off', strings: 'off' },
};

export type Workbench = {
  readonly page: Page;
  /** 拡張機能の、図の画面 */
  readonly diagram: FrameLocator;
  /** 利用者の設定のファイルの中身。`change` を渡すと、先に書き換える */
  readonly userSettings: (change?: (now: string) => string) => string;
  /** 保存したファイルの中身そのもの */
  readonly saved: () => string;
  /** 本物のクリップボードにある画像の、幅と高さ */
  readonly clipboardImageSize: () => Promise<string>;
  /** 同じフォルダのファイル。なければ `null` */
  readonly read: (name: string) => Buffer | null;
  /** 図が自動で開き、カーソルがコードに戻るのを待つ。`button` は、その図の画面にあるボタン */
  readonly waitForDiagram: (button?: string) => Promise<void>;
};

type Options = {
  content: string;
  /** 開くファイルの名前 */
  fileName: string;
  settings: Readonly<Record<string, unknown>>;
  /** VS Code の表示言語 */
  displayLanguage: string;
};

/** 言語パックがないと、VS Code は英語に戻る。中身が空のものを登録し、表示言語だけを変える。 */
function addLanguagePack(userDir: string, language: string) {
  const translations = join(userDir, 'translations.json');
  writeFileSync(translations, JSON.stringify({ version: '1.0.0', contents: {} }));
  const pack = {
    hash: 'test',
    label: language,
    extensions: [],
    translations: { vscode: translations },
  };
  writeFileSync(join(userDir, 'languagepacks.json'), JSON.stringify({ [language]: pack }));
}

/**
 * CI では、同時に動くテストの組ごとに、別の仮の画面を使う。同じ画面に 2 つの VS Code を開くと、後から開いた方が
 * カーソルを奪い、もう片方で開いている編集欄が、入力の途中で確定して閉じる
 */
async function openDisplay() {
  // 空いている番号を Xvfb に選ばせ、使えるようになったら 3 番の口から受け取る
  const xvfb = spawn('Xvfb', ['-displayfd', '3', '-screen', '0', '1280x1024x24'], {
    stdio: ['ignore', 'ignore', 'inherit', 'pipe'],
  });
  const ready = xvfb.stdio[3];
  if (!ready) throw new Error('仮の画面の番号を受け取れない');
  // 起動できないときは、once が error を受けて失敗する
  const [number] = await Promise.race([once(ready, 'data'), once(xvfb, 'exit').then(() => [])]);
  if (number === undefined) throw new Error('仮の画面を開けない');
  return { name: `:${String(number).trim()}`, close: () => xvfb.kill() };
}

/** ほかの設定や拡張機能の影響を受けない VS Code を、テストごとに開く。 */
export const test = base.extend<Options & { vscode: Workbench }, { display: string | undefined }>({
  display: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright は、使う値の一覧を分割代入で受け取る
    async ({}, use) => {
      if (process.platform !== 'linux' || !process.env.CI) {
        await use(process.env.DISPLAY);
        return;
      }
      const display = await openDisplay();
      await use(display.name);
      display.close();
    },
    { scope: 'worker' },
  ],
  content: ['flowchart TD\n  %% メモ\n  A[甲] --> B[乙]\n', { option: true }],
  fileName: ['sample.mmd', { option: true }],
  settings: [{}, { option: true }],
  displayLanguage: ['en', { option: true }],
  vscode: async ({ content, fileName, settings, displayLanguage, display }, use) => {
    const root = mkdtempSync(join(tmpdir(), 'mc-'));
    const file = join(root, 'work', fileName);
    mkdirSync(join(root, 'work'));
    mkdirSync(join(root, 'user', 'User'), { recursive: true });
    writeFileSync(file, content);
    writeFileSync(join(root, 'work', 'other.mmd'), 'flowchart TD\n  Z[別の図]\n');
    writeFileSync(
      join(root, 'user', 'User', 'settings.json'),
      JSON.stringify({ ...SETTINGS, ...settings }, null, 2),
    );
    if (displayLanguage !== 'en') addLanguagePack(join(root, 'user'), displayLanguage);
    // VS Code の中から動かすと、この印のせいで画面のない Node.js として起動してしまう
    const { ELECTRON_RUN_AS_NODE: _, ...env } = process.env;
    const app = await electron.launch({
      executablePath: process.env.VSCODE_PATH ?? '',
      env: { ...env, ...(display && { DISPLAY: display }) } as Record<string, string>,
      args: [
        `--extensionDevelopmentPath=${resolve('extension')}`,
        `--user-data-dir=${join(root, 'user')}`,
        `--extensions-dir=${join(root, 'extensions')}`,
        `--locale=${displayLanguage}`,
        '--disable-workspace-trust',
        '--skip-welcome',
        '--skip-release-notes',
        '--no-sandbox',
        '--disable-gpu',
        join(root, 'work'),
        '--goto',
        file,
      ],
    });
    try {
      const page = await app.firstWindow();
      const diagram = page.frameLocator('iframe.webview').frameLocator('iframe');
      await use({
        page,
        diagram,
        saved: () => readFileSync(file, 'utf8'),
        userSettings: (change) => {
          const path = join(root, 'user', 'User', 'settings.json');
          if (change) writeFileSync(path, change(readFileSync(path, 'utf8')));
          return readFileSync(path, 'utf8');
        },
        clipboardImageSize: () =>
          app.evaluate(({ clipboard }) => {
            const { width, height } = clipboard.readImage().getSize();
            return `${width}x${height}`;
          }),
        read: (name) => {
          const path = join(root, 'work', name);
          return existsSync(path) ? readFileSync(path) : null;
        },
        waitForDiagram: async (button = 'Add a rectangle node') => {
          await expect(diagram.getByRole('button', { name: button })).toBeVisible({
            timeout: 30_000,
          });
          // 図の列を固定する間、カーソルは図の側に移る。コードに戻る前に入力すると、反対側に入ってしまう
          await expect(page.locator('.editor-group-container.locked')).toHaveCount(1);
          await expect(page.locator('.editor-group-container').first()).toHaveClass(
            /(^| )active( |$)/,
          );
        },
      });
    } finally {
      await app.close();
      // 閉じた後も、VS Code の子のプログラムが少しの間ファイルをつかんでいることがある。
      // Windows の rmSync は、maxRetries を指定しても、つかまれているとやり直さずに失敗する
      await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }
  },
});

export { expect };

/** 列の幅が変わった後の図を、全体が見える位置に直し、等倍より小さく引いて見せる。 */
export async function showWhole(diagram: FrameLocator) {
  await diagram.locator('.react-flow__controls-fitview').click();
  const viewport = diagram.locator('.react-flow__viewport');
  const zoom = () => viewport.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
  await expect(async () => {
    await viewport.page().waitForTimeout(400);
    if ((await zoom()) <= 1) return;
    await diagram.locator('.react-flow__controls-zoomout').click();
    throw new Error('まだ拡大されている');
  }).toPass({ timeout: 15_000 });
}
