import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { edges, node, source, write } from './helpers.ts';

const CROSSED = `flowchart TD
  A --> B
  C --> D
  A@{ x: 700, y: 500 }
  B@{ x: 700, y: 800 }
  C@{ x: 500, y: 650 }
  D@{ x: 900, y: 650 }`;
const button = (page: Page) => page.getByRole('button', { name: '線のジャンプ' });
const pathAt = (page: Page, index: number) =>
  edges(page).nth(index).locator('.react-flow__edge-path');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

// @verifies SPEC-VIEW-048 SPEC-VIEW-049
test('ST-JUMP-01 押すと横の線が円弧で飛び越え、本文は変わらず、SVG にも出て、開き直しても残る', async ({
  page,
}) => {
  await write(page, CROSSED);
  await expect(node(page, 'D')).toBeVisible();
  await expect(button(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(pathAt(page, 1)).not.toHaveAttribute('d', /A6,6/);

  await button(page).click();
  await expect(button(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(pathAt(page, 1)).toHaveAttribute('d', /A6,6/);
  await expect(pathAt(page, 0)).not.toHaveAttribute('d', /A6,6/);
  expect(await source(page)).toBe(CROSSED);

  const shown = await pathAt(page, 1).getAttribute('d');
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'SVG で書き出す' }).click(),
  ]);
  expect(await readFile(await file.path(), 'utf8')).toContain(`d="${shown}"`);

  await page.reload();
  await expect(button(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(pathAt(page, 1)).toHaveAttribute('d', /A6,6/);
  await button(page).click();
  await expect(pathAt(page, 1)).not.toHaveAttribute('d', /A6,6/);
});

// @verifies SPEC-VIEW-049
test('ST-JUMP-02 クラス図でも使え、シーケンス図ではボタンを出さない', async ({ page }) => {
  await write(page, 'classDiagram\n  A --> B\n  A --> C');
  await expect(node(page, 'C')).toBeVisible();
  await expect(button(page)).toBeVisible();
  await write(page, 'sequenceDiagram\n  P->>Q: 1\n  Q->>P: 2');
  await expect(node(page, 'Q')).toBeVisible();
  await expect(button(page)).toHaveCount(0);
});
