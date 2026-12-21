import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { edges, node, source, write } from './helpers.ts';

const SOURCE = `mindmap
    root((中心))
        A[四角]
            B
        C`;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function centerOf(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error('見えない');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
/** 枝をつかんで、ほかの枝の上で離す */
async function dropOn(page: Page, from: Locator, to: Locator) {
  const [a, b] = [await centerOf(from), await centerOf(to)];
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 10 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, SOURCE);
  await expect(edges(page)).toHaveCount(3);
  await expect(node(page, 'n:C')).toBeInViewport({ ratio: 0.99 });
});

// @verifies SPEC-MIND-001 SPEC-MIND-007
test('ST-MIND-01 根を真ん中に置き、枝を左右に広げ、形を出す', async ({ page }) => {
  const root = await centerOf(node(page, 'n:root'));
  const a = await centerOf(node(page, 'n:A'));
  const c = await centerOf(node(page, 'n:C'));
  // 本物と同じく、はじめの枝は右、残りは左
  expect(a.x).toBeGreaterThan(root.x);
  expect(c.x).toBeLessThan(root.x);
  expect((await centerOf(node(page, 'n:B'))).x).toBeGreaterThan(a.x);
  await expect(node(page, 'n:root').locator('.shape')).toHaveClass(/shape-circle/);
  await expect(node(page, 'n:A').locator('.shape')).toHaveClass(/shape-rectangle/);
  // 線に矢印の先は付けない
  await expect(edges(page).locator('[marker-end]')).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('');

  await write(page, `${SOURCE}\n            ::icon(fa fa-book)`);
  await expect(page.getByRole('status')).toContainText('アイコン');
});

// @verifies SPEC-MIND-002 SPEC-MIND-006
test('ST-MIND-02 選んだ枝の下と、となりに枝を足す。字下げの幅はそろえる', async ({ page }) => {
  await node(page, 'n:A').click();
  await button(page, '+ 子').click();
  await page.keyboard.insertText('子');
  await page.keyboard.press('Enter');
  await expect(node(page, 'n:子')).toHaveText('子');
  expect(await source(page)).toBe(
    `${SOURCE.replace('            B', '            B\n            子')}`,
  );

  await node(page, 'n:C').click();
  await button(page, '+ となり').click();
  await page.keyboard.insertText('隣');
  await page.keyboard.press('Enter');
  await expect(node(page, 'n:隣')).toHaveText('隣');
  expect(await source(page)).toMatch(/ {8}C\n {8}隣$/);
});

// @verifies SPEC-MIND-002
test('ST-MIND-03 見出しだけの本文に、根を足せる', async ({ page }) => {
  await write(page, 'mindmap');
  await button(page, '+ 根').click();
  await page.keyboard.insertText('はじめ');
  await page.keyboard.press('Enter');
  await expect(node(page, 'n:はじめ')).toHaveText('はじめ');
  // 根のとなりは足せない
  await node(page, 'n:はじめ').click();
  await expect(button(page, '+ となり')).toHaveCount(0);
  await expect(button(page, '+ 子')).toBeVisible();
});

// @verifies SPEC-MIND-003
test('ST-MIND-04 枝をダブルクリックして、文字を変える', async ({ page }) => {
  await node(page, 'n:A').dblclick();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('新しい 名前');
  await page.keyboard.press('Enter');
  await expect(node(page, 'n:A')).toHaveText('新しい 名前');
  expect(await source(page)).toContain('        A["新しい 名前"]\n');
});

// @verifies SPEC-MIND-004
test('ST-MIND-05 枝をほかの枝の上で離すと、下の枝ごとその下へ移る', async ({ page }) => {
  await dropOn(page, node(page, 'n:A'), node(page, 'n:C'));
  await expect
    .poll(() => source(page))
    .toBe('mindmap\n    root((中心))\n        C\n            A[四角]\n                B');
  // 何もない所で離すと、理由が出て、元に戻る
  await dropOn(page, node(page, 'n:B'), page.locator('.react-flow__pane'));
  await expect(page.getByRole('status')).toContainText('ほかの枝の上で離す');
});

// @verifies SPEC-MIND-005
test('ST-MIND-06 枝を消すと下の枝も消え、根は消せない', async ({ page }) => {
  await node(page, 'n:A').click();
  await page.keyboard.press('Delete');
  await expect(node(page, 'n:B')).toHaveCount(0);
  expect(await source(page)).toBe('mindmap\n    root((中心))\n        C');

  await node(page, 'n:root').click();
  await page.keyboard.press('Delete');
  await expect(page.getByRole('status')).not.toHaveText('');
  await expect(node(page, 'n:root')).toBeVisible();
});

// @verifies SPEC-MIND-008
test('ST-MIND-07 SVG に書き出し、本物の Mermaid でも描ける', async ({ page }) => {
  const downloading = page.waitForEvent('download');
  await button(page, 'SVG で書き出す').click();
  const svg = await readFile(await (await downloading).path(), 'utf8');
  for (const part of ['中心', '四角', '>B<', '>C<']) expect(svg).toContain(part);

  await button(page, 'Mermaid で確認').click();
  await expect(page.getByRole('dialog').getByRole('img')).toBeVisible();
});
