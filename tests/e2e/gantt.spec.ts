import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { node, source, write } from './helpers.ts';

const SOURCE = `gantt
    title 計画
    dateFormat YYYY-MM-DD
    section 設計
        調べる :done, a1, 2024-01-01, 3d
        書く :active, after a1, 5d
    section 作る
        作る :crit, b1, 2024-01-10, 2024-01-20
        出す :milestone, m1, 2024-01-22, 0d`;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const status = (page: Page) => page.getByRole('status');
async function boxOf(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error('見えない');
  return box;
}
/** 1 日分の横の長さ。3 日の棒から求める */
const dayWidth = async (page: Page) => (await boxOf(node(page, 't:a1'))).width / 3;
/** `target` の右から `right` の所をつかんで、横に引く。`check` は、離す前に見ること */
async function drag(
  page: Page,
  target: Locator,
  days: number,
  right: number | null = null,
  check = async () => {},
) {
  const box = await boxOf(target);
  const x = right === null ? box.x + box.width / 2 : box.x + box.width - right;
  const y = box.y + box.height / 2;
  const by = days * (await dayWidth(page));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + by, y, { steps: 10 });
  await check();
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, SOURCE);
  await expect(node(page, 't:m1')).toBeInViewport({ ratio: 0.99 });
});

// @verifies SPEC-GANTT-001 SPEC-GANTT-002 SPEC-GANTT-007
test('ST-GANTT-01 日付に合わせて棒を並べ、区分と目盛りを出す', async ({ page }) => {
  const [a, b, c] = [
    await boxOf(node(page, 't:a1')),
    await boxOf(node(page, 't:task1')),
    await boxOf(node(page, 't:b1')),
  ];
  expect(b.x).toBeCloseTo(a.x + a.width, 0);
  expect(b.y).toBeGreaterThan(a.y);
  expect(c.width / a.width).toBeCloseTo(10 / 3, 1);
  const chart = page.locator('.gantt-chart');
  for (const text of ['計画', '設計', '作る', '2024-01-01'])
    await expect(chart.getByText(text, { exact: true })).toHaveCount(1);
  const look = (id: string) =>
    node(page, id)
      .locator('.task-bar')
      .evaluate((e) => `${getComputedStyle(e).fill} ${getComputedStyle(e).stroke}`);
  expect(new Set([await look('t:a1'), await look('t:task1'), await look('t:b1')]).size).toBe(3);
  await expect(node(page, 't:m1').locator('polygon')).toHaveCount(1);
  await expect(status(page)).toHaveText('');

  await write(page, `${SOURCE}\n    click a1 href "https://example.com"`);
  await expect(status(page)).toContainText('click');
});

// @verifies SPEC-GANTT-004 SPEC-GANTT-005
test('ST-GANTT-02 棒を引くと始まりの日が変わり、after のタスクもついてくる', async ({ page }) => {
  await drag(page, node(page, 't:a1'), 2, null, async () => {
    // 引いている間は、日付が出て、本文は変わらない
    await expect(node(page, 't:a1').locator('.task-span')).toHaveText('2024-01-03 → 2024-01-06');
    expect(await source(page)).toBe(SOURCE);
  });
  await expect.poll(() => source(page)).toBe(SOURCE.replace('2024-01-01', '2024-01-03'));
  await expect(node(page, 't:task1').locator('.task')).toHaveAttribute(
    'title',
    '2024-01-06 → 2024-01-11',
  );
  await expect(page.locator('.task-span')).toHaveCount(0);
});

// @verifies SPEC-GANTT-004 SPEC-GANTT-006
test('ST-GANTT-03 右の端を引くと、長さか終わりの日が変わる', async ({ page }) => {
  await drag(page, node(page, 't:task1'), 2, 1);
  const longer = SOURCE.replace('after a1, 5d', 'after a1, 7d');
  await expect.poll(() => source(page)).toBe(longer);
  await drag(page, node(page, 't:b1'), -3, 1);
  await expect.poll(() => source(page)).toBe(longer.replace('2024-01-20', '2024-01-17'));
});

// @verifies SPEC-GANTT-004
test('ST-GANTT-04 after で決めた始まりは、引いても動かさず、理由を出す', async ({ page }) => {
  await drag(page, node(page, 't:task1'), 2);
  await expect(status(page)).toContainText('after');
  expect(await source(page)).toBe(SOURCE);
});

// @verifies SPEC-GANTT-003
test('ST-GANTT-05 タスクを足し、名前を変え、並べ替え、消す', async ({ page }) => {
  await node(page, 't:task1').click();
  await button(page, '+ 下にタスク').click();
  await page.keyboard.insertText('見直す');
  await page.keyboard.press('Enter');
  const line = '        見直す :N1, 2024-01-09, 1d';
  const written = '        書く :active, after a1, 5d';
  await expect.poll(() => source(page)).toBe(SOURCE.replace(written, `${written}\n${line}`));

  await button(page, '上へ').click();
  await expect.poll(() => source(page)).toBe(SOURCE.replace(written, `${line}\n${written}`));
  await button(page, '下へ').click();
  await button(page, '下へ').click();
  const section = '    section 作る';
  await expect.poll(() => source(page)).toBe(SOURCE.replace(section, `${section}\n${line}`));

  await page.keyboard.press('Delete');
  await expect.poll(() => source(page)).toBe(SOURCE);

  await node(page, 't:b1').dblclick();
  await page.keyboard.insertText('組み立てる');
  await page.keyboard.press('Enter');
  await expect.poll(() => source(page)).toBe(SOURCE.replace('作る :crit', '組み立てる :crit'));
});

