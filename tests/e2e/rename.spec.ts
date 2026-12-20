import { expect, type Page, test } from '@playwright/test';
import { editor, node, source, write } from './helpers.ts';

const field = (page: Page) => page.getByRole('textbox', { name: 'ラベル' });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, 'flowchart TD\n  %% メモ\n  A[開始] --> B{"判断?"}');
  await expect(node(page, 'B')).toHaveText('判断?');
});

// @verifies SPEC-EDIT-001
test('ST-RENAME-01 ダブルクリックして書き換えると、コードのラベルだけが変わる', async ({
  page,
}) => {
  await node(page, 'A').dblclick();
  await expect(field(page)).toHaveValue('開始');
  await expect(field(page)).toBeFocused();
  await field(page).fill('"最初" (1)');
  await field(page).press('Enter');
  await expect(node(page, 'A')).toHaveText('"最初" (1)');
  await expect(field(page)).toHaveCount(0);
  expect(await source(page)).toBe(
    'flowchart TD\n  %% メモ\n  A["#quot;最初#quot; (1)"] --> B{"判断?"}',
  );
});

// @verifies SPEC-EDIT-002
test('ST-RENAME-02 Shift+Enter で改行できる', async ({ page }) => {
  await node(page, 'A').dblclick();
  await field(page).fill('上');
  await field(page).press('Shift+Enter');
  await field(page).pressSequentially('下');
  await field(page).press('Enter');
  expect(await source(page)).toContain('A["上<br>下"]');
});

// @verifies SPEC-EDIT-002
test('ST-RENAME-03 Escape でやめると、何も変わらない', async ({ page }) => {
  const before = await source(page);
  await node(page, 'A').dblclick();
  await field(page).fill('変えない');
  await field(page).press('Escape');
  await expect(field(page)).toHaveCount(0);
  await expect(node(page, 'A')).toHaveText('開始');
  expect(await source(page)).toBe(before);
});

// @verifies SPEC-EDIT-002
test('ST-RENAME-04 ほかの場所を押すと確定する', async ({ page }) => {
  await node(page, 'A').dblclick();
  await field(page).fill('確定');
  await editor(page).click();
  await expect(node(page, 'A')).toHaveText('確定');
  expect(await source(page)).toContain('A[確定]');
});

// @verifies SPEC-EDIT-003
test('ST-RENAME-05 変換中の Enter では確定しない', async ({ page }) => {
  await node(page, 'A').dblclick();
  await field(page).fill('');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'かんじ', selectionStart: 3, selectionEnd: 3 });
  // 変換中の Enter は、ブラウザでは「処理中」のキー（229）として届く
  await cdp.send('Input.dispatchKeyEvent', {
    type: 'rawKeyDown',
    key: 'Enter',
    code: 'Enter',
    windowsVirtualKeyCode: 229,
  });
  await expect(field(page)).toHaveValue('かんじ');
  await cdp.send('Input.insertText', { text: '漢字' });
  await expect(field(page)).toBeVisible();
  await field(page).press('Enter');
  await expect(node(page, 'A')).toHaveText('漢字');
});

// @verifies SPEC-EDIT-012
test('ST-RENAME-06 本文に誤りがある間は、編集できず理由が出る', async ({ page }) => {
  await write(page, 'flowchart TD\n  A[開始 --> B');
  await expect(page.getByRole('region', { name: '図' })).toHaveAttribute('data-stale', 'true');
  await node(page, 'A').dblclick();
  await expect(field(page)).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('先に本文の誤り');
});

// @verifies SPEC-EDIT-013
test('ST-RENAME-07 安全に書き換えられないラベルは、理由が出る', async ({ page }) => {
  await write(page, 'flowchart TD\n  H["<b>太字</b>"]');
  await expect(node(page, 'H')).toBeVisible();
  await node(page, 'H').dblclick();
  await expect(field(page)).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('HTML');
});

// @verifies SPEC-HIST-001
test('ST-RENAME-08 1 回の Ctrl+Z で、書き換える前に戻る', async ({ page }) => {
  const before = await source(page);
  await node(page, 'A').dblclick();
  await field(page).fill('変えた');
  await field(page).press('Enter');
  await expect(node(page, 'A')).toHaveText('変えた');
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+Z');
  await expect(node(page, 'A')).toHaveText('開始');
  expect(await source(page)).toBe(before);
});
