import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { edges, node, source, write } from './helpers.ts';

const SOURCE = `classDiagram
  class Animal {
    <<abstract>>
    +String name
    +eat()* bool
  }
  namespace House {
    class Dog["犬"]
  }
  Animal <|-- Dog
  Dog "1" o-- "0..*" Bone : 持つ`;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function centerOf(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error('見えない');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, SOURCE);
  await expect(edges(page)).toHaveCount(2);
  await expect(node(page, 'Bone')).toBeInViewport({ ratio: 0.99 });
});

// @verifies SPEC-CLASS-001 SPEC-CLASS-002
test('ST-CLASS-01 クラスの中身と、線の先・多重度・枠を表示する', async ({ page }) => {
  const rows = node(page, 'Animal').locator('.class-rows text');
  await expect(rows).toHaveText(['«abstract»', 'Animal', '+String name', '+eat() : bool']);
  await expect(node(page, 'Dog').locator('.class-rows text')).toHaveText(['犬']);
  await expect(edges(page).nth(0).locator('.mark.hollow')).toHaveCount(1);
  await expect(edges(page).nth(1).locator('.end-label')).toHaveText(['1', '0..*']);
  await expect(page.getByRole('img', { name: 'House' })).toBeVisible();
  // 文字が箱からはみ出さない
  for (const row of await rows.all()) {
    const [text, box] = [await row.boundingBox(), await node(page, 'Animal').boundingBox()];
    expect(text?.x).toBeGreaterThan(box?.x ?? 0);
    expect((text?.x ?? 0) + (text?.width ?? 0)).toBeLessThan((box?.x ?? 0) + (box?.width ?? 0));
  }
  await expect(page.getByRole('status')).toHaveText('');
});

// @verifies SPEC-CLASS-003
test('ST-CLASS-02 クラスを足して名前を入れ、つなぎ、表示名を変える', async ({ page }) => {
  await button(page, 'クラスを足す').click();
  await page.keyboard.insertText('猫');
  await page.keyboard.press('Enter');
  await expect(node(page, 'N1')).toHaveText('猫');

  await node(page, 'N1').hover();
  const from = await centerOf(node(page, 'N1').locator('.source'));
  const to = await centerOf(node(page, 'Animal'));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
  await expect(edges(page)).toHaveCount(3);

  await node(page, 'Bone').dblclick();
  await page.keyboard.insertText('骨');
  await page.keyboard.press('Enter');
  await expect(node(page, 'Bone')).toHaveText('骨');
  expect(await source(page)).toBe(
    `${SOURCE}\n  class N1["猫"]\n  N1 --> Animal\n  class Bone["骨"]`,
  );
});

// @verifies SPEC-CLASS-004
test('ST-CLASS-03 選んだ線の種類と向きを変える', async ({ page }) => {
  await expect(button(page, '継承')).toHaveCount(0);
  await edges(page).nth(0).click();
  await button(page, '実現').click();
  await expect.poll(() => source(page)).toContain('Animal <|.. Dog');
  await button(page, '向きを逆に').click();
  await expect.poll(() => source(page)).toContain('Animal ..|> Dog');
});

// @verifies SPEC-CLASS-005
test('ST-CLASS-04 クラスを消すと線も消え、空になった枠も消える', async ({ page }) => {
  await node(page, 'Dog').click();
  await page.keyboard.press('Delete');
  await expect(edges(page)).toHaveCount(0);
  await expect(node(page, 'Bone')).toBeVisible();
  expect(await source(page)).not.toContain('House');
});

// @verifies SPEC-CLASS-006
test('ST-CLASS-05 クラスを動かそうとすると、理由を出す', async ({ page }) => {
  const at = await centerOf(node(page, 'Animal'));
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 80, at.y + 40, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByRole('status')).toContainText('動かせません');
  expect(await source(page)).toBe(SOURCE);
});

// @verifies SPEC-CLASS-008
test('ST-CLASS-06 SVG に書き出し、本物の Mermaid でも描ける', async ({ page }) => {
  const downloading = page.waitForEvent('download');
  await button(page, 'SVG で書き出す').click();
  const svg = await readFile(await (await downloading).path(), 'utf8');
  for (const part of ['«abstract»', '+eat() : bool', '0..*', 'House']) expect(svg).toContain(part);

  await button(page, 'Mermaid で確認').click();
  await expect(page.getByRole('dialog').getByRole('img')).toBeVisible();
});

// @verifies SPEC-CLASS-003
test('ST-CLASS-07 見出しだけの本文に、はじめのクラスを足せる', async ({ page }) => {
  await write(page, 'classDiagram');
  await button(page, 'クラスを足す').click();
  await page.keyboard.press('Escape');
  await expect(node(page, 'N1')).toHaveText('新しいクラス');
});
