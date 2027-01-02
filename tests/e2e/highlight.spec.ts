import { expect, type Page, test } from '@playwright/test';
import { edges, editor, node, settled, write } from './helpers.ts';

const SOURCE = `flowchart TD
  A[同じ名前] -->|進む| B[同じ名前]
  subgraph S[枠の題]
    C
  end
  B --> C
${'  %% 間を空ける\n'.repeat(60)}  C --> Z
  Z[最後]`;

const marks = (page: Page) => page.locator('.cm-content .code-highlight');
const orange = 'rgb(224, 122, 31)';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, SOURCE);
  await expect(node(page, 'Z')).toBeInViewport({ ratio: 0.99 });
  await expect(edges(page)).toHaveCount(3);
});

// @verifies SPEC-VIEW-021 SPEC-VIEW-022
test('ST-HIGHLIGHT-01 ノード・矢印・枠を選ぶと、コードのその所まで動いて同じ色で強調する', async ({
  page,
}) => {
  // 書いた後のカーソルの所の強調を、先に消しておく
  await page.locator('.react-flow__pane').click({ position: { x: 5, y: 400 } });
  await expect(marks(page)).toHaveCount(0);
  // カーソルは最後の行にあるので、はじめの行は見えていない
  await node(page, 'B').click();
  await expect(marks(page)).toHaveText(['B[同じ名前]']);
  await expect(marks(page)).toBeInViewport();
  await expect(node(page, 'B').locator('.shape')).toHaveCSS('outline-color', orange);
  await expect(marks(page)).toHaveCSS('background-color', 'rgba(224, 122, 31, 0.3)');

  await node(page, 'Z').click();
  await expect(marks(page)).toHaveText(['Z[最後]']);
  await expect(marks(page)).toBeInViewport();

  await page.getByText('進む', { exact: true }).click();
  await expect(marks(page)).toHaveText(['-->|進む|']);
  await node(page, 'A').click({ modifiers: ['Shift'] });
  await expect(marks(page)).toHaveText(['A[同じ名前]', '-->|進む|']);

  await page.locator('.react-flow__node-caption').click();
  await expect(marks(page)).toHaveText(['subgraph S[枠の題]']);

  await page.locator('.react-flow__pane').click({ position: { x: 5, y: 400 } });
  await expect(marks(page)).toHaveCount(0);
});

// @verifies SPEC-VIEW-023
test('ST-HIGHLIGHT-02 選んでも、本文・カーソル・元に戻す履歴は変わらない', async ({ page }) => {
  await write(page, `${SOURCE}\n  %% 終わり`);
  const last = page.locator('.cm-line').last();
  // 続けて打つと、1 回の「元に戻す」にまとまるので、間を空ける
  await page.waitForTimeout(600);
  await page.keyboard.insertText('x');
  await node(page, 'A').click();
  await expect(marks(page)).toHaveText(['A[同じ名前]']);
  await expect(editor(page)).not.toBeFocused();
  // コードに戻ると、カーソルは元の所にある
  await page.waitForTimeout(600);
  await editor(page).focus();
  await page.keyboard.insertText('y');
  await expect(last).toHaveText('  %% 終わりxy');
  // 選んだことは履歴に入らず、1 回に 1 つずつ戻る
  await node(page, 'B').click();
  await expect(marks(page)).toHaveText(['B[同じ名前]']);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(last).toHaveText('  %% 終わりx');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(last).toHaveText('  %% 終わり');
});

// @verifies SPEC-VIEW-021 SPEC-VIEW-023
test('ST-HIGHLIGHT-03 コードを変えると強調も動き、消えたものの強調は残らない', async ({ page }) => {
  await write(page, 'flowchart TD\n  A[甲] --> B[乙]');
  // 前の図にも B がある。前の図にしかない Z が消えるまで待つ
  await expect(node(page, 'Z')).toHaveCount(0);
  await settled(node(page, 'B'));
  await node(page, 'B').click();
  await expect(marks(page)).toHaveText(['B[乙]']);
  // 名前を図から変えても、同じノードに付いている
  await node(page, 'B').dblclick();
  await page.keyboard.insertText('新しい名前');
  await page.keyboard.press('Enter');
  await expect(marks(page)).toHaveText(['B[新しい名前]']);
  // 書きかけで誤りがある間に選んでも、ずれた所は強調しない
  await page.waitForTimeout(600);
  await editor(page).press('ControlOrMeta+Home');
  await page.keyboard.insertText('[[[\n');
  await expect(page.locator('section[data-stale="true"]')).toBeVisible();
  await node(page, 'A').click();
  await expect(node(page, 'A').locator('.shape')).toHaveClass(/selected/);
  await expect(marks(page)).toHaveCount(0);
  // 誤りがなくなると付き、本文が前にずれても同じ所に付いている
  await page.keyboard.press('ControlOrMeta+z');
  await expect(marks(page)).toHaveText(['A[甲]']);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(node(page, 'B')).toContainText('乙');
  await expect(marks(page)).toHaveText(['A[甲]']);
  // 選んだものが消えると、強調も消える
  await page.keyboard.press('Delete');
  await expect(node(page, 'A')).toHaveCount(0);
  await expect(marks(page)).toHaveCount(0);
});
