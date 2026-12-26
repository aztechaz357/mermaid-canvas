import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { node, source, write } from './helpers.ts';

const direction = (page: Page) => page.getByRole('combobox', { name: '向き', exact: true });
const KEPT = '位置を決めたノードは、動かしていません';
/** A から見た B の方向 */
async function heading(page: Page): Promise<string> {
  const [a, b] = [await node(page, 'A').boundingBox(), await node(page, 'B').boundingBox()];
  if (!a || !b) return '見えない';
  const [x, y] = [b.x - a.x, b.y - a.y];
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? '右' : '左';
  return y > 0 ? '下' : '上';
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

// @verifies SPEC-EDIT-022 SPEC-EDIT-023
test('ST-DIRECTION-01 今の向きを出し、選ぶと並べ直し、元に戻してやり直す', async ({ page }) => {
  const code = (word: string) =>
    `graph ${word}\n  A[LR] --> B\n  %% メモ LR\n  subgraph S\n    direction TB\n    C --> D\n  end`;
  await write(page, code('TD'));
  await expect(node(page, 'B')).toBeVisible();
  await expect(direction(page)).toHaveValue('TD');
  await expect(direction(page).locator('option')).toHaveCount(5);
  for (const [word, to] of [
    ['LR', '右'],
    ['BT', '上'],
    ['RL', '左'],
    ['TB', '下'],
  ] as const) {
    await direction(page).selectOption(word);
    await expect.poll(() => source(page)).toBe(code(word));
    await expect(direction(page)).toHaveValue(word);
    await expect.poll(() => heading(page)).toBe(to);
    // 並べ直した図が、全部見える
    for (const id of ['A', 'B', 'D']) await expect(node(page, id)).toBeInViewport({ ratio: 0.99 });
  }
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(code('RL'));
  await expect(direction(page)).toHaveValue('RL');
  await page.keyboard.press('ControlOrMeta+y');
  await expect.poll(() => source(page)).toBe(code('TB'));
});

// @verifies SPEC-EDIT-024
test('ST-DIRECTION-02 位置を決めたノードは残して知らせ、自動配置に戻すと並べ直す', async ({
  page,
}) => {
  const code = 'flowchart TB\n  A --> B\n  A@{ x: 300, y: 200 }';
  await write(page, code);
  await expect(direction(page)).toHaveValue('TB');
  // 書き方だけの違いでは、配置が変わらないので知らせない
  await direction(page).selectOption('TD');
  await expect.poll(() => source(page)).toBe(code.replace('TB', 'TD'));
  await expect(page.getByText(KEPT)).toHaveCount(0);
  await direction(page).selectOption('LR');
  await expect.poll(() => source(page)).toBe(code.replace('TB', 'LR'));
  await expect(page.getByText(KEPT)).toBeVisible();
  await page.getByRole('button', { name: '自動配置に戻す' }).click();
  await expect(page.getByText(KEPT)).toHaveCount(0);
  await expect.poll(() => heading(page)).toBe('右');
  expect(await source(page)).toBe('flowchart LR\n  A --> B');
  // 位置の指定がなければ、知らせない
  await direction(page).selectOption('RL');
  await expect.poll(() => heading(page)).toBe('左');
  await expect(page.getByText(KEPT)).toHaveCount(0);
});

/** 向きを変える前と後の、書き出したファイル */
async function saveBoth(page: Page, kind: 'SVG' | 'PNG'): Promise<[Buffer, Buffer]> {
  const save = async () => {
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: `${kind} で書き出す`, exact: true }).click();
    return readFile(await (await download).path());
  };
  await write(page, 'flowchart TB\n  A --> B --> C');
  await expect(node(page, 'C')).toBeVisible();
  const before = await save();
  await direction(page).selectOption('LR');
  await expect.poll(() => heading(page)).toBe('右');
  return [before, await save()];
}

// @verifies SPEC-EDIT-022
test('ST-DIRECTION-03 変えた向きが、SVG に出る', async ({ page }) => {
  const [before, after] = await saveBoth(page, 'SVG');
  const isWide = (file: Buffer) => {
    const [, w, h] = /viewBox="\S+ \S+ (\S+) (\S+)"/.exec(file.toString()) ?? [];
    return Number(w) > Number(h);
  };
  expect([isWide(before), isWide(after)]).toEqual([false, true]);
});

// @verifies SPEC-EDIT-022
test('ST-DIRECTION-04 変えた向きが、PNG に出る', async ({ page }) => {
  const [before, after] = await saveBoth(page, 'PNG');
  // 幅と高さは、PNG の先頭の決まった所にある
  const isWide = (file: Buffer) => file.readUInt32BE(16) > file.readUInt32BE(20);
  expect([isWide(before), isWide(after)]).toEqual([false, true]);
});

// @verifies SPEC-EDIT-022 SPEC-EDIT-023
test('ST-DIRECTION-05 スイムレーン図でも変えられ、選んでいても出し、ほかの図種と誤りのある間は変えない', async ({
  page,
}) => {
  const lanes = 'swimlane LR\n  subgraph a\n    A --> B\n  end';
  await write(page, lanes);
  await expect(direction(page)).toHaveValue('LR');
  await direction(page).selectOption('TB');
  await expect.poll(() => source(page)).toBe(lanes.replace('LR', 'TB'));
  await expect.poll(() => heading(page)).toBe('下');
  // 選んでいても、同じ場所で変えられる
  await node(page, 'A').click();
  await expect(direction(page)).toHaveValue('TB');

  await write(page, 'classDiagram\n  direction LR\n  X <|-- Y');
  await expect(node(page, 'X')).toBeVisible();
  await expect(direction(page)).toHaveCount(0);

  await write(page, 'flowchart LR\n  A --> B');
  await expect(direction(page)).toHaveValue('LR');
  const broken = 'flowchart LR\n  A --> B[';
  await write(page, broken);
  await expect(page.locator('[data-stale="true"]')).toBeVisible();
  await direction(page).selectOption('TB');
  await expect(page.getByText('先に本文の誤りを直してください')).toBeVisible();
  await expect(direction(page)).toHaveValue('LR');
  expect(await source(page)).toBe(broken);
});
