import { expect, type Page, test } from '@playwright/test';
import { edges, editor, node, source, write } from './helpers.ts';

const field = (page: Page) => page.getByRole('textbox', { name: 'ラベル' });
const addButton = (page: Page, shape: string) =>
  page.getByRole('button', { name: `${shape}のノードを足す` });

/** ノードの中心から見た位置（-0.5〜0.5）を、画面の座標にする。 */
async function pointOn(page: Page, id: string, dx = 0, dy = 0) {
  const box = await node(page, id).boundingBox();
  if (!box) throw new Error(`${id} が見えない`);
  return { x: box.x + box.width * (0.5 + dx), y: box.y + box.height * (0.5 + dy) };
}

async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, 'flowchart TD\n  A[甲] --> B[乙]\n  A --> C[丙]');
  await expect(node(page, 'C')).toHaveText('丙');
});

for (const [shape, written] of [
  ['四角', 'N1[確認]'],
  ['角丸', 'N1(確認)'],
  ['ひし形', 'N1{確認}'],
] as const) {
  test(`ST-ADD-01 ${shape}のノードを足し、続けてラベルを書ける`, async ({ page }) => {
    await addButton(page, shape).click();
    await expect(field(page)).toBeFocused();
    await page.keyboard.insertText('確認');
    await page.keyboard.press('Enter');
    await expect(node(page, 'N1')).toHaveText('確認');
    expect(await source(page)).toBe(`flowchart TD\n  A[甲] --> B[乙]\n  A --> C[丙]\n  ${written}`);
  });
}

test('ST-ADD-02 続けて足しても、ID が重ならない', async ({ page }) => {
  for (const id of ['N1', 'N2']) {
    await addButton(page, '四角').click();
    await expect(field(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(node(page, id)).toBeVisible();
  }
});

test('ST-ADD-03 本文に誤りがある間は足せず、理由が出る', async ({ page }) => {
  await write(page, 'flowchart TD\n  A[甲');
  await addButton(page, '四角').click();
  await expect(page.getByRole('status')).toContainText('先に本文の誤り');
  expect(await source(page)).toBe('flowchart TD\n  A[甲');
});

test('ST-CONNECT-01 ノードの端から引いて、別のノードの上で離すとつながる', async ({ page }) => {
  // 端の小さな点ではなく、ノードの上ならどこで離してもよい
  await drag(page, await pointOn(page, 'B', 0, 0.5), await pointOn(page, 'C', 0.2, 0.2));
  await expect(edges(page)).toHaveCount(3);
  expect(await source(page)).toBe('flowchart TD\n  A[甲] --> B[乙]\n  A --> C[丙]\n  B --> C');
});

test('ST-CONNECT-02 LR では、右端から引く', async ({ page }) => {
  await write(page, 'flowchart LR\n  A[甲] --> B[乙]\n  A --> C[丙]');
  await expect
    .poll(async () => (await pointOn(page, 'B')).x - (await pointOn(page, 'A')).x)
    .toBeGreaterThan(30);
  await drag(page, await pointOn(page, 'B', 0.5, 0), await pointOn(page, 'C'));
  expect(await source(page)).toContain('\n  B --> C');
});

test('ST-CONNECT-03 何もない場所や自分の上で離すと、何も起きない', async ({ page }) => {
  const before = await source(page);
  const start = await pointOn(page, 'B', 0, 0.5);
  await drag(page, start, { x: start.x, y: start.y + 120 });
  await drag(page, start, await pointOn(page, 'B', 0.2, -0.2));
  await page.waitForTimeout(300);
  expect(await source(page)).toBe(before);
  await expect(edges(page)).toHaveCount(2);
});

test('ST-CONNECT-04 1 回の Ctrl+Z で、つなぐ前に戻る', async ({ page }) => {
  const before = await source(page);
  await drag(page, await pointOn(page, 'B', 0, 0.5), await pointOn(page, 'C'));
  await expect(edges(page)).toHaveCount(3);
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+Z');
  await expect(edges(page)).toHaveCount(2);
  expect(await source(page)).toBe(before);
});
