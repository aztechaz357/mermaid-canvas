import { expect, type Page, test } from '@playwright/test';
import { edges, editor, node, source, write } from './helpers.ts';

const field = (page: Page) => page.getByRole('textbox', { name: 'ラベル' });

/** `index` 番目の矢印の線の中ほどをダブルクリックする。 */
async function openEdge(page: Page, index: number) {
  const point = await edges(page)
    .nth(index)
    .locator('path.react-flow__edge-path')
    .evaluate((path: SVGPathElement) => {
      const matrix = path.getScreenCTM();
      if (!matrix) throw new Error('線が見えない');
      const { x, y } = path.getPointAtLength(path.getTotalLength() / 2).matrixTransform(matrix);
      return { x, y };
    });
  await page.mouse.dblclick(point.x, point.y);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, 'flowchart TD\n  P[甲] --> Q[乙]\n  Q -->|前| R[丙]');
  await expect(node(page, 'R')).toBeInViewport({ ratio: 0.99 });
  await expect(edges(page)).toHaveCount(2);
  // 図が動き終わるまで待つ
  await node(page, 'R').hover();
});

// @verifies SPEC-EDIT-004
test('ST-EDGE-01 文字のない矢印に、文字を足せる', async ({ page }) => {
  await openEdge(page, 0);
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue('');
  await page.keyboard.insertText('はい (仮)');
  await page.keyboard.press('Enter');
  await expect(edges(page).nth(0)).toContainText('はい (仮)');
  expect(await source(page)).toBe(
    'flowchart TD\n  P[甲] -->|"はい (仮)"| Q[乙]\n  Q -->|前| R[丙]',
  );
});

// @verifies SPEC-EDIT-004 SPEC-HIST-001
test('ST-EDGE-02 文字をダブルクリックして変えられ、1 回の Ctrl+Z で戻る', async ({ page }) => {
  const before = await source(page);
  await page.locator('.edge-label').dblclick();
  await expect(field(page)).toHaveValue('前');
  await page.keyboard.insertText('後');
  await page.keyboard.press('Enter');
  await expect(edges(page).nth(1)).toContainText('後');
  expect(await source(page)).toContain('Q -->|後| R[丙]');
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+Z');
  await expect(edges(page).nth(1)).toContainText('前');
  expect(await source(page)).toBe(before);
});

// @verifies SPEC-EDIT-004
test('ST-EDGE-03 空にすると、文字だけが消える', async ({ page }) => {
  await page.locator('.edge-label').dblclick();
  await field(page).fill('');
  await field(page).press('Enter');
  await expect(page.locator('.edge-label')).toHaveCount(0);
  await expect(edges(page)).toHaveCount(2);
  expect(await source(page)).toBe('flowchart TD\n  P[甲] --> Q[乙]\n  Q --> R[丙]');
});

// @verifies SPEC-EDIT-002
test('ST-EDGE-04 Escape でやめると、何も変わらない', async ({ page }) => {
  const before = await source(page);
  await openEdge(page, 0);
  await field(page).fill('変えない');
  await field(page).press('Escape');
  await expect(field(page)).toHaveCount(0);
  expect(await source(page)).toBe(before);
});

// @verifies SPEC-EDIT-013
test('ST-EDGE-05 安全に書き換えられない矢印は、理由が出る', async ({ page }) => {
  await write(page, 'flowchart TD\n  P --> Q & R');
  await expect(node(page, 'P')).toHaveText('P');
  await node(page, 'R').hover();
  await openEdge(page, 0);
  await expect(page.getByRole('status')).toContainText('& でまとめた矢印');
  await expect(field(page)).toHaveCount(0);
});

// @verifies SPEC-EDIT-004
test('ST-EDGE-06 枠の中の矢印でも、文字の入力欄が線より上に出る', async ({ page }) => {
  await write(page, 'flowchart LR\n  subgraph G\n    A --> B\n  end\n  B -->|長い 長い 文字| A');
  await expect(edges(page)).toHaveCount(2);
  await page.locator('.edge-label', { hasText: '長い 長い 文字' }).dblclick();
  await expect(field(page)).toBeFocused();
  // 入力欄の真ん中を押すと、線ではなく入力欄に当たる
  const box = await field(page).boundingBox();
  if (!box) throw new Error('入力欄が見えない');
  const hit = await page.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.getAttribute('aria-label'),
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  );
  expect(hit).toBe('ラベル');
});
