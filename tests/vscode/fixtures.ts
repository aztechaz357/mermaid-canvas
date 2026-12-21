import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
  /** 保存したファイルの中身そのもの */
  readonly saved: () => string;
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

/** ほかの設定や拡張機能の影響を受けない VS Code を、テストごとに開く。 */
export const test = base.extend<Options & { vscode: Workbench }>({
  content: ['flowchart TD\n  %% メモ\n  A[甲] --> B[乙]\n', { option: true }],
  fileName: ['sample.mmd', { option: true }],
  settings: [{}, { option: true }],
  displayLanguage: ['en', { option: true }],
  vscode: async ({ content, fileName, settings, displayLanguage }, use) => {
    const root = mkdtempSync(join(tmpdir(), 'mc-'));
    const file = join(root, 'work', fileName);
    mkdirSync(join(root, 'work'));
    mkdirSync(join(root, 'user', 'User'), { recursive: true });
    writeFileSync(file, content);
    writeFileSync(join(root, 'work', 'other.mmd'), 'flowchart TD\n  Z[別の図]\n');
    writeFileSync(
      join(root, 'user', 'User', 'settings.json'),
      JSON.stringify({ ...SETTINGS, ...settings }),
    );
    if (displayLanguage !== 'en') addLanguagePack(join(root, 'user'), displayLanguage);
    // VS Code の中から動かすと、この印のせいで画面のない Node.js として起動してしまう
    const { ELECTRON_RUN_AS_NODE: _, ...env } = process.env;
    const app = await electron.launch({
      executablePath: process.env.VSCODE_PATH ?? '',
      env: env as Record<string, string>,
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
      rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }
  },
});

export { expect };
