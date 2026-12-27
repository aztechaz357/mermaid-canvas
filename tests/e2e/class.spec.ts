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
  const from = await centerOf(node(page, 'N1').locator('.react-flow__handle-bottom.source'));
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

const member = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

// @verifies SPEC-CLASS-009
test('ST-CLASS-08 属性と操作を図から足し、書き換え、消す', async ({ page }) => {
  // 属性の行ではなく、箱の上の端を押してクラスを選ぶ
  await node(page, 'Animal').click({ position: { x: 8, y: 8 } });
  await button(page, '属性を足す').click();
  await page.keyboard.insertText('+int age');
  await page.keyboard.press('Enter');
  await expect(page.locator('.cm-content')).toContainText('+eat()* bool    +int age');
  await expect(node(page, 'Animal').locator('.class-rows text')).toContainText(['+int age']);

  await member(page, '+String name').dblclick();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('-String title');
  await page.keyboard.press('Enter');
  await expect(page.locator('.cm-content')).toContainText('-String title');

  await member(page, '+int age').click();
  await page.keyboard.press('Delete');
  await expect(page.locator('.cm-content')).not.toContainText('age');
  await expect(node(page, 'Animal').locator('.class-rows text')).toHaveText([
    '«abstract»',
    'Animal',
    '-String title',
    '+eat() : bool',
  ]);
});

// @verifies SPEC-CLASS-010
test('ST-CLASS-09 公開範囲・抽象・静的と、並び順を変える', async ({ page }) => {
  await write(page, 'classDiagram\n  class A {\n    +x\n    +y\n    +f()*\n  }');
  await expect(node(page, 'A')).toBeVisible();
  await member(page, '+y').click();
  await button(page, '上へ').click();
  await expect(page.locator('.cm-content')).toContainText('+y    +x');
  await expect(member(page, '+y')).toHaveClass(/selected/);

  await button(page, '静的').click();
  await button(page, '非公開').click();
  await expect(page.locator('.cm-content')).toContainText('-y$    +x');

  await member(page, '+f()').click();
  await expect(button(page, '抽象')).toHaveAttribute('aria-pressed', 'true');
  await button(page, '抽象').click();
  await expect(page.locator('.cm-content')).toContainText('    +f()  }');
  expect(await source(page)).toBe('classDiagram\n  class A {\n    -y$\n    +x\n    +f()\n  }');
});

// @verifies SPEC-CLASS-011
test('ST-CLASS-10 種類・型引数・多重度を、図から付け、変え、外す', async ({ page }) => {
  await write(page, 'classDiagram\n  class A\n  A --> B');
  await expect(edges(page)).toHaveCount(1);
  await node(page, 'A').click({ position: { x: 8, y: 8 } });
  await button(page, '種類を変える').click();
  await page.keyboard.insertText('interface');
  await page.keyboard.press('Enter');
  await expect(node(page, 'A').locator('.class-rows text').first()).toHaveText('«interface»');

  await node(page, 'A').click({ position: { x: 8, y: 8 } });
  await button(page, '型引数を変える').click();
  await page.keyboard.insertText('T');
  await page.keyboard.press('Enter');
  await expect(node(page, 'A').locator('.class-rows text').nth(1)).toHaveText('A<T>');

  await edges(page).first().click();
  await button(page, '終点の多重度').click();
  await page.keyboard.insertText('0..*');
  await page.keyboard.press('Enter');
  await expect(edges(page).first().locator('.end-label')).toHaveText(['0..*']);
  expect(await source(page)).toBe(
    'classDiagram\n  class A~T~\n  A --> "0..*" B\n  <<interface>> A',
  );

  // 空にすると外れる
  await node(page, 'A').click({ position: { x: 8, y: 8 } });
  await button(page, '種類を変える').click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('Delete');
  await page.keyboard.press('Enter');
  await expect(page.locator('.cm-content')).not.toContainText('interface');
});

// @verifies SPEC-CLASS-011
test('ST-CLASS-11 «» の行をダブルクリックすると種類を、名前の行なら名前を書き換える', async ({
  page,
}) => {
  const rows = node(page, 'Animal').locator('.class-rows text');
  await rows.first().dblclick();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('interface');
  await page.keyboard.press('Enter');
  await expect(rows.first()).toHaveText('«interface»');
  await expect.poll(() => source(page)).toContain('<<interface>>');

  // 名前の行は押せないので、その場所で箱を押す
  await rows.nth(1).dblclick({ force: true });
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('動物');
  await page.keyboard.press('Enter');
  await expect(rows.nth(1)).toHaveText('動物');
  expect(await source(page)).not.toContain('abstract');
});

// @verifies SPEC-CLASS-011
test('ST-CLASS-12 空白を含む本体の中の種類も、ダブルクリックで書き換えられる', async ({ page }) => {
  await write(page, 'classDiagram\n  class AppContext {\n    <<struct / 01_app>>\n    -int a\n  }');
  const rows = node(page, 'AppContext').locator('.class-rows text');
  await expect(rows.first()).toHaveText('«struct / 01_app»');
  await rows.first().dblclick();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('struct / 02_app');
  await page.keyboard.press('Enter');
  await expect(rows.first()).toHaveText('«struct / 02_app»');
  await expect(page.getByRole('status')).toHaveText('');
  expect(await source(page)).toContain('<<struct / 02_app>>');
});

