import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { node, source, write } from './helpers.ts';

const code = `journey
  title 買い物
  section 店内
    探す : 2 : 客, 店員
    選ぶ:4:客
  section 帰宅
    使う:5`;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function enter(page: Page, value: string) {
  const field = page.getByRole('textbox', { name: 'ラベル', exact: true });
  await field.fill(value);
  await field.press('Enter');
}
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, code);
  await expect(node(page, 't:3')).toBeInViewport();
});

// @verifies SPEC-JOURNEY-001 SPEC-JOURNEY-002 SPEC-JOURNEY-004 SPEC-JOURNEY-005
test('ST-JOURNEY-01 題と場面を表示し、点数と関わる人を変える', async ({ page }) => {
  const chart = page.locator('.journey-chart');
  for (const word of ['買い物', '店内', '帰宅']) await expect(chart).toContainText(word);
  const first = node(page, 't:1');
  await expect(first).toContainText('店員');
  await first.click();
  await button(page, '5 点').click();
  await button(page, '関わる人').click();
  await enter(page, '客, 友人');
  await expect(first).toContainText('友人');
  await expect.poll(() => source(page)).toBe(code.replace('2 : 客, 店員', '5 : 客, 友人'));
});

// @verifies SPEC-JOURNEY-003 SPEC-JOURNEY-006
test('ST-JOURNEY-02 作業を足し、名前を変え、動かし、消して元に戻す', async ({ page }) => {
  await node(page, 't:1').click();
  await button(page, '+ 次に作業').click();
  await enter(page, '尋ねる');
  await expect(node(page, 't:2')).toContainText('尋ねる');
  await node(page, 't:2').click();
  await button(page, '右へ').click();
  await expect(node(page, 't:3')).toContainText('尋ねる');
  await node(page, 't:3').dblclick();
  await enter(page, '支払う');
  await expect(node(page, 't:3')).toContainText('支払う');
  await button(page, '削除').click();
  await expect.poll(() => source(page)).toBe(code);
  await page.keyboard.press('ControlOrMeta+Z');
  await expect(node(page, 't:3')).toContainText('支払う');
});

// @verifies SPEC-JOURNEY-006 SPEC-JOURNEY-007
test('ST-JOURNEY-03 表示できない欄を知らせ、変更を断って本文を保つ', async ({ page }) => {
  const unsafe = code.replace('使う:5', '使う:5:客:補足');
  await write(page, unsafe);
  await expect(page.getByRole('status')).toContainText('欄');
  await node(page, 't:3').click();
  await button(page, '削除').click();
  await expect(page.getByRole('status')).toContainText('コードで変えてください');
  expect(await source(page)).toBe(unsafe);
});

// @verifies SPEC-JOURNEY-008
test('ST-JOURNEY-04 SVG と PNG に書き出す', async ({ page }) => {
  for (const name of ['SVG', 'PNG']) {
    const download = page.waitForEvent('download');
    await button(page, `${name} で書き出す`).click();
    const content = await readFile(await (await download).path());
    if (name === 'SVG') {
      for (const word of ['買い物', '店内', '探す', '店員', '5'])
        expect(content.toString()).toContain(word);
    } else expect(content.subarray(1, 4).toString()).toBe('PNG');
  }
});

// @verifies SPEC-JOURNEY-008
test('ST-JOURNEY-05 本物の Mermaid で描いて確かめる', async ({ page }) => {
  await button(page, 'Mermaid で確認').click();
  await expect(page.getByRole('dialog').getByRole('img')).toBeVisible();
});
