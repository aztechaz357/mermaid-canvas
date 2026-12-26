import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { edges, leaveBar, node, source, write } from './helpers.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const notes = (page: Page) => page.locator('.react-flow__node-note');
const edgeLabel = (page: Page, text: string) =>
  page.locator('.react-flow__edge').filter({ hasText: text }).locator('.edge-label');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

// @verifies SPEC-NOTE-001 SPEC-NOTE-002 SPEC-NOTE-003 SPEC-NOTE-004
test('ST-NOTE-01 状態にメモを付け、文字を変え、消す', async ({ page }) => {
  const text = 'stateDiagram-v2\n  A --> B';
  await write(page, text);
  await expect(edges(page)).toHaveCount(1);
  await node(page, 'A').click();
  await button(page, '+ メモを付ける').click();
  // 足したら、そのまま文字を書ける
  await page.keyboard.insertText('最初の状態');
  await page.keyboard.press('Enter');
  await expect.poll(() => source(page)).toBe(`${text}\n  note right of A : 最初の状態`);
  await expect(notes(page)).toHaveText(['最初の状態']);

  await notes(page).dblclick();
  await page.keyboard.insertText('入口');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.insertText('です');
  await page.keyboard.press('Enter');
  await expect.poll(() => source(page)).toBe(`${text}\n  note right of A : 入口<br>です`);
  await expect(notes(page).locator('tspan')).toHaveText(['入口', 'です']);

  await notes(page).click();
  await page.keyboard.press('Delete');
  await expect(notes(page)).toHaveCount(0);
  expect(await source(page)).toBe(text);
});

// @verifies SPEC-NOTE-001 SPEC-NOTE-002
test('ST-NOTE-02 シーケンス図で、選んだメッセージのすぐ下にメモを足す', async ({ page }) => {
  await write(page, 'sequenceDiagram\n  A->>B: 依頼\n  B-->>A: 返事');
  await expect(edges(page)).toHaveCount(2);
  await edgeLabel(page, '依頼').click();
  await button(page, '+ 下にメモ').click();
  await page.keyboard.insertText('少し待つ');
  await page.keyboard.press('Enter');
  await expect
    .poll(() => source(page))
    .toBe('sequenceDiagram\n  A->>B: 依頼\n  Note over A,B: 少し待つ\n  B-->>A: 返事');
  const tops = await Promise.all(
    [edgeLabel(page, '依頼'), notes(page), edgeLabel(page, '返事')].map(async (x) =>
      x.evaluate((e) => e.getBoundingClientRect().top),
    ),
  );
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  await leaveBar(page);

  await node(page, 'B').click();
  await button(page, '+ メモを付ける').click();
  await page.keyboard.press('Enter');
  await expect.poll(() => source(page)).toContain('返事\n  Note over B: 新しいメモ');
  await expect(notes(page)).toHaveCount(2);
});

// @verifies SPEC-NOTE-001 SPEC-NOTE-002 SPEC-NOTE-006
test('ST-NOTE-03 クラス図にメモを足し、画像にも出す', async ({ page }) => {
  await write(page, 'classDiagram\n  class A');
  await expect(node(page, 'A')).toBeVisible();
  await button(page, '+ メモ').click();
  await page.keyboard.insertText('全体のメモ');
  await page.keyboard.press('Enter');
  await node(page, 'A').click();
  await button(page, '+ メモを付ける').click();
  await page.keyboard.insertText('型の "説明"');
  await page.keyboard.press('Enter');
  await expect
    .poll(() => source(page))
    .toBe('classDiagram\n  class A\n  note "全体のメモ"\n  note for A "型の #quot;説明#quot;"');
  await expect(notes(page)).toHaveText(['全体のメモ', '型の "説明"']);
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'SVG で書き出す').click(),
  ]);
  const svg = await readFile(await file.path(), 'utf8');
  expect(svg).toContain('全体のメモ');
  expect(svg.match(/#fff5ad/g)).toHaveLength(2);
});

// @verifies SPEC-NOTE-005
test('ST-NOTE-04 図から変えられないメモは、本文を変えずに理由を出す', async ({ page }) => {
  const text = 'stateDiagram-v2\n  A\n  note left of A\n    文\n    %% 覚え書き\n  end note';
  await write(page, text);
  await expect(notes(page)).toHaveCount(1);
  await notes(page).dblclick();
  await expect(page.getByRole('status')).toContainText('コメントの入ったメモ');
  expect(await source(page)).toBe(text);
});