const field = (page: Page) => page.getByRole('textbox', { name: 'ラベル', exact: true });
const space = (page: Page) => page.getByRole('combobox', { name: '名前空間', exact: true });

// @verifies SPEC-CLASS-012 SPEC-CLASS-013
test('ST-CLASS-13 クラスを namespace で囲み、中に足し、名前を変え、枠だけを外す', async ({
  page,
}) => {
  const code =
    'classDiagram\n  class A {\n    +x int\n  }\n  %% メモ\n  class B\n  A --> B : 使う\n  B --> C';
  await write(page, code);
  // 真ん中は属性の行なので、名前の所を押す
  await node(page, 'A').click({ position: { x: 5, y: 8 } });
  await node(page, 'B').click({ modifiers: ['Shift'] });
  await button(page, '枠で囲む').click();
  await field(page).fill('社内');
  await field(page).press('Enter');
  const id = /namespace (\w+)\["社内"\]/;
  await expect.poll(() => source(page)).toMatch(id);
  const name = id.exec(await source(page))?.[1];
  const wrapped = code.replace(
    / {2}class A[\s\S]*class B\n/,
    `  namespace ${name}["社内"] {\n    class A {\n      +x int\n    }\n    %% メモ\n    class B\n  }\n`,
  );
  expect(await source(page)).toBe(wrapped);
  const frame = page.locator('.react-flow__node-frame');
  await expect(frame).toHaveCount(1);
  const outer = await frame.boundingBox();
  const inner = await node(page, 'A').boundingBox();
  expect(inner?.x).toBeGreaterThan(outer?.x ?? 0);
  expect(inner?.y).toBeGreaterThan(outer?.y ?? 0);

  // 枠を選んで足すと、中に入る
  await page.locator('.react-flow__node-caption').click();
  await button(page, 'クラスを足す').click();
  await field(page).press('Escape');
  await expect(node(page, 'C')).toBeVisible();
  await expect.poll(() => source(page)).toMatch(/class B\n {4}class \w+\[".*"\]\n {2}\}/);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(wrapped);

  await page.locator('.react-flow__node-caption').dblclick();
  await field(page).fill('社外');
  await field(page).press('Enter');
  await expect.poll(() => source(page)).toBe(wrapped.replace('社内', '社外'));
  await page.locator('.react-flow__node-caption').click();
  await button(page, '枠だけ外す').click();
  await expect.poll(() => source(page)).toBe(code);
  await expect(edges(page)).toHaveCount(2);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(wrapped.replace('社内', '社外'));
  await page.keyboard.press('ControlOrMeta+y');
  await expect.poll(() => source(page)).toBe(code);
});

// @verifies SPEC-CLASS-012 SPEC-CLASS-014
test('ST-CLASS-14 クラスを今ある namespace へ移し、外へ出す。名前がぶつかるときは外さない', async ({
  page,
}) => {
  const code =
    'classDiagram\n  namespace P {\n    class A\n    class B\n    namespace Q {\n      class D\n    }\n  }\n  namespace Q {\n    class C\n  }\n  A --> C';
  await write(page, code);
  await node(page, 'A').click();
  await expect(space(page).locator('option')).toHaveText(['なし', 'P', 'P / Q', 'Q']);
  await space(page).selectOption({ label: 'Q' });
  const moved = code.replace('    class A\n', '').replace('class C\n', 'class C\n    class A\n');
  await expect.poll(() => source(page)).toBe(moved);
  await expect(space(page).locator('option:checked')).toHaveText('Q');
  await space(page).selectOption({ label: 'なし' });
  await expect
    .poll(() => source(page))
    .toBe(code.replace('    class A\n', '').replace('  A --> C', '  class A\n  A --> C'));
  const before = await source(page);
  await page.locator('.react-flow__node-caption').first().click();
  await button(page, '枠だけ外す').click();
  await expect(page.getByRole('status')).toContainText('Q という namespace が、ほかにもあります');
  expect(await source(page)).toBe(before);
});

// @verifies SPEC-CLASS-008 SPEC-CLASS-012
test('ST-CLASS-15 囲んだ namespace が、SVG と PNG に出る', async ({ page }) => {
  await write(page, 'classDiagram\n  class A\n  A --> B');
  await node(page, 'A').click();
  await button(page, '枠で囲む').click();
  await field(page).fill('社内');
  await field(page).press('Enter');
  await expect(page.locator('.react-flow__node-frame')).toHaveCount(1);
  const save = async (name: string) => {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      button(page, `${name} で書き出す`).click(),
    ]);
    return readFile(await download.path());
  };
  expect((await save('SVG')).toString('utf8')).toContain('社内');
  expect((await save('PNG')).subarray(1, 4).toString()).toBe('PNG');
});
