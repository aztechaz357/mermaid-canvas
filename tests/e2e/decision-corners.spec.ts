import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { edges, node, settled, source, write } from './helpers.ts';

const SOURCE = `flowchart TD
  A[開始] --> B{問題は?}
  B -->|はい| C(直す)
  C --> B
  B -->|いいえ| D[完了]`;
const align = (page: Page) => page.getByRole('button', { name: '分岐を角に揃える' });

/** 線 `index` の端が、ひし形 `id` のどの角にあるか */
async function corner(page: Page, index: number, end: 'start' | 'end', id = 'B') {
  const path = edges(page).nth(index).locator('.react-flow__edge-path');
  const at = await path.evaluate((element, isStart) => {
    if (!(element instanceof SVGPathElement)) throw new Error('線ではない');
    const p = element.getPointAtLength(isStart ? 0 : element.getTotalLength());
    const matrix = element.getScreenCTM();
    if (!matrix) throw new Error('見えない');
    return { x: p.x * matrix.a + matrix.e, y: p.y * matrix.d + matrix.f };
  }, end === 'start');
  const box = await node(page, id).boundingBox();
  if (!box) throw new Error(`${id} が見えない`);
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  const corners = {
    上: [cx, box.y],
    右: [box.x + box.width, cy],
    下: [cx, box.y + box.height],
    左: [box.x, cy],
  };
  // 終わりの側は、矢印の先の分だけ短い
  const near = Object.entries(corners).find(
    ([, [x = 0, y = 0]]) => Math.hypot(x - at.x, y - at.y) < (end === 'start' ? 3 : 20),
  );
  return near?.[0] ?? '角ではない';
}

const corners = async (page: Page) => [
  await corner(page, 0, 'end'),
  await corner(page, 1, 'start'),
  await corner(page, 3, 'start'),
  await corner(page, 2, 'end'),
];

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, SOURCE);
  // はじめの見本の図でも D は「完了」なので、見本と文字の違う B を待つ
  await expect(node(page, 'B')).toHaveText('問題は?');
});

// @verifies SPEC-VIEW-038 SPEC-VIEW-039 SPEC-VIEW-040
test('ST-CORNER-01 押すと線が角に揃い、本文は変わらず、開き直しても残り、もう一度押すと戻る', async ({
  page,
}) => {
  await expect(align(page)).toHaveAttribute('aria-pressed', 'false');
  await settled(node(page, 'C'));
  const before = await page.locator('.react-flow__edge-path').first().getAttribute('d');
  await align(page).click();
  await expect(align(page)).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => corners(page)).toEqual(['上', '下', '右', '左']);
  const [b, c] = [await node(page, 'B').boundingBox(), await node(page, 'C').boundingBox()];
  if (!b || !c) throw new Error('見えない');
  expect(Math.abs(b.x + b.width / 2 - c.x - c.width / 2)).toBeLessThan(1);
  expect(await source(page)).toBe(SOURCE);

  await page.reload();
  await expect(align(page)).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => corners(page)).toEqual(['上', '下', '右', '左']);
  await align(page).click();
  await expect
    .poll(() => page.locator('.react-flow__edge-path').first().getAttribute('d'))
    .toBe(before);
});

// @verifies SPEC-VIEW-038 SPEC-VIEW-039
test('ST-CORNER-02 ノードを動かしている間も、離した後も、線は角に付いたままになる', async ({
  page,
}) => {
  await align(page).click();
  await expect.poll(() => corners(page)).toEqual(['上', '下', '右', '左']);
  await settled(node(page, 'D'));
  const box = await node(page, 'D').boundingBox();
  if (!box) throw new Error('見えない');
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + 90, box.y + 30, { steps: 5 });
  expect(await corner(page, 3, 'start')).toBe('右');
  await page.mouse.up();
  await expect.poll(() => source(page)).toContain('D@{ x:');
  await expect.poll(() => corners(page)).toEqual(['上', '下', '右', '左']);
});

// @verifies SPEC-VIEW-040
test('ST-CORNER-03 SVG に、画面と同じ線が出る', async ({ page }) => {
  await align(page).click();
  await expect.poll(() => corners(page)).toEqual(['上', '下', '右', '左']);
  const shown = await page
    .locator('.react-flow__edge-path')
    .evaluateAll((paths) => paths.map((p) => p.getAttribute('d') ?? ''));
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'SVG で書き出す' }).click(),
  ]);
  const svg = await readFile(await file.path(), 'utf8');
  expect(shown).toHaveLength(4);
  for (const d of shown) expect(svg).toContain(`d="${d}"`);
});

// @verifies SPEC-VIEW-038 SPEC-VIEW-040
test('ST-CORNER-04 状態遷移図の choice でも使え、分岐のない図ではボタンを出さない', async ({
  page,
}) => {
  await write(
    page,
    'stateDiagram-v2\n  state c <<choice>>\n  A --> c\n  c --> B: はい\n  c --> D: いいえ',
  );
  await expect(node(page, 'c')).toBeVisible();
  await align(page).click();
  await expect.poll(() => corner(page, 1, 'start', 'c')).toBe('下');
  await expect.poll(() => corner(page, 2, 'start', 'c')).toBe('右');
  await write(page, 'flowchart TD\n  A --> E');
  await expect(node(page, 'E')).toBeVisible();
  await expect(align(page)).toHaveCount(0);
});

// @verifies SPEC-VIEW-041 SPEC-VIEW-042
test('ST-FLOW-01 流れに揃えると戻る線も下から出て上に入り、分岐とは別に残り、もう一度押すと戻る', async ({
  page,
}) => {
  const flow = page.getByRole('button', { name: '流れに揃える' });
  const loop = 'flowchart TD\n  A --> B\n  B --> C\n  C --> A';
  await write(page, loop);
  await expect(node(page, 'C')).toHaveText('C');
  await expect(node(page, 'D')).toHaveCount(0);
  await expect(align(page)).toHaveCount(0);
  await settled(node(page, 'C'));

  /** 戻る線 C → A の両端の、C の下と A の上からの離れ具合 */
  const gaps = async () => {
    const path = edges(page).nth(2).locator('.react-flow__edge-path');
    const [start = 0, end = 0] = await path.evaluate((element) => {
      if (!(element instanceof SVGPathElement)) throw new Error('線ではない');
      const matrix = element.getScreenCTM();
      if (!matrix) throw new Error('見えない');
      return [0, element.getTotalLength()].map(
        (at) => element.getPointAtLength(at).y * matrix.d + matrix.f,
      );
    });
    const [a, c] = [await node(page, 'A').boundingBox(), await node(page, 'C').boundingBox()];
    if (!a || !c) throw new Error('見えない');
    return Math.max(Math.abs(start - c.y - c.height), Math.abs(end - a.y));
  };
  expect(await gaps()).toBeGreaterThan(20);
  await flow.click();
  await expect(flow).toHaveAttribute('aria-pressed', 'true');
  // 終わりの側は、矢印の先の分だけ短い
  await expect.poll(gaps).toBeLessThan(20);
  expect(await source(page)).toBe(loop);

  await write(page, SOURCE);
  await expect(align(page)).toHaveAttribute('aria-pressed', 'false');
  await align(page).click();
  await expect.poll(() => corners(page)).toEqual(['上', '下', '右', '左']);
  await page.reload();
  await expect(align(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(flow).toHaveAttribute('aria-pressed', 'true');

  await flow.click();
  await expect(flow).toHaveAttribute('aria-pressed', 'false');
  await expect(align(page)).toHaveAttribute('aria-pressed', 'true');
});
