import { expect, type Page, test } from '@playwright/test';
import { edges, editor, node, source, write } from './helpers.ts';

const CRLF = 'flowchart TD\r\n  %% メモ\r\n  A[甲] --> B[乙]\r\n';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const bar = (page: Page) => page.getByRole('toolbar', { name: 'ファイル' });

/** ファイルを選ぶ画面の代わりに、ブラウザの中の本物のファイルを渡す。 */
async function fakePickers(page: Page) {
  await page.addInitScript(() => {
    const pick = async (create: boolean) => {
      const name = sessionStorage.getItem('pick');
      if (!name) throw new DOMException('取りやめ', 'AbortError');
      const root = await navigator.storage.getDirectory();
      return root.getFileHandle(name, { create });
    };
    Object.assign(window, {
      showOpenFilePicker: async () => [await pick(false)],
      showSaveFilePicker: async (options: { suggestedName: string }) => {
        sessionStorage.setItem('suggested', options.suggestedName);
        return pick(true);
      },
    });
  });
}
const choose = (page: Page, name: string) =>
  page.evaluate((n) => sessionStorage.setItem('pick', n), name);

async function put(page: Page, name: string, content: string | number[]) {
  await page.evaluate(
    async ([n, c]) => {
      const root = await navigator.storage.getDirectory();
      const handle = await root.getFileHandle(n, { create: true });
      const out = await handle.createWritable();
      await out.write(typeof c === 'string' ? c : new Uint8Array(c));
      await out.close();
    },
    [name, content] as const,
  );
}

/** 書き込み中のファイルは読めず、失敗する。保存を待つときは `toPass` でやり直す。 */
function read(page: Page, name: string) {
  return page.evaluate(async (n) => {
    const root = await navigator.storage.getDirectory();
    const file = await (await root.getFileHandle(n)).getFile();
    return new TextDecoder('utf-8', { ignoreBOM: true }).decode(await file.arrayBuffer());
  }, name);
}

async function open(page: Page, name: string) {
  await choose(page, name);
  await button(page, '開く').click();
}

/** 操作をして、出てきた確認の画面に答える。画面が出るまで待つ。 */
async function answer(page: Page, how: 'accept' | 'dismiss', action: () => Promise<unknown>) {
  const answered = page.waitForEvent('dialog').then((d) => d[how]());
  await action();
  await answered;
}

test.beforeEach(async ({ page }) => {
  await fakePickers(page);
  await page.goto('/');
  await put(page, 'a.mmd', CRLF);
});

// @verifies SPEC-FILE-001
test('ST-FILE-01 開いて GUI で変え、上書き保存すると、そこだけが変わる', async ({ page }) => {
  await open(page, 'a.mmd');
  await expect(node(page, 'A')).toHaveText('甲');
  await expect(bar(page)).toContainText('a.mmd');
  await expect(bar(page)).not.toContainText('未保存');
  await node(page, 'A').dblclick();
  await page.keyboard.insertText('変更');
  // 編集欄を開いたまま保存しても、入力中の文字が入る
  await page.keyboard.press('ControlOrMeta+S');
  await expect(async () =>
    expect(await read(page, 'a.mmd')).toBe(CRLF.replace('甲', '変更')),
  ).toPass({ timeout: 5000 });
  await expect(bar(page)).not.toContainText('未保存');
});

// @verifies SPEC-FILE-002
test('ST-FILE-02 変えずに保存すると、元と完全に一致する', async ({ page }) => {
  const mixed = '\uFEFFflowchart TD\r\n  A --> B\n  B --> C\r\n\r\n';
  await put(page, 'b.mmd', mixed);
  await open(page, 'b.mmd');
  await expect(node(page, 'C')).toBeVisible();
  await choose(page, 'copy.mmd');
  await button(page, '別名で保存').click();
  await expect(bar(page)).toContainText('copy.mmd');
  expect(await read(page, 'copy.mmd')).toBe(mixed);
  expect(await page.evaluate(() => sessionStorage.getItem('suggested'))).toBe('b.mmd');
});

// @verifies SPEC-FILE-001
test('ST-FILE-03 新しい図は、保存先を選んで保存し、次からは上書きする', async ({ page }) => {
  await button(page, '新規').click();
  expect(await source(page)).toBe('flowchart TD\n');
  await write(page, 'flowchart TD\n  X');
  await expect(bar(page)).toContainText('未保存');
  await choose(page, 'new.mmd');
  await button(page, '保存').click();
  await expect(bar(page)).toContainText('new.mmd');
  expect(await read(page, 'new.mmd')).toBe('flowchart TD\n  X');
  await choose(page, '');
  await write(page, 'flowchart TD\n  Y');
  await button(page, '保存').click();
  await expect(async () => expect(await read(page, 'new.mmd')).toBe('flowchart TD\n  Y')).toPass({
    timeout: 5000,
  });
});

