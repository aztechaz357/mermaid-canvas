import { expect, type Page, test } from '@playwright/test';
import { edges, node, source, write } from './helpers.ts';

// 縦に長く、全体を収めると文字が読めない大きさになる
const LONG = Array.from({ length: 40 }, (_, i) => `  N${i} --> N${i + 1}`).join('\n');
const SOURCE = `flowchart TD\n${LONG}\n  N0[受注を確かめる]\n  N20[出荷]\n  N40[受注の取消]\n  N30 -->|受注なし| N31`;

const field = (page: Page) => page.getByRole('searchbox', { name: '図の中を検索' });
const count = (page: Page) => page.locator('.find-count');
const current = (page: Page) => page.locator('.found-current');
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

/** 図の欄の中央に、読める大きさで出ている */
async function expectShown(page: Page, id: string) {
  await expect(async () => {
    const box = await node(page, id).boundingBox();
    const pane = await page.locator('.react-flow').boundingBox();
    if (!box || !pane) throw new Error('見えない');
    expect(Math.abs(box.x + box.width / 2 - pane.x - pane.width / 2)).toBeLessThan(3);
    expect(Math.abs(box.y + box.height / 2 - pane.y - pane.height / 2)).toBeLessThan(3);
    expect(box.height).toBeGreaterThan(30);
  }).toPass({ timeout: 5_000 });
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, SOURCE);
  await expect(node(page, 'N40')).toBeInViewport({ ratio: 0.99 });
});

// @verifies SPEC-VIEW-018 SPEC-VIEW-019
test('ST-FIND-01 文字を探し、件数と今の位置を見ながら、次と前へ移動する', async ({ page }) => {
  await press(page, '検索');
  await expect(field(page)).toBeFocused();
  await page.keyboard.insertText('受注');
  await expect(count(page)).toHaveText('1 / 3');
  await expect(page.locator('.found')).toHaveCount(3);
  await expect(node(page, 'N0')).toHaveClass(/found-current/);
  await expectShown(page, 'N0');

  await press(page, '次へ');
  await expect(count(page)).toHaveText('2 / 3');
  await expect(node(page, 'N40')).toHaveClass(/found-current/);
  await expectShown(page, 'N40');

  // 矢印の文字へも移る。キーでも動かせる
  await field(page).press('Enter');
  await expect(count(page)).toHaveText('3 / 3');
  await expect(current(page)).toHaveCount(1);
  await expect(edges(page).and(current(page))).toContainText('受注なし');
  await expect(current(page).locator('.edge-label')).toBeInViewport({ ratio: 0.99 });

  // 最後の次は最初へ、最初の前は最後へ
  await field(page).press('Enter');
  await expect(count(page)).toHaveText('1 / 3');
  await field(page).press('Shift+Enter');
  await expect(count(page)).toHaveText('3 / 3');
  await press(page, '前へ');
  await expect(count(page)).toHaveText('2 / 3');
});

// @verifies SPEC-VIEW-019 SPEC-VIEW-020
test('ST-FIND-02 見つからなければ知らせ、閉じると強調が消える', async ({ page }) => {
  await node(page, 'N20').click();
  await page.keyboard.press('ControlOrMeta+f');
  await expect(field(page)).toBeFocused();
  await field(page).fill('返品');
  await expect(count(page)).toHaveText('見つかりません');
  await expect(page.locator('.found')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '次へ', exact: true })).toBeDisabled();

  await field(page).fill('出荷');
  await expect(count(page)).toHaveText('1 / 1');
  await expect(node(page, 'N20')).toHaveClass(/found-current/);
  // 開いたまま図を押した後も、Ctrl+F で欄に戻る
  await node(page, 'N20').click();
  await expect(field(page)).not.toBeFocused();
  await page.keyboard.press('ControlOrMeta+f');
  await expect(field(page)).toBeFocused();
  await field(page).press('Escape');
  await expect(field(page)).toHaveCount(0);
  await expect(page.locator('.found')).toHaveCount(0);
});

// @verifies SPEC-VIEW-020
test('ST-FIND-03 検索しても、本文・選択・元に戻す履歴は変わらない', async ({ page }) => {
  await page.locator('.cm-content').press('ControlOrMeta+End');
  await page.keyboard.insertText('\n  %% 最後の変更');
  await expect.poll(() => source(page)).toContain('最後の変更');
  const before = await source(page);
  await press(page, '検索');
  await page.keyboard.insertText('出荷x');
  // 欄の中の文字だけが消え、図の要素は消えない
  await page.keyboard.press('Backspace');
  await expect(count(page)).toHaveText('1 / 1');
  await expect(page.locator('.selected')).toHaveCount(0);
  await field(page).press('Escape');
  expect(await source(page)).toBe(before);
  await node(page, 'N20').click();
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).not.toContain('最後の変更');
  await expect(node(page, 'N20')).toHaveText('出荷');
});

// @verifies SPEC-VIEW-018 SPEC-VIEW-019
test('ST-FIND-04 ほかの種類の図でも探せる', async ({ page }) => {
  await press(page, '検索');
  for (const [code, query, id] of [
    ['sequenceDiagram\n  A->>B: 注文を送る', '注文', null],
    ['stateDiagram-v2\n  s1 : 待ち\n  s1 --> s2', '待ち', 's1'],
    ['classDiagram\n  class Order', 'order', 'Order'],
    ['erDiagram\n  CUSTOMER ||--o{ ORDER : places', 'custom', 'CUSTOMER'],
    ['mindmap\n  root((根))\n    枝の名前', '枝の', null],
    ['gantt\n  dateFormat YYYY-MM-DD\n  調べる :a1, 2024-01-01, 3d', '調べ', 't:a1'],
    ['timeline\n  2024 : 公開した', '公開', null],
    ['journey\n  section 朝\n    起きる: 3: 私', '起き', null],
    ['block-beta\n  a["箱の名前"]', '箱の', 'a'],
    ['C4Container\n  Person(u, "利用者")', '利用', 'u'],
  ] as const) {
    await write(page, code);
    await field(page).fill(query);
    await expect(count(page), code).toHaveText('1 / 1');
    await expect(id ? node(page, id).and(current(page)) : current(page), code).toBeInViewport();
  }
});
