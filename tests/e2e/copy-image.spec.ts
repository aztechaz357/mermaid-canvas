import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { editor, node, source, write } from './helpers.ts';

const SOURCE =
  'flowchart TD\n  P[甲] -->|はい| Q{乙}\n  P@{ x: 100, y: 50 }\n  Q@{ x: 700, y: 400 }';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const status = (page: Page) => page.getByRole('status');

/** 渡された画像の入れ物。`fail` があれば、その名前の誤りで断る */
type Clip = { copied: string[]; fail?: string };
declare global {
  interface Window {
    clip: Clip;
  }
}

/**
 * クリップボードに渡す直前で受け取る。本物を使うと、同時に動くほかのテストや、動かす人のコピーした物と
 * 取り合う。本物に入ることは ST-VSCODE-62 が確かめる
 */
async function open(page: Page, clip: Partial<Clip> = {}) {
  await page.addInitScript((initial) => {
    window.clip = { copied: [], ...initial };
    Clipboard.prototype.write = async (items) => {
      if (window.clip.fail) throw new DOMException('refused', window.clip.fail);
      for (const item of items) {
        const bytes = new Uint8Array(await (await item.getType('image/png')).arrayBuffer());
        window.clip.copied.push(btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')));
      }
    };
  }, clip);
  await page.goto('/');
  await write(page, SOURCE);
  await expect(node(page, 'Q')).toBeVisible();
}
const copied = (page: Page) => page.evaluate(() => window.clip.copied);
async function exportPng(page: Page) {
  const downloading = page.waitForEvent('download');
  await button(page, 'PNG で書き出す').click();
  return (await readFile(await (await downloading).path())).toString('base64');
}

// @verifies SPEC-EXPORT-009
test('ST-COPY-01 PNG の書き出しと同じ画像を、ファイルに保存せずにコピーし、知らせる', async ({
  page,
}) => {
  await open(page);
  const png = await exportPng(page);
  let downloads = 0;
  page.on('download', () => downloads++);
  // 拡大も選択も、画像には入らない
  await page.getByRole('button', { name: 'Zoom In' }).click();
  await node(page, 'Q').click();
  await button(page, '画像をコピー').click();
  await expect(status(page)).toContainText('画像をコピーしました');
  expect(await copied(page)).toEqual([png]);
  expect(downloads).toBe(0);
  expect(await source(page)).toBe(SOURCE);
  // 次に図を変えると、知らせは消える
  await page.keyboard.press('Delete');
  await expect(node(page, 'Q')).toHaveCount(0);
  await expect(status(page)).not.toContainText('コピーしました');
});

// @verifies SPEC-EXPORT-009
test('ST-COPY-02 入力した直後でも今の図をコピーし、ほかの図種でも使える', async ({ page }) => {
  await open(page);
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.insertText('\n  Q --> 追加');
  await button(page, '画像をコピー').click();
  await expect(status(page)).toContainText('画像をコピーしました');
  expect(await copied(page)).toEqual([await exportPng(page)]);

  await write(page, 'sequenceDiagram\n  A->>B: こんにちは');
  await expect(node(page, 'Q')).toHaveCount(0);
  await button(page, '画像をコピー').click();
  await expect.poll(async () => (await copied(page)).length).toBe(2);
  expect((await copied(page))[1]).toBe(await exportPng(page));
});

// @verifies SPEC-EXPORT-010
test('ST-COPY-03 許可がない・使えない・渡せないときは、理由と PNG の保存を案内する', async ({
  page,
}) => {
  await open(page, { fail: 'NotAllowedError' });
  await button(page, '画像をコピー').click();
  await expect(status(page)).toContainText('許可されていません');
  await expect(status(page)).toContainText('↓ PNG');

  await page.evaluate(() => {
    window.clip.fail = 'DataError';
  });
  await button(page, '画像をコピー').click();
  await expect(status(page)).toContainText('コピーできませんでした');
  await expect(status(page)).toContainText('↓ PNG');

  await page.evaluate(() => Reflect.deleteProperty(window, 'ClipboardItem'));
  await button(page, '画像をコピー').click();
  await expect(status(page)).toContainText('対応していません');
  await expect(status(page)).toContainText('↓ PNG');
  expect(await copied(page)).toEqual([]);
  // 案内のとおり、PNG は保存できる
  expect(await exportPng(page)).not.toBe('');
});

// @verifies SPEC-EXPORT-010
test('ST-COPY-04 誤りのある本文・空の図・作れない画像は、コピーせずに理由を出す', async ({
  page,
}) => {
  await open(page);
  await write(page, `${SOURCE}\n  Z[`);
  await button(page, '画像をコピー').click();
  await expect(status(page)).toContainText('先に本文の誤り');
  await write(page, 'flowchart TD');
  await button(page, '画像をコピー').click();
  await expect(status(page)).toContainText('図に何もない');

  await write(page, SOURCE);
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.toBlob = (done) => done(null);
  });
  await button(page, '画像をコピー').click();
  await expect(status(page)).toContainText('画像を作れませんでした');
  expect(await copied(page)).toEqual([]);
});