// @verifies SPEC-GANTT-003
test('ST-GANTT-06 ほかのタスクが指すタスクは消さずに、理由を出す', async ({ page }) => {
  await node(page, 't:a1').click();
  await page.keyboard.press('Delete');
  await expect(status(page)).toContainText('指しています');
  expect(await source(page)).toBe(SOURCE);
});

// @verifies SPEC-GANTT-003
test('ST-GANTT-07 見出しだけの本文に、はじめのタスクを足す', async ({ page }) => {
  await write(page, 'gantt\n    dateFormat YYYY-MM-DD');
  await button(page, '+ タスク').click();
  await page.keyboard.insertText('はじめ');
  await page.keyboard.press('Enter');
  await expect(node(page, 't:N1')).toContainText('はじめ');
  expect(await source(page)).toMatch(/\n {4}はじめ :N1, \d{4}-\d\d-\d\d, 1d$/);
});

// @verifies SPEC-GANTT-010 SPEC-GANTT-002 SPEC-GANTT-008
test('ST-GANTT-11 選んだタスクの状態を見て、付け外しし、読み直しても色が残る', async ({ page }) => {
  const task = node(page, 't:task1');
  const [done, active, crit] = ['完了', '進行中', '重要'].map((name) => button(page, name));
  if (!done || !active || !crit) throw new Error('ボタンがない');
  const look = () => task.locator('.task-bar').evaluate((e) => getComputedStyle(e).fill);
  await expect(done).toHaveCount(0);
  await task.click();
  await expect(active).toHaveAttribute('aria-pressed', 'true');
  await expect(done).toHaveAttribute('aria-pressed', 'false');
  await expect(crit).toHaveAttribute('aria-pressed', 'false');
  const activeLook = await look();

  await crit.click();
  await expect(crit).toHaveAttribute('aria-pressed', 'true');
  await expect(active).toHaveAttribute('aria-pressed', 'true');
  const both = SOURCE.replace(':active, after', ':active, crit, after');
  expect(await source(page)).toBe(both);
  await active.click();
  await expect(active).toHaveAttribute('aria-pressed', 'false');
  await done.click();
  await expect(done).toHaveAttribute('aria-pressed', 'true');
  const changed = SOURCE.replace(':active, after', ':crit, done, after');
  expect(await source(page)).toBe(changed);
  const doneLook = await look();
  expect(doneLook).not.toBe(activeLook);
  await expect(task.locator('.task')).toHaveAttribute('title', '2024-01-04 → 2024-01-09');

  const waiting = page.waitForEvent('download');
  await button(page, 'SVG で書き出す').click();
  const svg = await readFile(await (await waiting).path(), 'utf8');
  // SVG は色を 16 進数で書く
  const hex = (doneLook.match(/\d+/g) ?? []).map((n) => Number(n).toString(16).padStart(2, '0'));
  expect(svg.split(`#${hex.join('')}`)).toHaveLength(3);

  await page.reload();
  await expect.poll(look).toBe(doneLook);
  expect(await source(page)).toBe(changed);
});

// @verifies SPEC-GANTT-010
test('ST-GANTT-12 状態の変更を、元に戻してやり直す', async ({ page }) => {
  await node(page, 't:a1').click();
  await button(page, '完了').click();
  const changed = SOURCE.replace(':done, a1', ':a1');
  await expect.poll(() => source(page)).toBe(changed);
  await page.keyboard.press('Control+Z');
  await expect.poll(() => source(page)).toBe(SOURCE);
  await page.keyboard.press('Control+Y');
  await expect.poll(() => source(page)).toBe(changed);
});

// @verifies SPEC-GANTT-009
test('ST-GANTT-10 欄が狭くても文字は縮まず、書き出す画像も変わらない', async ({ page }) => {
  const save = async () => {
    const waiting = page.waitForEvent('download');
    await button(page, 'SVG で書き出す').click();
    return readFile(await (await waiting).path(), 'utf8');
  };
  // 目盛りの文字の、画面での高さ
  const textHeight = async () =>
    (await boxOf(page.locator('.gantt-chart').getByText('2024-01-01', { exact: true }))).height;
  const [height, image] = [await textHeight(), await save()];
  const wide = (await boxOf(node(page, 't:b1'))).width;

  await page.setViewportSize({ width: 900, height: 720 });
  await expect.poll(async () => (await boxOf(node(page, 't:b1'))).width).toBeLessThan(wide * 0.8);
  await expect.poll(textHeight).toBeCloseTo(height, 0);
  await expect(node(page, 't:m1')).toBeInViewport({ ratio: 0.99 });
  expect(await save()).toBe(image);

  await drag(page, node(page, 't:a1'), 2);
  await expect.poll(() => source(page)).toBe(SOURCE.replace('2024-01-01', '2024-01-03'));
});

// @verifies SPEC-GANTT-008
test('ST-GANTT-08 SVG と PNG に書き出す', async ({ page }) => {
  for (const [name, extension] of [
    ['SVG で書き出す', 'svg'],
    ['PNG で書き出す', 'png'],
  ] as const) {
    const waiting = page.waitForEvent('download');
    await button(page, name).click();
    const file = await (await waiting).path();
    const content = await readFile(file);
    if (extension === 'svg') expect(content.toString()).toContain('調べる');
    else expect(content.subarray(1, 4).toString()).toBe('PNG');
  }
});

// @verifies SPEC-GANTT-008
test('ST-GANTT-09 本物の Mermaid で描いて確かめる', async ({ page }) => {
  await button(page, 'Mermaid で確認').click();
  await expect(page.getByRole('dialog').getByRole('img')).toBeVisible();
});
