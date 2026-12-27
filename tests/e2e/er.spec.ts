import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { edges, node, source, write } from './helpers.ts';

const SOURCE = `erDiagram
  CUSTOMER["客"] {
    int id PK "番号"
    string name
  }
  subgraph Shop
    ORDER
  end
  CUSTOMER ||--o{ ORDER : places
  ORDER }|..|{ ITEM : "含む"`;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function centerOf(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error('見えない');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, SOURCE);
  await expect(edges(page)).toHaveCount(2);
  await expect(node(page, 'ITEM')).toBeInViewport({ ratio: 0.99 });
});

// @verifies SPEC-ER-001 SPEC-ER-002
test('ST-ER-01 エンティティの属性の表と、線の両端の記号・枠を表示する', async ({ page }) => {
  const texts = node(page, 'CUSTOMER').locator('.class-rows text');
  await expect(texts).toHaveText(['客', 'int', 'id', 'PK', '番号', 'string', 'name', '', '']);
  await expect(node(page, 'ORDER').locator('.class-rows text')).toHaveText(['ORDER']);
  await expect(edges(page).nth(0).locator('.mark')).toHaveCount(2);
  await expect(page.getByRole('img', { name: 'Shop' })).toBeVisible();
  // 文字が箱からはみ出さない
  const box = await node(page, 'CUSTOMER').boundingBox();
  for (const t of await texts.all()) {
    const at = await t.boundingBox();
    if (!at || at.width === 0) continue;
    expect(at.x).toBeGreaterThan(box?.x ?? 0);
    expect(at.x + at.width).toBeLessThan((box?.x ?? 0) + (box?.width ?? 0));
  }
  await expect(page.getByRole('status')).toHaveText('');
});

// @verifies SPEC-ER-003
test('ST-ER-02 エンティティを足して名前を入れ、つなぎ、表示名を変える', async ({ page }) => {
  await button(page, 'エンティティを足す').click();
  await page.keyboard.insertText('店');
  await page.keyboard.press('Enter');
  await expect(node(page, 'N1')).toHaveText('店');

  await node(page, 'N1').hover();
  const from = await centerOf(node(page, 'N1').locator('.react-flow__handle-bottom.source'));
  const to = await centerOf(node(page, 'CUSTOMER'));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
  await expect(edges(page)).toHaveCount(3);

  await node(page, 'ITEM').dblclick();
  await page.keyboard.insertText('品物');
  await page.keyboard.press('Enter');
  await expect(node(page, 'ITEM')).toHaveText('品物');
  expect(await source(page)).toBe(
    `${SOURCE}\n  N1["店"]\n  N1 ||--o{ CUSTOMER : ""\n  ITEM["品物"]`,
  );
});

// @verifies SPEC-ER-004
test('ST-ER-03 選んだ線の両端の数と、実線か点線かを変える', async ({ page }) => {
  await expect(button(page, '始点 0..1')).toHaveCount(0);
  await edges(page).nth(0).click();
  await expect(button(page, '始点 1')).toHaveAttribute('aria-pressed', 'true');
  await button(page, '始点 0..1').click();
  await expect.poll(() => source(page)).toContain('CUSTOMER |o--o{ ORDER');
  await button(page, '終点 1..*').click();
  await expect.poll(() => source(page)).toContain('CUSTOMER |o--|{ ORDER');
  await button(page, '点線').click();
  await expect.poll(() => source(page)).toContain('CUSTOMER |o..|{ ORDER');
});

// @verifies SPEC-ER-005
test('ST-ER-04 エンティティを消すと線も消え、空になった枠も消える', async ({ page }) => {
  await node(page, 'ORDER').click();
  await page.keyboard.press('Delete');
  await expect(edges(page)).toHaveCount(0);
  await expect(node(page, 'ITEM')).toBeVisible();
  expect(await source(page)).not.toContain('Shop');
});

const row = (page: Page, name: string) =>
  node(page, 'CUSTOMER').getByRole('button', { name, exact: true });
async function enterRow(page: Page, value: string) {
  const field = page.getByRole('textbox', { name: 'ラベル', exact: true });
  await field.fill(value);
  await field.press('Enter');
}
// @verifies SPEC-ER-009 SPEC-ER-010 SPEC-ER-006
test('ST-ER-07 属性を足して編集し、並べ替え・削除・取り消しを行う', async ({ page }) => {
  const at = await centerOf(node(page, 'CUSTOMER').locator('text.bold'));
  await page.mouse.click(at.x, at.y);
  await button(page, '属性を足す').click();
  await enterRow(page, 'int shop_id FK "店"');
  const added = row(page, 'int shop_id FK "店"');
  await expect(added).toBeVisible();
  await added.dblclick();
  await enterRow(page, 'uuid shop_id PK, FK "店舗"');
  const changed = row(page, 'uuid shop_id PK, FK "店舗"');
  await changed.click();
  await button(page, '上へ').click();
  const moved = SOURCE.replace(
    '    string name',
    '    uuid shop_id PK, FK "店舗"\n    string name',
  );
  await expect.poll(() => source(page)).toBe(moved);
  await page.keyboard.press('Delete');
  await expect.poll(() => source(page)).toBe(SOURCE);
  await page.keyboard.press('ControlOrMeta+Z');
  await expect.poll(() => source(page)).toBe(moved);
});
// @verifies SPEC-ER-006 SPEC-ER-009
test('ST-ER-08 取り消しや不正な属性で本文を変えず、理由を表示する', async ({ page }) => {
  const name = row(page, 'string name');
  await name.dblclick();
  await page.keyboard.press('Escape');
  expect(await source(page)).toBe(SOURCE);
  await name.dblclick();
  await enterRow(page, 'int a int b');
  await expect(page.getByRole('status')).toContainText('安全');
  expect(await source(page)).toBe(SOURCE);
});
// @verifies SPEC-ER-008
test('ST-ER-05 SVG と PNG に書き出し、本物の Mermaid でも描ける', async ({ page }) => {
  const downloading = page.waitForEvent('download');
  await button(page, 'SVG で書き出す').click();
  const svg = await readFile(await (await downloading).path(), 'utf8');
  for (const part of ['客', '番号', 'places', 'Shop']) expect(svg).toContain(part);
  const png = page.waitForEvent('download');
  await button(page, 'PNG で書き出す').click();
  expect((await readFile(await (await png).path())).subarray(1, 4).toString()).toBe('PNG');

  await button(page, 'Mermaid で確認').click();
  await expect(page.getByRole('dialog').getByRole('img')).toBeVisible();
});

// @verifies SPEC-ER-003
test('ST-ER-06 見出しだけの本文に、はじめのエンティティを足せる', async ({ page }) => {
  await write(page, 'erDiagram');
  await button(page, 'エンティティを足す').click();
  await page.keyboard.press('Escape');
  await expect(node(page, 'N1')).toHaveText('新しいエンティティ');
});
