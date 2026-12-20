import { expect, type Page, test } from '@playwright/test';
import { edges, editor, node, source, write } from './helpers.ts';

const SOURCE = 'flowchart TD\n  P[甲] --> Q[乙] --> R[丙]\n  style Q fill:#f9f';
const deleteButton = (page: Page) => page.getByRole('button', { name: '削除' });

async function clickEdge(page: Page, index: number, modifiers: 'Control'[] = []) {
  const point = await edges(page)
    .nth(index)
    .locator('path.react-flow__edge-path')
    .evaluate((path: SVGPathElement) => {
      const matrix = path.getScreenCTM();
      if (!matrix) throw new Error('線が見えない');
      const { x, y } = path.getPointAtLength(path.getTotalLength() / 2).matrixTransform(matrix);
      return { x, y };
    });
  for (const key of modifiers) await page.keyboard.down(key);
  await page.mouse.click(point.x, point.y);
  for (const key of modifiers) await page.keyboard.up(key);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, SOURCE);
  await expect(node(page, 'R')).toBeInViewport({ ratio: 0.99 });
  await expect(edges(page)).toHaveCount(2);
  await node(page, 'R').hover();
});

// @verifies SPEC-EDIT-009 SPEC-EDIT-010
test('ST-DELETE-01 ノードを選んで Delete を押すと、つながる矢印と style も消える', async ({
  page,
}) => {
  await node(page, 'Q').click();
  await page.keyboard.press('Delete');
  await expect(node(page, 'Q')).toHaveCount(0);
  await expect(edges(page)).toHaveCount(0);
  expect(await source(page)).toBe('flowchart TD\n  P[甲]\n  R[丙]');
  await expect(deleteButton(page)).toHaveCount(0);
});

// @verifies SPEC-EDIT-009 SPEC-EDIT-010
test('ST-DELETE-02 矢印を選んで Backspace を押すと、両端のノードは残る', async ({ page }) => {
  await clickEdge(page, 0);
  await page.keyboard.press('Backspace');
  await expect(edges(page)).toHaveCount(1);
  expect(await source(page)).toBe('flowchart TD\n  P[甲]\n  Q[乙] --> R[丙]\n  style Q fill:#f9f');
});

// @verifies SPEC-EDIT-009 SPEC-HIST-001
test('ST-DELETE-03 ボタンでも消せて、1 回の Ctrl+Z で戻る', async ({ page }) => {
  await expect(deleteButton(page)).toHaveCount(0);
  await node(page, 'Q').click();
  await deleteButton(page).click();
  await expect(node(page, 'Q')).toHaveCount(0);
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+Z');
  await expect(node(page, 'Q')).toHaveText('乙');
  expect(await source(page)).toBe(SOURCE);
});

// @verifies SPEC-EDIT-009
test('ST-DELETE-04 Ctrl を押しながら選ぶと、まとめて消せる', async ({ page }) => {
  await node(page, 'P').click();
  await clickEdge(page, 1, ['Control']);
  await page.keyboard.press('Delete');
  await expect(node(page, 'P')).toHaveCount(0);
  expect(await source(page)).toBe('flowchart TD\n  Q[乙]\n  R[丙]\n  style Q fill:#f9f');
});

// @verifies SPEC-EDIT-009
test('ST-DELETE-05 何もない所か、選んだものをもう一度 Ctrl で選ぶと、選択が外れる', async ({
  page,
}) => {
  await node(page, 'P').click();
  await expect(node(page, 'P').locator('.shape')).toHaveClass(/selected/);
  await node(page, 'P').click({ modifiers: ['Control'] });
  await expect(deleteButton(page)).toHaveCount(0);
  await node(page, 'P').click();
  await page.locator('.react-flow__pane').click({ position: { x: 20, y: 400 } });
  await page.keyboard.press('Delete');
  expect(await source(page)).toBe(SOURCE);
});

// @verifies SPEC-EDIT-011
test('ST-DELETE-06 文字を編集している間の Delete や Backspace では、図から消さない', async ({
  page,
}) => {
  await node(page, 'Q').click();
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.press('Backspace');
  expect(await source(page)).toBe(SOURCE.slice(0, -1));
  await write(page, SOURCE);
  await node(page, 'R').dblclick();
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Escape');
  await expect(node(page, 'R')).toHaveText('丙');
  expect(await source(page)).toBe(SOURCE);
});

// @verifies SPEC-EDIT-013
test('ST-DELETE-07 安全に消せない矢印は、理由が出て残る', async ({ page }) => {
  const named = 'flowchart TD\n  P e1@--> Q\n  e1@{ animate: true }';
  await write(page, named);
  await expect(edges(page)).toHaveCount(1);
  await node(page, 'Q').hover();
  await clickEdge(page, 0);
  await page.keyboard.press('Delete');
  await expect(page.getByRole('status')).toContainText('ID の付いた矢印');
  expect(await source(page)).toBe(named);
});

// @verifies SPEC-MOVE-006
test('ST-DELETE-08 動かしたノードを消すと、位置の行も消える', async ({ page }) => {
  const moved = `${SOURCE}\n  R@{ x: 700, y: 700 }`;
  await write(page, moved);
  await expect(page.getByRole('button', { name: '自動配置に戻す' })).toBeVisible();
  await node(page, 'R').hover();
  await node(page, 'R').click();
  await page.keyboard.press('Delete');
  await expect(node(page, 'R')).toHaveCount(0);
  expect(await source(page)).toBe('flowchart TD\n  P[甲] --> Q[乙]\n  style Q fill:#f9f');
});
