import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { edges, node, source, write } from './helpers.ts';

const code = `usecase
  actor User("客")
  systemBoundary shop["店"]
    Buy("買う")
    %% 中のメモ
    Report[売上を見る]
  end
  User --> Buy
  Buy ..> : include Login
  Login@{ business: true }`;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const choice = (page: Page, name: string) => page.getByRole('combobox', { name, exact: true });
async function enter(page: Page, value: string) {
  const field = page.getByRole('textbox', { name: 'ラベル', exact: true });
  await field.fill(value);
  await field.press('Enter');
}
async function drag(page: Page, from: string, to: string) {
  await node(page, from).locator('.react-flow__handle-bottom.source').hover();
  const target = await node(page, to).boundingBox();
  if (!target) throw new Error(`${to} が見えない`);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
  await page.mouse.up();
}
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, code.replace('\n  Login@{ business: true }', '\n  Login("入る")'));
  await expect(node(page, 'Login')).toBeInViewport();
});

// @verifies SPEC-USECASE-001 SPEC-USECASE-002
test('ST-USECASE-01 アクター・楕円・四角・境界・関係を区別して表示する', async ({ page }) => {
  await expect(node(page, 'User').locator('.shape-actor')).toContainText('客');
  const buy = await node(page, 'Buy').locator('.shape-circle').boundingBox();
  expect(buy?.width).toBeGreaterThan((buy?.height ?? 0) * 1.5);
  await expect(node(page, 'Report').locator('.shape-rectangle')).toBeVisible();
  const frame = await node(page, 'shop').boundingBox();
  const inside = await node(page, 'Report').boundingBox();
  const outside = await node(page, 'User').boundingBox();
  if (!frame || !inside || !outside) throw new Error('要素が見えない');
  expect(inside.x).toBeGreaterThan(frame.x);
  expect(inside.y + inside.height).toBeLessThan(frame.y + frame.height);
  expect(outside.x + outside.width).toBeLessThan(frame.x);
  await expect(page.locator('.edge-label')).toHaveText('«include»');
  await expect(edges(page)).toHaveCount(2);
});

// @verifies SPEC-USECASE-003 SPEC-USECASE-004
test('ST-USECASE-02 足して名前を付け、つないで種類を変え、消して元に戻す', async ({ page }) => {
  const before = await source(page);
  await button(page, 'アクターを足す').click();
  await enter(page, '店長');
  await expect.poll(() => source(page)).toBe(`${before}\n  actor N1("店長")`);
  await drag(page, 'N1', 'Report');
  await expect.poll(() => source(page)).toContain('\n  N1 --> Report');
  await page.locator('.react-flow__edge[data-id="rel:N1->Report"]').click();
  await choice(page, '線の種類').selectOption('line');
  await expect.poll(() => source(page)).toContain('\n  N1 -- Report');
  await choice(page, '線の種類').selectOption('include');
  await expect(page.getByText('包含と拡張は、ユースケースどうしにだけ使えます')).toBeVisible();
  await expect(choice(page, '線の種類')).toHaveValue('line');
  await node(page, 'N1').click();
  await button(page, '削除').click();
  await expect.poll(() => source(page)).toBe(before);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toContain('N1 -- Report');
  await page.keyboard.press('ControlOrMeta+y');
  await expect.poll(() => source(page)).toBe(before);
});

// @verifies SPEC-USECASE-005
test('ST-USECASE-03 境界を足して名前を付け、要素を出し入れし、枠だけ外す', async ({ page }) => {
  const before = await source(page);
  await button(page, '+ 境界').click();
  await enter(page, '会員');
  await expect.poll(() => source(page)).toContain('  systemBoundary N1["会員"]\n  end');
  await node(page, 'Login').click();
  await choice(page, '境界').selectOption({ label: '会員' });
  await expect
    .poll(() => source(page))
    .toContain('  systemBoundary N1["会員"]\n    Login("入る")\n  end');
  await choice(page, '境界').selectOption({ label: '外' });
  await expect.poll(() => source(page)).toContain('["会員"]\n  end\n  Login("入る")');
  await page.locator('.caption').last().click();
  await button(page, '枠だけ外す').click();
  await expect.poll(() => source(page)).toBe(before);
  // 囲むときは、選んだものを中へ移す
  await node(page, 'User').click();
  await button(page, '枠で囲む').click();
  await enter(page, '人');
  await expect.poll(() => source(page)).toContain('["人"]\n    actor User("客")\n  end');
});

// @verifies SPEC-USECASE-006 SPEC-USECASE-007
test('ST-USECASE-04 図に出ない指定を知らせ、使われている要素は理由を示して残す', async ({
  page,
}) => {
  await write(page, code);
  await expect(page.getByText('business の斜線は出ません')).toBeVisible();
  await node(page, 'Login').click();
  await page.keyboard.press('Delete');
  await expect(page.getByText(/「Login」は、10 行目の @\{ \} で使われています/)).toBeVisible();
  expect(await source(page)).toBe(code);
});

// @verifies SPEC-USECASE-008
test('ST-USECASE-05 SVG と PNG に書き出し、Mermaid で確認する', async ({ page }) => {
  for (const format of ['SVG', 'PNG']) {
    const download = page.waitForEvent('download');
    await button(page, `${format} で書き出す`).click();
    const file = await readFile(await (await download).path());
    if (format === 'SVG') {
      for (const part of ['客', '買う', '店', '«include»', '<ellipse'])
        expect(file.toString()).toContain(part);
    } else expect(file.subarray(1, 4).toString()).toBe('PNG');
  }
  await button(page, 'Mermaid で確認').click();
  await expect(page.getByRole('dialog').locator('img')).toBeVisible();
});
