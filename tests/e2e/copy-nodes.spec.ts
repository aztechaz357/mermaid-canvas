import { expect, test } from '@playwright/test';
import { editor, node, settled, source, write } from './helpers.ts';

// @verifies SPEC-EDIT-030
test('ST-DUP-01 選んだノードを貼り付け、一度で取り消してやり直し、複製する', async ({ page }) => {
  await page.goto('/');
  const code = 'flowchart LR\n  A[甲] --> B{乙} --> C\n  %% メモ';
  await write(page, code);
  // はじめの見本の図にも A と B がある。見本にしかない D が消えるまで待ち、古い図を押さない
  await expect(node(page, 'D')).toHaveCount(0);
  await settled(node(page, 'B'));
  await node(page, 'A').click();
  await node(page, 'B').click({ modifiers: ['Shift'] });
  await page.keyboard.press('ControlOrMeta+c');
  await page.keyboard.press('ControlOrMeta+v');
  await expect(node(page, 'N2')).toBeVisible();
  const pasted = await source(page);
  expect(pasted).toContain('N1[甲]');
  expect(pasted).toContain('N2{乙}');
  expect(pasted).toContain('N1 --> N2\n  %% メモ');
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(code);
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect.poll(() => source(page)).toBe(pasted);
  await settled(node(page, 'C'));
  await node(page, 'C').click();
  await page.getByRole('button', { name: '複製', exact: true }).click();
  await expect.poll(() => source(page)).toContain('N3[C]');
  const duplicated = await source(page);
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('ControlOrMeta+c');
  await page.keyboard.insertText('flowchart TD');
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('ControlOrMeta+v');
  await expect.poll(() => source(page)).toBe(duplicated);
});

// @verifies SPEC-EDIT-030
test('ST-DUP-02 未対応の形を含む複製は理由を知らせて本文を保つ', async ({ page }) => {
  await page.goto('/');
  const code = 'flowchart TD\n  A --> B([乙])\n  %% メモ';
  await write(page, code);
  // はじめの見本の図にも A と B がある。見本にしかない D が消えるまで待ち、古い図を押さない
  await expect(node(page, 'D')).toHaveCount(0);
  await settled(node(page, 'B'));
  await node(page, 'A').click();
  await node(page, 'B').click({ modifiers: ['Shift'] });
  await page.keyboard.press('ControlOrMeta+d');
  await expect(page.getByText('この形は安全にコピーできません')).toBeVisible();
  expect(await source(page)).toBe(code);
});
