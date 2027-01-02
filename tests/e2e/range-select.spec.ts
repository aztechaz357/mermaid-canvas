import { expect, type Locator, type Page, test } from '@playwright/test';
import { editor, node, sampleGone, settled, source, write } from './helpers.ts';

type Spot = { x: number; y: number };

const SOURCE = 'flowchart TD\n  A[甲] --> B[乙]\n  A --> C[丙]\n  %% メモ';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const range = (page: Page) => page.locator('.range');
const hint = (page: Page) => page.getByText('Shift を押しながらドラッグすると、まとめて選べます');
/** 選ばれている、ノードの ID */
const chosen = (page: Page) =>
  page
    .locator('.react-flow__node:has(.selected)')
    .evaluateAll((all) => all.map((e) => e.getAttribute('data-id')).sort());

async function boxOf(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error('見えない');
  return box;
}
/** 本文を入れ、並び直しと、全体を収め直す動きが終わるまで待つ */
async function draw(page: Page, code: string, last: string) {
  await write(page, code);
  await sampleGone(page);
  await expect(node(page, last)).toBeVisible();
  // 書き換えてから図が並び直すまでの時間より、長く待つ
  await page.waitForTimeout(250);
  await settled(node(page, last));
}
/** B の左下から、C に少しだけかかる所まで */
async function acrossBAndC(page: Page): Promise<[Spot, Spot]> {
  const [b, c] = [await boxOf(node(page, 'B')), await boxOf(node(page, 'C'))];
  return [
    { x: b.x - 15, y: b.y + b.height + 40 },
    { x: c.x + 12, y: c.y + c.height - 8 },
  ];
}
async function pull(page: Page, [from, to]: [Spot, Spot], release = true) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 3 });
  if (release) await page.mouse.up();
}
async function pullRange(page: Page, spots: [Spot, Spot]) {
  await page.keyboard.down('Shift');
  await pull(page, spots);
  await page.keyboard.up('Shift');
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await draw(page, SOURCE, 'C');
});

// @verifies SPEC-VIEW-036 SPEC-VIEW-037
test('ST-RANGE-01 Shift を押しながら引くと、範囲が見え、少しでもかかったノードを選ぶ', async ({
  page,
}) => {
  const before = await boxOf(node(page, 'A'));
  const [from, to] = await acrossBAndC(page);
  await page.keyboard.down('Shift');
  await pull(page, [from, to], false);
  const shown = await boxOf(range(page));
  expect(Math.abs(shown.x - from.x)).toBeLessThan(2);
  expect(Math.abs(shown.y - to.y)).toBeLessThan(2);
  expect(Math.abs(shown.width - (to.x - from.x))).toBeLessThan(3);
  expect(Math.abs(shown.height - (from.y - to.y))).toBeLessThan(3);
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await expect(range(page)).toHaveCount(0);
  await expect.poll(() => chosen(page)).toEqual(['B', 'C']);
  // 図は動かず、文字の選択も残らない
  expect(await boxOf(node(page, 'A'))).toEqual(before);
  expect(await page.evaluate(() => getSelection()?.toString())).toBe('');
});

// @verifies SPEC-VIEW-036 SPEC-GROUP-002
test('ST-RANGE-02 選んだ後、そのまま枠で囲める', async ({ page }) => {
  await pullRange(page, await acrossBAndC(page));
  await button(page, '枠で囲む').click();
  await page.keyboard.insertText('まとめ');
  await page.keyboard.press('Enter');
  await expect
    .poll(() => source(page))
    .toBe(SOURCE.replace('\n  %% メモ', '\n  subgraph N1[まとめ]\n    B\n    C\n  end\n  %% メモ'));
});

// @verifies SPEC-VIEW-036 SPEC-EDIT-009
test('ST-RANGE-03 選んだ後、Delete でまとめて消せる', async ({ page }) => {
  await pullRange(page, await acrossBAndC(page));
  await page.keyboard.press('Delete');
  await expect.poll(() => source(page)).toBe('flowchart TD\n  A[甲]\n  %% メモ');
});

// @verifies SPEC-VIEW-036
test('ST-RANGE-04 前に選んだノードに足し、どれにもかからなければ選択を変えない', async ({
  page,
}) => {
  await node(page, 'A').click();
  await pullRange(page, await acrossBAndC(page));
  await expect.poll(() => chosen(page)).toEqual(['A', 'B', 'C']);
  const c = await boxOf(node(page, 'C'));
  const y = c.y + c.height + 60;
  await pullRange(page, [
    { x: c.x, y },
    { x: c.x + 60, y: y + 40 },
  ]);
  expect(await chosen(page)).toEqual(['A', 'B', 'C']);
});

// @verifies SPEC-VIEW-037
test('ST-RANGE-05 Shift を押さないドラッグは、今と同じく画面を動かす', async ({ page }) => {
  const before = await boxOf(node(page, 'A'));
  const [from] = await acrossBAndC(page);
  await pull(page, [from, { x: from.x + 60, y: from.y + 30 }]);
  await settled(node(page, 'A'));
  const after = await boxOf(node(page, 'A'));
  expect(Math.abs(after.x - before.x - 60)).toBeLessThan(5);
  expect(Math.abs(after.y - before.y - 30)).toBeLessThan(5);
  expect(await chosen(page)).toEqual([]);
  // 範囲を選んだ後も、画面を動かせる
  await pullRange(page, await acrossBAndC(page));
  await pull(page, [{ x: from.x + 60, y: from.y + 60 }, from]);
  await settled(node(page, 'A'));
  expect((await boxOf(node(page, 'A'))).x).toBeLessThan(after.x - 40);
});