// @verifies SPEC-FILE-004
test('ST-FILE-04 保存していない変更は、確かめてから捨てる', async ({ page }) => {
  await write(page, 'flowchart TD\n  大事');
  await expect(bar(page)).toContainText('未保存');
  await answer(page, 'dismiss', () => open(page, 'a.mmd'));
  await expect.poll(() => source(page)).toContain('大事');
  await answer(page, 'accept', () => button(page, '開く').click());
  await expect(node(page, 'A')).toHaveText('甲');
});

// @verifies SPEC-FILE-004
test('ST-FILE-05 選ぶのをやめても、何も変わらない', async ({ page }) => {
  const before = await source(page);
  await button(page, '開く').click();
  await button(page, '別名で保存').click();
  expect(await source(page)).toBe(before);
  await expect(page.getByRole('status')).toHaveText('');
});

// @verifies SPEC-FILE-005
test('ST-FILE-06 ほかで書き換えられたファイルを、黙って上書きしない', async ({ page }) => {
  await open(page, 'a.mmd');
  await expect(node(page, 'A')).toHaveText('甲');
  await page.waitForTimeout(20);
  await put(page, 'a.mmd', 'flowchart TD\n  ほかの変更');
  await write(page, 'flowchart TD\n  自分の変更');
  await answer(page, 'dismiss', () => button(page, '保存').click());
  await expect(bar(page)).toContainText('未保存');
  expect(await read(page, 'a.mmd')).toContain('ほかの変更');
  await answer(page, 'accept', () => button(page, '保存').click());
  await expect(async () => expect(await read(page, 'a.mmd')).toContain('自分の変更')).toPass({
    timeout: 5000,
  });
});

// @verifies SPEC-FILE-006
test('ST-FILE-07 UTF-8 でないファイルは、壊さないように断る', async ({ page }) => {
  // Shift_JIS の「図」
  await put(page, 'sjis.mmd', [0x90, 0x7d, 0x0a]);
  const before = await source(page);
  await open(page, 'sjis.mmd');
  await expect(page.getByRole('status')).toContainText('UTF-8');
  expect(await source(page)).toBe(before);
});

// @verifies SPEC-FILE-007
test('ST-FILE-08 誤りのあるファイルを開いても、前の図が残らず、Ctrl+Z で前の本文に戻らない', async ({
  page,
}) => {
  await put(page, 'bad.mmd', 'flowchart TD\n  K[新]\n  Z[');
  await expect(node(page, 'D')).toBeVisible();
  await open(page, 'bad.mmd');
  await expect(node(page, 'K')).toBeVisible();
  await expect(node(page, 'D')).toHaveCount(0);
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+Z');
  expect(await source(page)).toContain('K[新]');
});

// @verifies SPEC-FILE-008
test('ST-DRAFT-01 入力した直後に再読み込みしても、本文とファイル名と改行コードが残る', async ({
  page,
}) => {
  await open(page, 'a.mmd');
  await expect(node(page, 'A')).toHaveText('甲');
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.insertText('  B --> 追加');
  await page.reload();
  await expect(node(page, '追加')).toBeVisible();
  await expect(edges(page)).toHaveCount(2);
  await expect(bar(page)).toContainText('a.mmd');
  await expect(bar(page)).toContainText('未保存');
  await choose(page, 'again.mmd');
  await button(page, '保存').click();
  await expect(bar(page)).not.toContainText('未保存');
  expect(await read(page, 'again.mmd')).toBe(`${CRLF}  B --> 追加`);
});

// @verifies SPEC-FILE-008
test('ST-DRAFT-02 壊れた下書きがあっても、起動できる', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('mermaid-canvas:draft', '{"text":1'));
  // 閉じるときの書き込みで直らないように、別のタブで開く
  const other = await page.context().newPage();
  await other.goto('/');
  await expect(node(other, 'A')).toHaveText('開始');
});

// @verifies SPEC-FILE-003
test('ST-FILE-09 ファイルを直接扱えないブラウザでは、ダウンロードで保存する', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { showOpenFilePicker: undefined, showSaveFilePicker: undefined });
  });
  await page.reload();
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    button(page, '開く').click(),
  ]);
  await chooser.setFiles({ name: 'c.mmd', mimeType: 'text/plain', buffer: Buffer.from(CRLF) });
  await expect(node(page, 'A')).toHaveText('甲');
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, '保存').click()]);
  expect(file.suggestedFilename()).toBe('c.mmd');
});
