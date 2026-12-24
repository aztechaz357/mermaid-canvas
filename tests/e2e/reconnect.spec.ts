import { expect, type Page, test } from '@playwright/test';
import { edges, node, source, write } from './helpers.ts';

const code = `flowchart TD
  A[甲] -.->|はい| B[乙]
  %% 残すコメント
  A --> C[丙]
  D[丁]
  linkStyle 0 stroke:red`;
const end = (page: Page, side: 'from' | 'to') => page.locator(`.edge-end[data-side="${side}"]`);
const selected = (page: Page) => page.locator('.react-flow__edge.selected');

async function centerOf(page: Page, id: string) {
  const box = await node(page, id).boundingBox();
  if (!box) throw new Error(`${id} が見えない`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
/** 端の丸を引いて、`to` の上まで動かす。離さない */
async function pull(page: Page, side: 'from' | 'to', to: { x: number; y: number }) {
  await end(page, side).hover();
  await page.mouse.down();
  await page.mouse.move(to.x - 8, to.y - 8, { steps: 6 });
  await page.mouse.move(to.x, to.y, { steps: 3 });
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, code);
  await expect(node(page, 'D')).toHaveText('丁');
  await expect(end(page, 'to')).toHaveCount(0);
  await page.locator('.edge-label').click();
  await expect(end(page, 'to')).toBeVisible();
});

// @verifies SPEC-EDIT-014 SPEC-EDIT-015
test('ST-RECONNECT-01 矢印の先と始まりを別のノードへ引いて付け替え、元に戻してやり直す', async ({
  page,
}) => {
  await pull(page, 'to', await centerOf(page, 'D'));
  await expect(page.locator('.reconnecting rect')).toHaveCount(1);
  await page.mouse.up();
  const first = code.replace('B[乙]', 'D\n  B[乙]');
  await expect.poll(() => source(page)).toBe(first);
  // 選んだままなので、続けて反対の端も引ける
  await expect(selected(page)).toHaveCount(1);
  await expect(page.locator('.edge-label')).toHaveText('はい');
  await expect(edges(page)).toHaveCount(2);
  await pull(page, 'from', await centerOf(page, 'C'));
  await page.mouse.up();
  const second = first.replace('A[甲] -.->', 'A[甲]\n  C -.->');
  await expect.poll(() => source(page)).toBe(second);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(first);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(code);
  await page.keyboard.press('ControlOrMeta+y');
  await expect.poll(() => source(page)).toBe(first);
});

// @verifies SPEC-EDIT-016
test('ST-RECONNECT-02 何もない所や同じノードで離すか、Escape を押すと、何も変えない', async ({
  page,
}) => {
  const pane = await page.locator('.react-flow__pane').boundingBox();
  if (!pane) throw new Error('図が見えない');
  await pull(page, 'to', { x: pane.x + pane.width - 40, y: pane.y + pane.height - 60 });
  await expect(page.locator('.reconnecting path')).toHaveCount(1);
  await page.mouse.up();
  await expect(page.locator('.reconnecting')).toHaveCount(0);
  await pull(page, 'to', await centerOf(page, 'B'));
  await page.mouse.up();
  await pull(page, 'to', await centerOf(page, 'D'));
  await page.keyboard.press('Escape');
  await expect(page.locator('.reconnecting')).toHaveCount(0);
  await page.mouse.up();
  await expect(selected(page)).toHaveCount(1);
  expect(await source(page)).toBe(code);
  // もう片方の端のノードでは、理由を出す
  await pull(page, 'to', await centerOf(page, 'A'));
  await page.mouse.up();
  await expect(page.getByText('自分自身にはつなげません')).toBeVisible();
  expect(await source(page)).toBe(code);
});

// @verifies SPEC-EDIT-014
test('ST-RECONNECT-03 端の丸は、フローチャートの矢印を 1 本だけ選んだときに出る', async ({
  page,
}) => {
  await node(page, 'D').click({ modifiers: ['Control'] });
  await expect(end(page, 'to')).toHaveCount(0);
  await write(page, 'stateDiagram-v2\n  s1 --> s2: 進む');
  // 前の図の矢印を押さないように、変わるのを待つ
  await expect(page.locator('.edge-label')).toHaveText('進む');
  await page.locator('.edge-label').click();
  await expect(selected(page)).toHaveCount(1);
  await expect(end(page, 'to')).toHaveCount(0);
});
