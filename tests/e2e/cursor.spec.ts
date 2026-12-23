import { expect, type Page, test } from '@playwright/test';
import { edges, editor, node, write } from './helpers.ts';

const SOURCE = `flowchart TD
  A[甲] -->|進む| B[乙]
  %% メモ

  subgraph S[枠の題]
    C[丙]
  end
  B --> C`;

const pointed = (page: Page) => page.locator('.pointed');
const marks = (page: Page) => page.locator('.cm-content .code-highlight');
const orange = 'rgb(224, 122, 31)';

/** コードの `text` を押して、カーソルを置く */
async function putCursor(page: Page, text: string) {
  const at = await page.locator('.cm-content').evaluate((content, wanted) => {
    const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const i = n.textContent?.indexOf(wanted) ?? -1;
      if (i < 0) continue;
      const range = document.createRange();
      range.setStart(n, i);
      range.setEnd(n, i + wanted.length);
      const { x, y, width, height } = range.getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2 };
    }
    throw new Error(`${wanted} が見えない`);
  }, text);
  await page.mouse.click(at.x, at.y);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, SOURCE);
  await expect(node(page, 'C')).toBeInViewport({ ratio: 0.99 });
  await expect(edges(page)).toHaveCount(2);
});

// @verifies SPEC-VIEW-024 SPEC-VIEW-022
test('ST-CURSOR-01 コードのカーソルの所にある要素を、図とコードの両方で同じ色で強調する', async ({
  page,
}) => {
  await putCursor(page, '甲');
  await expect(pointed(page)).toHaveCount(1);
  await expect(node(page, 'A')).toHaveClass(/pointed/);
  await expect(node(page, 'A')).toHaveCSS('outline-color', orange);
  await expect(marks(page)).toHaveText(['A[甲]']);

  await putCursor(page, '進む');
  await expect(edges(page).and(pointed(page))).toContainText('進む');
  await expect(pointed(page)).toHaveCount(1);
  await expect(pointed(page).locator('.react-flow__edge-path')).toHaveCSS('stroke', orange);
  await expect(marks(page)).toHaveText(['-->|進む|']);

  await putCursor(page, '枠の題');
  await expect(node(page, 'S')).toHaveClass(/pointed/);
  await expect(pointed(page)).toHaveCount(1);
  await expect(marks(page)).toHaveText(['subgraph S[枠の題]']);

  // コメントと空行では消える
  await putCursor(page, 'メモ');
  await expect(pointed(page)).toHaveCount(0);
  await expect(marks(page)).toHaveCount(0);
  await putCursor(page, '丙');
  await expect(node(page, 'C')).toHaveClass(/pointed/);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(pointed(page)).toHaveCount(0);
});

// @verifies SPEC-VIEW-025
test('ST-CURSOR-02 コードと図の、後から操作したほうに合わせる', async ({ page }) => {
  await node(page, 'B').click();
  await expect(node(page, 'B').locator('.shape')).toHaveClass(/selected/);
  await expect(marks(page)).toHaveText(['B[乙]']);
  // コードでカーソルを動かすと、図の選択は外れる。Delete で図の要素が消えることはない
  await putCursor(page, '甲');
  await expect(page.locator('.selected')).toHaveCount(0);
  await expect(node(page, 'A')).toHaveClass(/pointed/);
  await expect(page.getByRole('button', { name: '削除' })).toHaveCount(0);
  // 図で選ぶと、カーソルの所の強調は消える
  await node(page, 'C').click();
  await expect(pointed(page)).toHaveCount(0);
  await expect(marks(page)).toHaveText(['C[丙]']);
  await putCursor(page, '甲');
  await expect(pointed(page)).toHaveCount(1);
  await page.locator('.react-flow__pane').click({ position: { x: 5, y: 400 } });
  await expect(pointed(page)).toHaveCount(0);
  await expect(marks(page)).toHaveCount(0);
});

// @verifies SPEC-VIEW-024 SPEC-VIEW-025
test('ST-CURSOR-03 打っている間も同じ要素を指し、誤りがある間と図からの書き換えの後は消す', async ({
  page,
}) => {
  await putCursor(page, '甲');
  await expect(node(page, 'A')).toHaveClass(/pointed/);
  await page.keyboard.insertText('あ');
  await expect(node(page, 'A')).toContainText('あ');
  await expect(node(page, 'A')).toHaveClass(/pointed/);
  await expect(marks(page)).toContainText(['あ']);
  await editor(page).press('ControlOrMeta+End');
  await page.keyboard.insertText('\n  B --> [');
  await expect(page.locator('section[data-stale="true"]')).toBeVisible();
  await expect(pointed(page)).toHaveCount(0);
  await expect(marks(page)).toHaveCount(0);
  await write(page, SOURCE);
  await expect(node(page, 'C')).toHaveClass(/pointed/);
  await page.getByRole('button', { name: '四角のノードを足す' }).click();
  await page.keyboard.press('Escape');
  await expect(pointed(page)).toHaveCount(0);
});

// @verifies SPEC-VIEW-024
test('ST-CURSOR-04 画面の外の要素なら見える所まで動かし、見えていれば動かさない', async ({
  page,
}) => {
  const viewport = () => page.locator('.react-flow__viewport').getAttribute('style');
  await putCursor(page, '甲');
  await expect(node(page, 'A')).toHaveClass(/pointed/);
  const before = await viewport();
  await putCursor(page, '乙');
  await expect(node(page, 'B')).toHaveClass(/pointed/);
  expect(await viewport()).toBe(before);
  // 図を下へ大きく動かして、すべて見えなくする
  const pane = await page.locator('.react-flow__pane').boundingBox();
  if (!pane) throw new Error('見えない');
  await page.mouse.move(pane.x + 20, pane.y + 200);
  for (let i = 0; i < 3; i++) {
    await page.mouse.move(pane.x + 20, pane.y + 200);
    await page.mouse.down();
    await page.mouse.move(pane.x + pane.width - 20, pane.y + 200, { steps: 5 });
    await page.mouse.up();
  }
  await expect(node(page, 'A')).not.toBeInViewport();
  await putCursor(page, '丙');
  await expect(node(page, 'C')).toBeInViewport({ ratio: 0.99 });
});
