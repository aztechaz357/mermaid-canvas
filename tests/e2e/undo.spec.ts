import { expect, type Page, test } from '@playwright/test';
import { edges, editor, node, source, write } from './helpers.ts';

const SOURCE = 'flowchart TD\n  P[甲] --> Q[乙]';
const undo = (page: Page) => page.keyboard.press('ControlOrMeta+Z');
const redo = (page: Page) => page.keyboard.press('ControlOrMeta+Y');

async function rename(page: Page, id: string, label: string) {
  await node(page, id).dblclick();
  await page.keyboard.insertText(label);
  await page.keyboard.press('Enter');
  await expect(node(page, id)).toHaveText(label);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, SOURCE);
  await expect(edges(page)).toHaveCount(1);
  await node(page, 'Q').hover();
});

// @verifies SPEC-HIST-001
test('ST-UNDO-01 消した直後に、図から戻して、やり直せる', async ({ page }) => {
  await node(page, 'Q').click();
  await page.keyboard.press('Delete');
  const removed = await source(page);
  expect(removed).not.toContain('Q');
  await undo(page);
  expect(await source(page)).toBe(SOURCE);
  await expect(node(page, 'Q')).toHaveText('乙');
  await redo(page);
  expect(await source(page)).toBe(removed);
  await expect(node(page, 'Q')).toHaveCount(0);
  await undo(page);
  await page.keyboard.press('ControlOrMeta+Shift+Z');
  expect(await source(page)).toBe(removed);
});

// @verifies SPEC-HIST-001
test('ST-UNDO-02 コードの編集と図の操作を、行った順に 1 つずつ戻せる', async ({ page }) => {
  await rename(page, 'P', '一');
  const first = await source(page);
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.insertText('\n  R');
  await expect(node(page, 'R')).toBeVisible();
  const second = await source(page);
  await node(page, 'R').hover();
  await rename(page, 'R', '三');
  await node(page, 'Q').click();
  const third = await source(page);
  await page.keyboard.press('Delete');
  expect(await source(page)).not.toBe(third);

  for (const expected of [third, second, first, SOURCE]) {
    await undo(page);
    expect(await source(page)).toBe(expected);
  }
  for (const expected of [first, second, third]) {
    await redo(page);
    expect(await source(page)).toBe(expected);
  }
});

// @verifies SPEC-HIST-001
test('ST-UNDO-03 すぐに続けた図の操作も、1 つずつ戻る', async ({ page }) => {
  await page.evaluate(() => {
    const add = document.querySelector<HTMLButtonElement>('[aria-label="四角のノードを足す"]');
    add?.click();
    add?.click();
  });
  await page.keyboard.press('Escape');
  expect((await source(page)).match(/新しいノード/g)).toHaveLength(2);
  await undo(page);
  expect((await source(page)).match(/新しいノード/g)).toHaveLength(1);
});

// @verifies SPEC-HIST-002
test('ST-UNDO-04 図の文字を編集している間は、その欄の中だけで戻る', async ({ page }) => {
  await rename(page, 'P', '一');
  const before = await source(page);
  await node(page, 'Q').dblclick();
  await page.keyboard.insertText('途中');
  await undo(page);
  await expect(page.getByRole('textbox', { name: 'ラベル' })).toHaveValue('乙');
  expect(await source(page)).toBe(before);
});

// @verifies SPEC-HIST-001
test('ST-UNDO-05 コードの側で戻しても、二重には戻らない', async ({ page }) => {
  await rename(page, 'P', '一');
  const first = await source(page);
  await rename(page, 'Q', '二');
  await editor(page).click();
  await undo(page);
  expect(await source(page)).toBe(first);
});
