import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { node, source, write } from './helpers.ts';

const LONG = Array.from({ length: 30 }, (_, i) => `  N${i} --> N${i + 1}`).join('\n');
const SOURCE = `flowchart LR\n${LONG}\n  subgraph S[倉庫]\n    N30\n  end\n  style N0 fill:#ff0000`;

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const toggle = (page: Page) => button(page, 'ミニマップ');
const map = (page: Page) => page.getByRole('img', { name: 'ミニマップ' });
const seen = (page: Page) => map(page).locator('.minimap-seen');
const boxOf = async (target: Locator) => {
  const box = await target.boundingBox();
  if (!box) throw new Error('見えない');
  return box;
};
const middle = async (target: Locator) => {
  const { x, y, width, height } = await boxOf(target);
  return { x: x + width / 2, y: y + height / 2 };
};
/** ノードが、図の欄の中央に出ている */
async function expectCentered(page: Page, id: string, slack: number) {
  await expect(async () => {
    const [at, center] = [await middle(node(page, id)), await middle(page.locator('.react-flow'))];
    expect(Math.abs(at.x - center.x)).toBeLessThan(slack);
    expect(Math.abs(at.y - center.y)).toBeLessThan(slack);
  }).toPass({ timeout: 5_000 });
}
/** ミニマップの中での、要素の場所 */
const inMap = (page: Page, id: string) => middle(map(page).locator(`[data-id="${id}"]`));

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, SOURCE);
  await expect(node(page, 'N30')).toBeInViewport({ ratio: 0.99 });
});

// @verifies SPEC-VIEW-028
test('ST-MINIMAP-01 図全体と今の範囲を縮めて出し、ズームと移動に合わせて動く', async ({ page }) => {
  await expect(map(page)).toHaveCount(0);
  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(map(page).locator('[data-id]')).toHaveCount(32);
  await expect(map(page).locator('.minimap-edge')).toHaveCount(30);
  await expect(map(page).locator('[data-id="N0"]')).toHaveCSS('fill', 'rgb(255, 0, 0)');
  const frame = await boxOf(map(page));
  for (const id of ['N0', 'N30', 'S']) {
    const at = await inMap(page, id);
    expect(at.x).toBeGreaterThan(frame.x);
    expect(at.x).toBeLessThan(frame.x + frame.width);
  }
  const wide = await boxOf(seen(page));
  for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Zoom In' }).click();
  await expect.poll(async () => (await boxOf(seen(page))).width).toBeLessThan(wide.width / 2);
  const before = await boxOf(seen(page));
  const pane = await boxOf(page.locator('.react-flow'));
  await page.mouse.move(pane.x + 300, pane.y + pane.height - 200);
  await page.mouse.down();
  await page.mouse.move(pane.x + 100, pane.y + pane.height - 200, { steps: 5 });
  await page.mouse.up();
  // 図を左へ引くと、見えている範囲は右へ動く
  await expect.poll(async () => (await boxOf(seen(page))).x).toBeGreaterThan(before.x);
});

// @verifies SPEC-VIEW-029
test('ST-MINIMAP-02 押した所と引いた先へ移り、拡大率・選択・本文は変わらない', async ({ page }) => {
  await node(page, 'N15').click();
  await toggle(page).click();
  for (let i = 0; i < 10; i++) await page.getByRole('button', { name: 'Zoom In' }).click();
  const { width } = await boxOf(node(page, 'N15'));
  const first = await inMap(page, 'N0');
  await page.mouse.click(first.x, first.y);
  await expectCentered(page, 'N0', 60);
  expect((await boxOf(node(page, 'N0'))).width).toBeCloseTo(width, 0);

  // 引いている間は縮尺を変えないので、押したときの場所にそのまま移る
  const [from, to] = [await inMap(page, 'N0'), await inMap(page, 'N20')];
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, to.y, { steps: 4 });
  await expectCentered(page, 'N10', 60);
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await expectCentered(page, 'N20', 60);
  await page.mouse.up();
  await page.mouse.move(from.x, from.y);
  await expectCentered(page, 'N20', 60);
  await expect(node(page, 'N15').locator('.shape')).toHaveClass(/selected/);
  expect(await source(page)).toBe(SOURCE);
});

/** 開いたときと閉じたときで、書き出した中身がまったく同じ */
async function expectSameImage(page: Page, name: 'SVG' | 'PNG') {
  const save = async () => {
    const download = page.waitForEvent('download');
    await button(page, `${name} で書き出す`).click();
    return readFile(await (await download).path());
  };
  await write(page, 'flowchart LR\n  A[甲] --> B[乙]');
  await expect(node(page, 'B')).toHaveText('乙');
  const closed = await save();
  await toggle(page).click();
  await expect(map(page)).toBeVisible();
  expect((await save()).equals(closed)).toBe(true);
}

// @verifies SPEC-VIEW-030
test('ST-MINIMAP-03 ミニマップを開いていても、SVG に入らない', async ({ page }) => {
  await expectSameImage(page, 'SVG');
});

// @verifies SPEC-VIEW-030
test('ST-MINIMAP-05 ミニマップを開いていても、PNG に入らない', async ({ page }) => {
  await expectSameImage(page, 'PNG');
});

// @verifies SPEC-VIEW-030
test('ST-MINIMAP-06 閉じると、ミニマップのあった所も図として押せる', async ({ page }) => {
  await toggle(page).click();
  const place = await middle(map(page));
  await toggle(page).click();
  await expect(map(page)).toHaveCount(0);
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
  await node(page, 'N15').click();
  await expect(node(page, 'N15').locator('.shape')).toHaveClass(/selected/);
  await page.mouse.click(place.x, place.y);
  await expect(node(page, 'N15').locator('.shape')).not.toHaveClass(/selected/);
});

// @verifies SPEC-VIEW-028
test('ST-MINIMAP-04 どの図種でも、要素がミニマップに出る', async ({ page }) => {
  await toggle(page).click();
  // 前の図の数と見分けられるように、続けて同じ数にしない
  const samples: [string, number][] = [
    ['sequenceDiagram\n  participant A\n  A->>B: こんにちは', 2],
    ['mindmap\n  root\n    A\n    B', 3],
    ['classDiagram\n  A <|-- B', 2],
    ['journey\n  section 朝\n    起きる: 3: 私', 1],
    ['gantt\n  dateFormat YYYY-MM-DD\n  A :a1, 2024-01-01, 3d\n  B :after a1, 2d', 2],
    ['stateDiagram-v2\n  [*] --> A\n  A --> [*]', 3],
    ['timeline\n  2024 : 公開', 2],
  ];
  for (const [code, count] of samples) {
    await write(page, code);
    await expect(map(page).locator('[data-id]'), code).toHaveCount(count);
    await expect(seen(page)).toBeVisible();
  }
});
