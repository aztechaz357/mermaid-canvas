import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { edges, leaveBar, node, source, write } from './helpers.ts';

const SOURCE =
  'stateDiagram-v2\n  [*] --> Idle\n  Idle : 待機中\n  Idle --> Run : 開始\n  Run --> [*]';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function centerOf(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error('見えない');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, SOURCE);
  await expect(edges(page)).toHaveCount(3);
  await expect(node(page, 'root_end')).toBeInViewport({ ratio: 0.99 });
});

// @verifies SPEC-STATE-001 SPEC-STATE-002
test('ST-STATE-01 状態・開始・終了と、矢印の文字を表示する', async ({ page }) => {
  await expect(node(page, 'Idle')).toHaveText('待機中');
  await expect(node(page, 'Run')).toHaveText('Run');
  await expect(node(page, 'root_start').locator('.shape-start')).toBeVisible();
  await expect(node(page, 'root_end').locator('.shape-end')).toBeVisible();
  await expect(edges(page).nth(1).locator('tspan')).toHaveText('開始');
  // フローチャートだけの形は出さない
  await expect(button(page, '四角のノードを足す')).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('');
});

// @verifies SPEC-STATE-003
test('ST-STATE-02 状態を足して文字を入れ、つなぎ、矢印に文字を付ける', async ({ page }) => {
  await button(page, '状態を足す').click();
  await page.keyboard.insertText('異常');
  await page.keyboard.press('Enter');
  await expect(node(page, 'N1')).toHaveText('異常');

  await node(page, 'Run').hover();
  const from = await centerOf(node(page, 'Run').locator('.react-flow__handle-bottom.source'));
  const to = await centerOf(node(page, 'N1'));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
  await expect(edges(page)).toHaveCount(4);
  expect(await source(page)).toBe(`${SOURCE}\n  N1 : 異常\n  Run --> N1`);
});

// @verifies SPEC-STATE-004
test('ST-STATE-03 選んだ状態を、開始と終了につなぐ', async ({ page }) => {
  await expect(button(page, '開始からつなぐ')).toHaveCount(0);
  await node(page, 'Run').click();
  await button(page, '開始からつなぐ').click();
  await expect(edges(page)).toHaveCount(4);
  await node(page, 'Idle').click();
  await button(page, '終了へつなぐ').click();
  await expect(edges(page)).toHaveCount(5);
  expect(await source(page)).toBe(`${SOURCE}\n  [*] --> Run\n  Idle --> [*]`);
  await leaveBar(page);
  // 開始と終了そのものには、出さない
  await node(page, 'root_start').click();
  await expect(button(page, '開始からつなぐ')).toHaveCount(0);
});

// @verifies SPEC-STATE-009
test('ST-STATE-07 枠の中の状態を、その枠の開始と終了につなぐ', async ({ page }) => {
  await write(page, 'stateDiagram-v2\n  state O {\n    A --> B\n  }\n  B --> C');
  await expect(edges(page)).toHaveCount(2);
  await node(page, 'C').click();
  await expect(button(page, '開始からつなぐ')).toBeVisible();
  await expect(button(page, '枠の開始からつなぐ')).toHaveCount(0);
  await node(page, 'A').click();
  await button(page, '枠の開始からつなぐ').click();
  await expect(node(page, 'O_start').locator('.shape-start')).toBeVisible();
  await leaveBar(page);
  await node(page, 'B').click();
  await button(page, '枠の終了へつなぐ').click();
  await expect(node(page, 'O_end').locator('.shape-end')).toBeVisible();
  expect(await source(page)).toBe(
    'stateDiagram-v2\n  state O {\n    A --> B\n    [*] --> A\n    B --> [*]\n  }\n  B --> C',
  );
});

// @verifies SPEC-STATE-003 SPEC-STATE-005
test('ST-STATE-04 文字を変え、消して、元に戻せる', async ({ page }) => {
  await node(page, 'Run').dblclick();
  await page.keyboard.insertText('動作中');
  await page.keyboard.press('Enter');
  await expect(node(page, 'Run')).toHaveText('動作中');
  expect(await source(page)).toContain('Run : 動作中');
  await node(page, 'Idle').click();
  await page.keyboard.press('Delete');
  await expect(node(page, 'Idle')).toHaveCount(0);
  await expect(node(page, 'Run')).toHaveText('動作中');
  await page.keyboard.press('ControlOrMeta+Z');
  await page.keyboard.press('ControlOrMeta+Z');
  expect(await source(page)).toBe(SOURCE);
});

// @verifies SPEC-STATE-006 SPEC-STATE-007
test('ST-STATE-05 できない操作と、表示できない書き方は、理由を出す', async ({ page }) => {
  const status = page.getByRole('status');
  const { x, y } = await centerOf(node(page, 'Run'));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 30, { steps: 5 });
  await page.mouse.up();
  await expect(status).toContainText('位置の書き方がない');
  await node(page, 'root_start').dblclick();
  await expect(status).toContainText('文字を付けられません');
  expect(await source(page)).toBe(SOURCE);

  await write(page, `${SOURCE}\n  state Outer {\n    In\n  }\n  note right of Run : メモ`);
  await expect(node(page, 'In')).toBeVisible();
  await expect(page.locator('.react-flow__node-frame[data-id="Outer"]')).toHaveText('Outer');
  await expect(page.locator('.react-flow__node-note')).toHaveText(['メモ']);
  await expect(status).toHaveText('');
});

// @verifies SPEC-STATE-002 SPEC-STATE-008
test('ST-STATE-06 画像に書き出し、本物の Mermaid で確かめる', async ({ page }) => {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'SVG で書き出す').click(),
  ]);
  const svg = await readFile(await file.path(), 'utf8');
  expect(svg).toContain('待機中');
  expect(svg.match(/<ellipse/g)).toHaveLength(3);
  await button(page, 'Mermaid で確認').click();
  const picture = page.getByRole('dialog').getByRole('img');
  await expect
    .poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(50);
});