// @verifies SPEC-VIEW-037 SPEC-HIST-001
test('ST-RANGE-06 選ぶだけでは、本文も変更履歴も変わらない', async ({ page }) => {
  await pullRange(page, await acrossBAndC(page));
  await expect.poll(() => chosen(page)).toEqual(['B', 'C']);
  expect(await source(page)).toBe(SOURCE);
  // 履歴が増えていれば、本文はここで戻らない
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+Z');
  await expect.poll(() => source(page)).not.toBe(SOURCE);
});

// @verifies SPEC-VIEW-037
test('ST-RANGE-07 Escape でやめると、前の選択が残り、離しても何も選ばない', async ({ page }) => {
  await node(page, 'A').click();
  await page.keyboard.down('Shift');
  await pull(page, await acrossBAndC(page), false);
  await expect(range(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(range(page)).toHaveCount(0);
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await page.waitForTimeout(100);
  expect(await chosen(page)).toEqual(['A']);
  // 次の範囲は、いつもどおり選べる
  await pullRange(page, await acrossBAndC(page));
  await expect.poll(() => chosen(page)).toEqual(['A', 'B', 'C']);
});

// @verifies SPEC-VIEW-036
test('ST-RANGE-08 枠の中からも引け、枠は選ばずに、中のノードだけを選ぶ', async ({ page }) => {
  await draw(page, 'flowchart LR\n  subgraph S[枠]\n    A\n    B\n  end\n  C', 'C');
  const [s, a, b] = [
    await boxOf(node(page, 'S')),
    await boxOf(node(page, 'A')),
    await boxOf(node(page, 'B')),
  ];
  await pullRange(page, [
    { x: s.x + 6, y: s.y + s.height - 6 },
    { x: a.x + a.width - 5, y: Math.min(a.y, b.y) + 5 },
  ]);
  await expect.poll(() => chosen(page)).toEqual(['A', 'B']);
});

for (const [name, code] of [
  ['状態遷移図', 'stateDiagram-v2\n  A --> B\n  A --> C'],
  ['クラス図', 'classDiagram\n  A <|-- B\n  A <|-- C'],
] as const) {
  // @verifies SPEC-VIEW-036
  test(`ST-RANGE-09 ${name}でも、範囲で選べる`, async ({ page }) => {
    await draw(page, code, 'C');
    await pullRange(page, await acrossBAndC(page));
    await expect.poll(() => chosen(page)).toEqual(['B', 'C']);
    expect(await source(page)).toBe(code);
  });
}

// @verifies SPEC-VIEW-043
test('ST-RANGE-10 ノードを 1 つだけ選ぶと案内が出て、範囲で選べたら、開き直しても出ない', async ({
  page,
}) => {
  await expect(hint(page)).toHaveCount(0);
  await node(page, 'A').click();
  await expect(hint(page)).toBeVisible();
  // Shift を押しながらのクリックでは、まだ範囲を使っていない
  await node(page, 'B').click({ modifiers: ['Shift'] });
  await expect.poll(() => chosen(page)).toEqual(['A', 'B']);
  await expect(hint(page)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await node(page, 'A').click();
  await expect(hint(page)).toBeVisible();
  expect(await source(page)).toBe(SOURCE);

  await page.keyboard.press('Escape');
  await pullRange(page, await acrossBAndC(page));
  await expect.poll(() => chosen(page)).toEqual(['B', 'C']);
  await page.keyboard.press('Escape');
  await node(page, 'A').click();
  await expect(button(page, '枠で囲む')).toBeVisible();
  await expect(hint(page)).toHaveCount(0);
  expect(await source(page)).toBe(SOURCE);

  await page.reload();
  await draw(page, SOURCE, 'C');
  await node(page, 'A').click();
  await expect(button(page, '枠で囲む')).toBeVisible();
  await expect(hint(page)).toHaveCount(0);
});

// @verifies SPEC-VIEW-043
test('ST-RANGE-11 何も選ばない範囲では、案内は消えない', async ({ page }) => {
  const c = await boxOf(node(page, 'C'));
  const y = c.y + c.height + 60;
  await pullRange(page, [
    { x: c.x, y },
    { x: c.x + 60, y: y + 40 },
  ]);
  await node(page, 'A').click();
  await expect(hint(page)).toBeVisible();
});

// @verifies SPEC-VIEW-043
test('ST-RANGE-12 ほかにノードがないか、枠で囲めない図では、案内を出さない', async ({ page }) => {
  for (const [code, id] of [
    ['flowchart TD\n  Q[一つ]', 'Q'],
    ['erDiagram\n  P ||--o{ Q : has', 'Q'],
  ] as const) {
    await draw(page, code, id);
    await node(page, id).click();
    await expect(page.getByRole('toolbar', { name: '選んだものへの操作' })).toBeVisible();
    await expect(hint(page)).toHaveCount(0);
  }
});

// @verifies SPEC-VIEW-043
test('ST-RANGE-13 使ったことを残せなくても、開いている間は案内が消える', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error('残せない');
    };
  });
  await page.reload();
  await draw(page, SOURCE, 'C');
  await node(page, 'A').click();
  await expect(hint(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await pullRange(page, await acrossBAndC(page));
  await expect.poll(() => chosen(page)).toEqual(['B', 'C']);
  await page.keyboard.press('Escape');
  await node(page, 'A').click();
  await expect(button(page, '枠で囲む')).toBeVisible();
  await expect(hint(page)).toHaveCount(0);
});
