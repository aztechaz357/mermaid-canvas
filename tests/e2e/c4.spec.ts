import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { node, source, write } from './helpers.ts';

const code = `C4Container
  Person(u, "客")
  System_Boundary(shop, "販売") {
    Container(web, "注文", "TS", "購入する")
  }
  Rel(u, web, "使う", "HTTPS")`;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function enter(page: Page, value: string) {
  const field = page.getByRole('textbox', { name: 'ラベル', exact: true });
  await field.fill(value);
  await field.press('Enter');
}
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, code);
  await expect(node(page, 'web')).toBeInViewport();
});
// @verifies SPEC-C4-001 SPEC-C4-002 SPEC-C4-004 SPEC-C4-005
test('ST-CONTAINER-01 境界内の名前・技術・説明と関係の文字を変える', async ({ page }) => {
  const web = node(page, 'web');
  await expect(node(page, 'shop')).toContainText('販売');
  const line = page.locator('.edge-label');
  await expect(line).toContainText('HTTPS');
  await line.dblclick();
  await enter(page, '開く');
  await expect(line).toContainText('開く');
  await web.dblclick();
  await enter(page, '購入');
  await web.click();
  await button(page, '技術').click();
  await enter(page, 'Go');
  await button(page, '説明').click();
  await enter(page, '注文を受ける');
  await expect
    .poll(() => source(page))
    .toBe(
      code
        .replace('使う', '開く')
        .replace('"注文", "TS", "購入する"', '"購入", "Go", "注文を受ける"'),
    );
});
// @verifies SPEC-C4-003 SPEC-C4-006
test('ST-CONTAINER-02 境界内にデータベースを足し、つないで消し、元に戻す', async ({ page }) => {
  await page.locator('.caption').click();
  await button(page, 'データベースを足す').click();
  await enter(page, '在庫');
  const db = node(page, 'N1');
  await expect(db).toContainText('在庫');
  await expect.poll(() => source(page)).toContain('    ContainerDb(N1, "在庫")\n  }');
  await node(page, 'web').locator('.react-flow__handle-right.source').hover();
  const target = await db.boundingBox();
  if (!target) throw new Error('N1 が見えない');
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect.poll(() => source(page)).toContain('Rel(web, N1,');
  await db.click();
  await page.keyboard.press('Delete');
  await expect.poll(() => source(page)).toBe(code);
  await page.keyboard.press('ControlOrMeta+Z');
  await expect(db).toContainText('在庫');
});
// @verifies SPEC-C4-006 SPEC-C4-007
test('ST-CONTAINER-03 指定した色を図に出し、参照先の削除を断る', async ({ page }) => {
  const styled = `${code}\n  UpdateElementStyle(web, $bgColor="red")`;
  await write(page, styled);
  const status = page.getByRole('status');
  await expect(node(page, 'web').locator('.shape')).toHaveCSS('background-color', 'rgb(255, 0, 0)');
  await node(page, 'web').click();
  await page.keyboard.press('Delete');
  await expect(status).toContainText('コードで確認');
  expect(await source(page)).toBe(styled);
});
// @verifies SPEC-C4-008
test('ST-CONTAINER-04 SVG と PNG に書き出す', async ({ page }) => {
  for (const name of ['SVG', 'PNG']) {
    const download = page.waitForEvent('download');
    await button(page, `${name} で書き出す`).click();
    const content = await readFile(await (await download).path());
    if (name === 'SVG') {
      for (const word of ['販売', 'TS', '購入する', '使う', 'HTTPS'])
        expect(content.toString()).toContain(word);
    } else expect(content.subarray(1, 4).toString()).toBe('PNG');
  }
});
// @verifies SPEC-C4-008
test('ST-CONTAINER-05 本物の Mermaid で描いて確かめる', async ({ page }) => {
  await button(page, 'Mermaid で確認').click();
  await expect(page.getByRole('dialog').getByRole('img')).toBeVisible();
});
// @verifies SPEC-C4-009 SPEC-C4-010 SPEC-C4-006
test('ST-CONTAINER-06 要素を境界で囲み、名前と種類を変え、境界だけを外して元に戻す', async ({
  page,
}) => {
  const wide = code.replace(
    '  Rel(',
    '  Container(api, "窓口")\n  System_Ext(pay, "決済")\n  Rel(',
  );
  await write(page, wide);
  await node(page, 'api').click();
  await node(page, 'pay').click({ modifiers: ['Shift'] });
  await button(page, '枠で囲む').click();
  await enter(page, '外の窓口');
  const wrapped = (macro: string) =>
    wide.replace(
      '  Container(api, "窓口")\n  System_Ext(pay, "決済")\n',
      `  ${macro}(N1, "外の窓口") {\n    Container(api, "窓口")\n    System_Ext(pay, "決済")\n  }\n`,
    );
  await expect.poll(() => source(page)).toBe(wrapped('System_Boundary'));
  const caption = page.locator('.caption').last();
  await caption.click();
  const kind = page.getByRole('combobox', { name: '境界の種類', exact: true });
  await kind.selectOption('Container_Boundary');
  await expect.poll(() => source(page)).toBe(wrapped('Container_Boundary'));
  const download = page.waitForEvent('download');
  await button(page, 'SVG で書き出す').click();
  expect((await readFile(await (await download).path())).toString()).toContain('外の窓口');
  await caption.dblclick();
  await enter(page, '窓');
  const renamed = wrapped('Container_Boundary').replace('外の窓口', '窓');
  await expect.poll(() => source(page)).toBe(renamed);
  await button(page, '枠だけ外す').click();
  await expect.poll(() => source(page)).toBe(wide);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(renamed);
  await page.keyboard.press('ControlOrMeta+y');
  await expect.poll(() => source(page)).toBe(wide);
});
// @verifies SPEC-C4-009 SPEC-C4-010
test('ST-CONTAINER-07 入れ子の境界を作り、指されている境界と別々の境界では断る', async ({
  page,
}) => {
  const used = `${code}\n  UpdateElementStyle(shop, $bgColor="red")`;
  await write(page, used);
  const status = page.getByRole('status');
  await page.locator('.caption').click();
  await button(page, '枠だけ外す').click();
  await expect(status).toContainText('境界「販売」は、7 行目で使われています');
  await node(page, 'u').click();
  await node(page, 'web').click({ modifiers: ['Shift'] });
  await button(page, '枠で囲む').click();
  await expect(status).toContainText('同じ境界にある要素だけ');
  expect(await source(page)).toBe(used);
  await node(page, 'web').click();
  await button(page, '枠で囲む').click();
  await enter(page, '中');
  await expect
    .poll(() => source(page))
    .toContain('    System_Boundary(N1, "中") {\n      Container(web,');
  await expect(page.locator('.caption')).toHaveCount(2);
});
