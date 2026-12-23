import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { node, source, write } from './helpers.ts';

const code =
  'timeline\n  title 開発計画\n  section 準備\n    春 : 企画 : 調査\n      : 試作\n    夏 : 評価\n  section 本番\n    秋 : 公開';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function enter(page: Page, label: string) {
  const field = page.getByRole('textbox', { name: 'ラベル', exact: true });
  await field.fill(label);
  await field.press('Enter');
}
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, code);
  await expect(node(page, 'ev:3.1')).toBeInViewport();
});
// @verifies SPEC-TIMELINE-001 SPEC-TIMELINE-002 SPEC-TIMELINE-005
test('ST-TIMELINE-01 題と区分を表示し、縦向きでは時期を上下、出来事を左右に動かす', async ({
  page,
}) => {
  for (const word of ['開発計画', '準備', '本番'])
    await expect(page.locator('.timeline-chart')).toContainText(word);
  await write(page, code.replace('timeline', 'timeline TD'));
  await node(page, 'per:1').click();
  await button(page, '下へ').click();
  await expect(node(page, 'per:2')).toHaveText('春');
  await node(page, 'ev:2.2').click();
  await button(page, '右へ').click();
  await expect(node(page, 'ev:2.3')).toHaveText('調査');
});
// @verifies SPEC-TIMELINE-003 SPEC-TIMELINE-004 SPEC-TIMELINE-005 SPEC-TIMELINE-006
test('ST-TIMELINE-02 時期と出来事を足し、編集・移動・削除して元に戻す', async ({ page }) => {
  await node(page, 'per:1').click();
  await button(page, '+ 時期').click();
  await enter(page, '梅雨');
  await expect(node(page, 'per:2')).toHaveText('梅雨');
  await button(page, '+ 出来事').click();
  await enter(page, '会議');
  await expect(node(page, 'ev:2.1')).toHaveText('会議');
  await button(page, '+ 出来事').click();
  await enter(page, '確認');
  await button(page, '上へ').click();
  await expect(node(page, 'ev:2.1')).toHaveText('確認');
  await node(page, 'ev:2.1').dblclick();
  await enter(page, 'テスト');
  await expect(node(page, 'ev:2.1')).toHaveText('テスト');
  await button(page, '削除').click();
  await expect(node(page, 'ev:2.1')).toHaveText('会議');
  await node(page, 'per:2').click();
  await button(page, '右へ').click();
  await expect(node(page, 'ev:3.1')).toHaveText('会議');
  await button(page, '削除').click();
  await expect.poll(() => source(page)).toBe(code);
  await page.keyboard.press('ControlOrMeta+Z');
  await expect(node(page, 'per:3')).toHaveText('梅雨');
});
// @verifies SPEC-TIMELINE-006 SPEC-TIMELINE-007
test('ST-TIMELINE-03 曖昧な出来事を知らせ、削除を断って本文を保つ', async ({ page }) => {
  const unsafe = `${code} %% keep`;
  await write(page, unsafe);
  await expect(page.getByRole('status')).toContainText('%%');
  await node(page, 'ev:3.1').click();
  await button(page, '削除').click();
  await expect(page.getByRole('status')).toContainText('コードで');
  expect(await source(page)).toBe(unsafe);
});
// @verifies SPEC-TIMELINE-008
test('ST-TIMELINE-04 タイムラインを SVG と PNG に書き出し、Mermaid で確認する', async ({
  page,
}) => {
  for (const name of ['SVG', 'PNG']) {
    const file = page.waitForEvent('download');
    await button(page, `${name} で書き出す`).click();
    const content = await readFile(await (await file).path());
    if (name === 'SVG')
      for (const word of ['開発計画', '準備', '春', '試作', '公開'])
        expect(content.toString()).toContain(word);
    else expect(content.subarray(1, 4).toString()).toBe('PNG');
  }
  await button(page, 'Mermaid で確認').click();
  await expect(page.getByRole('dialog').getByRole('img')).toBeVisible();
});
