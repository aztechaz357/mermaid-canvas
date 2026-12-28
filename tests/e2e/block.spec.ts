import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { edges, node, source, write } from './helpers.ts';

const code = `block-beta
  columns 3
  A["開始"]:2 B(("丸"))
  space
  block:box["内側"]:2
    columns 2
    C D
  end
  A -- "送信" --> B`;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const field = (page: Page) => page.getByRole('textbox', { name: 'ラベル' });
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, code);
  await expect(node(page, 'box')).toBeInViewport();
});

// @verifies SPEC-BLOCK-001 SPEC-BLOCK-002 SPEC-BLOCK-004 SPEC-BLOCK-005
test('ST-BLOCK-01 箱の順番と幅、外側と内側の列数を変える', async ({ page }) => {
  await expect(node(page, 'B').locator('.shape-circle')).toBeVisible();
  await expect(edges(page)).toContainText('送信');
  await node(page, 'A').click();
  await button(page, '幅を狭くする').click();
  await button(page, '後ろへ').click();
  await button(page, '列を減らす').click();
  await expect.poll(() => source(page)).toContain('columns 2\n  B(("丸")) A["開始"]:1');
  await node(page, 'C').click();
  await button(page, '列を減らす').click();
  await expect.poll(() => source(page)).toContain('    columns 1');
  const c = await node(page, 'C').boundingBox();
  const d = await node(page, 'D').boundingBox();
  expect(d?.x).toBeCloseTo(c?.x ?? -1, 0);
  expect(d?.y).toBeGreaterThan(c?.y ?? Infinity);
});

// @verifies SPEC-BLOCK-003 SPEC-BLOCK-006 SPEC-BLOCK-007
test('ST-BLOCK-02 線の文字を変え、箱を足してつなぎ、消す', async ({ page }) => {
  await page.locator('.edge-label').dblclick();
  await field(page).fill('通信');
  await field(page).press('Enter');
  const renamed = code.replace('送信', '通信');
  await expect.poll(() => source(page)).toBe(renamed);
  await button(page, '四角のノードを足す').click();
  await field(page).fill('追加');
  await field(page).press('Enter');
  await expect(node(page, 'N1')).toContainText('追加');
  await node(page, 'C').locator('.react-flow__handle-right.source').hover();
  const target = await node(page, 'N1').boundingBox();
  if (!target) throw new Error('N1 が見えない');
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect.poll(() => source(page)).toContain('C --> N1');
  await node(page, 'N1').click();
  await page.keyboard.press('Delete');
  await expect.poll(() => source(page)).toBe(renamed);
  await write(page, `${renamed}\n  style A fill:red`);
  await expect(node(page, 'A').locator('.shape')).toHaveCSS('background-color', 'rgb(255, 0, 0)');
  await node(page, 'A').click();
  await page.keyboard.press('Delete');
  await expect(page.getByRole('status')).toContainText('コードで確認');
  expect(await source(page)).toBe(`${renamed}\n  style A fill:red`);
});

// @verifies SPEC-BLOCK-003 SPEC-BLOCK-006
test('ST-BLOCK-04 枠の題を変え、中に箱を足して元に戻す', async ({ page }) => {
  await page.locator('.caption').dblclick();
  await field(page).fill('処理');
  await field(page).press('Enter');
  const renamed = code.replace('内側', '処理');
  await expect.poll(() => source(page)).toBe(renamed);
  await page.locator('.caption').click();
  await button(page, '角丸のノードを足す').click();
  await field(page).press('Escape');
  await expect.poll(() => source(page)).toContain('    C D\n    N1("新しいノード")\n  end');
  await page.keyboard.press('ControlOrMeta+Z');
  await expect.poll(() => source(page)).toBe(renamed);
});

// @verifies SPEC-BLOCK-008
test('ST-BLOCK-03 SVG と PNG に書き出す', async ({ page }) => {
  for (const name of ['SVG', 'PNG']) {
    const download = page.waitForEvent('download');
    await button(page, `${name} で書き出す`).click();
    const content = await readFile(await (await download).path());
    if (name === 'SVG') {
      for (const word of ['開始', '内側', '送信']) expect(content.toString()).toContain(word);
    } else expect(content.subarray(1, 4).toString()).toBe('PNG');
  }
});

// @verifies SPEC-BLOCK-008
test('ST-BLOCK-05 本物の Mermaid で描いて確かめる', async ({ page }) => {
  await button(page, 'Mermaid で確認').click();
  await expect(page.getByRole('dialog').getByRole('img')).toBeVisible();
});
