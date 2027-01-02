import { expect, type Locator, type Page, test } from '@playwright/test';
import { edges, editor, node, sampleGone, settled, source, write } from './helpers.ts';

type Spot = { x: number; y: number };

const field = (page: Page) => page.getByRole('textbox', { name: 'ラベル' });
const draft = (page: Page) => page.locator('.draft-note');
const SOURCE = 'flowchart TD\n  A[甲] --> B[乙]\n  %% メモ\n  A --> C[丙]';

async function boxOf(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error('見えない');
  return box;
}
async function centerOf(target: Locator): Promise<Spot> {
  const { x, y, width, height } = await boxOf(target);
  return { x: x + width / 2, y: y + height / 2 };
}
/** 図の欄の左上から見た場所を、画面の座標にする */
async function spot(page: Page, dx: number, dy: number): Promise<Spot> {
  const { x, y } = await boxOf(page.locator('.react-flow'));
  return { x: x + dx, y: y + dy };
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
async function jot(page: Page, at: Spot, label: string) {
  await page.mouse.dblclick(at.x, at.y);
  await expect(field(page)).toBeFocused();
  await page.keyboard.insertText(label);
}
async function expectAt(target: Locator, at: Spot) {
  const center = await centerOf(target);
  expect(Math.abs(center.x - at.x)).toBeLessThan(3);
  expect(Math.abs(center.y - at.y)).toBeLessThan(3);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await draw(page, SOURCE, 'C');
});

// @verifies SPEC-EDIT-026 SPEC-EDIT-029
test('ST-STICKY-01 何もない所をダブルクリックすると、その場所に書け、図は動かない', async ({
  page,
}) => {
  const before = await boxOf(node(page, 'A'));
  const at = await spot(page, 90, 330);
  await jot(page, at, '検索が遅い');
  await expectAt(draft(page), at);
  expect(await source(page)).toBe(SOURCE);
  await page.keyboard.press('Enter');
  await expect(node(page, 'N1')).toHaveText('検索が遅い');
  await expect(draft(page)).toHaveCount(0);
  // 全体を収め直すと、書いた場所が分からなくなる
  await page.waitForTimeout(300);
  await expectAt(node(page, 'N1'), at);
  expect(await boxOf(node(page, 'A'))).toEqual(before);
  const code = await source(page);
  expect(code.startsWith(`${SOURCE}\n  N1[検索が遅い]\n  N1@{ x: `)).toBe(true);
  expect(code).toMatch(/\n {2}N1@\{ x: \d+, y: \d+ \}$/);
});

// @verifies SPEC-EDIT-026 SPEC-EDIT-029
test('ST-STICKY-02 書いている途中で別の所をダブルクリックすると、確定して次を書ける', async ({
  page,
}) => {
  const spots = [await spot(page, 90, 330), await spot(page, 90, 420), await spot(page, 300, 480)];
  for (const [i, at] of spots.entries()) await jot(page, at, `付箋${i + 1}`);
  await page.keyboard.press('Enter');
  for (const [i, at] of spots.entries()) {
    await expect(node(page, `N${i + 1}`)).toHaveText(`付箋${i + 1}`);
    await expectAt(node(page, `N${i + 1}`), at);
  }
});

// @verifies SPEC-EDIT-026 SPEC-EDIT-029
test('ST-STICKY-03 見出しだけの本文でも、その場所に続けて書ける', async ({ page }) => {
  await write(page, 'flowchart TD');
  await expect(page.locator('.react-flow__node')).toHaveCount(0);
  await page.waitForTimeout(250);
  const spots = [await spot(page, 200, 200), await spot(page, 420, 380)];
  for (const [i, at] of spots.entries()) {
    await jot(page, at, `付箋${i + 1}`);
    await page.keyboard.press('Enter');
    await expect(node(page, `N${i + 1}`)).toBeVisible();
    await page.waitForTimeout(300);
    for (const [j, was] of spots.slice(0, i + 1).entries())
      await expectAt(node(page, `N${j + 1}`), was);
  }
});

// @verifies SPEC-EDIT-026
test('ST-STICKY-04 空の本文を開いた直後の、はじめの 1 枚も、その場所に残る', async ({ page }) => {
  await write(page, 'flowchart TD');
  await expect(page.locator('.react-flow__node')).toHaveCount(0);
  // 下書きが残り、開き直しても同じ本文になる
  await page.waitForTimeout(1_000);
  await page.reload();
  await expect(editor(page)).toContainText('flowchart TD');
  await expect(page.locator('.react-flow__node')).toHaveCount(0);
  const at = await spot(page, 160, 220);
  await jot(page, at, '一枚目');
  await page.keyboard.press('Enter');
  await expect(node(page, 'N1')).toBeVisible();
  await page.waitForTimeout(300);
  await expectAt(node(page, 'N1'), at);
});

for (const [name, id, written] of [
  ['外の枠', 'S', '    end\n    N1[新]\n  end\n  A --> C\n'],
  ['入れ子の枠', 'T', '      B[乙]\n      N1[新]\n    end\n  end\n  A --> C\n'],
] as const) {
  // @verifies SPEC-EDIT-027
  test(`ST-STICKY-05 ${name}の中をダブルクリックすると、その枠に入る`, async ({ page }) => {
    const code =
      'flowchart TD\n  subgraph S[外]\n    A[甲]\n    subgraph T[内]\n      B[乙]\n    end\n  end\n  A --> C';
    await draw(page, code, 'C');
    const frame = await boxOf(node(page, id));
    // 枠の左下の余白
    const at = { x: frame.x + 8, y: frame.y + frame.height - 6 };
    await jot(page, at, '新');
    await page.keyboard.press('Enter');
    await expect(node(page, 'N1')).toHaveText('新');
    await expectAt(node(page, 'N1'), at);
    expect(await source(page)).toContain(written);
  });
}

// @verifies SPEC-EDIT-001
test('ST-STICKY-06 ノードの上のダブルクリックは、そのノードの文字の編集になる', async ({
  page,
}) => {
  await node(page, 'B').dblclick();
  await expect(field(page)).toHaveValue('乙');
  await expect(draft(page)).toHaveCount(0);
  await page.keyboard.press('Escape');
  expect(await source(page)).toBe(SOURCE);
});

// @verifies SPEC-EDIT-028 SPEC-HIST-001
test('ST-STICKY-07 1 回の Ctrl+Z で、足したノードと位置が一緒に消える', async ({ page }) => {
  await jot(page, await spot(page, 90, 330), '消す');
  await page.keyboard.press('Enter');
  await expect(node(page, 'N1')).toHaveText('消す');
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+Z');
  await expect(node(page, 'N1')).toHaveCount(0);
  expect(await source(page)).toBe(SOURCE);
  await page.keyboard.press('ControlOrMeta+Y');
  await expect(node(page, 'N1')).toHaveText('消す');
  expect(await source(page)).toMatch(/N1\[消す\]\n {2}N1@\{ x: \d+, y: \d+ \}$/);
});

// @verifies SPEC-EDIT-028
test('ST-STICKY-08 Escape か、文字を入れない確定では、何も残らず、履歴も増えない', async ({
  page,
}) => {
  const at = await spot(page, 90, 330);
  const before = await boxOf(node(page, 'A'));
  const leave = [
    () => page.keyboard.press('Escape'),
    () => page.keyboard.press('Enter'),
    async () => {
      const away = await spot(page, 90, 460);
      await page.mouse.click(away.x, away.y);
    },
    async () => {
      await page.keyboard.insertText('書きかけ');
      await page.keyboard.press('Escape');
    },
  ];
  for (const act of leave) {
    await jot(page, at, '');
    await act();
    await expect(field(page)).toHaveCount(0);
    expect(await source(page)).toBe(SOURCE);
  }
  expect(await boxOf(node(page, 'A'))).toEqual(before);
  // 履歴が増えていれば、本文はここで戻らない
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+Z');
  await expect.poll(() => source(page)).not.toBe(SOURCE);
});

// @verifies SPEC-EDIT-012
test('ST-STICKY-09 本文に誤りがある間は、欄を出さずに理由を出す', async ({ page }) => {
  await write(page, `${SOURCE}\n  Z[`);
  await expect(page.getByRole('region', { name: '図' })).toHaveAttribute('data-stale', 'true');
  const at = await spot(page, 90, 330);
  await page.mouse.dblclick(at.x, at.y);
  await expect(page.getByRole('status')).toContainText('先に本文の誤り');
  await expect(field(page)).toHaveCount(0);
  expect(await source(page)).toBe(`${SOURCE}\n  Z[`);
});

for (const [name, code, last] of [
  ['状態遷移図', 'stateDiagram-v2\n  A --> B', 'B'],
  ['クラス図', 'classDiagram\n  A <|-- B', 'B'],
  ['スイムレーン図', 'swimlane LR\n  subgraph L[甲]\n    A --> B\n  end', 'B'],
] as const) {
  // @verifies SPEC-EDIT-026
  test(`ST-STICKY-10 位置を書けない${name}では、何も起きない`, async ({ page }) => {
    await draw(page, code, last);
    const at = await spot(page, 30, 560);
    await page.mouse.dblclick(at.x, at.y);
    await page.waitForTimeout(200);
    await expect(field(page)).toHaveCount(0);
    expect(await source(page)).toBe(code);
  });
}

// @verifies SPEC-EDIT-026 SPEC-EDIT-007
test('ST-STICKY-11 書いた付箋を、続けてつなげる', async ({ page }) => {
  const at = await spot(page, 90, 420);
  await jot(page, at, '新');
  await page.keyboard.press('Enter');
  await expect(node(page, 'N1')).toHaveText('新');
  await node(page, 'N1').locator('.react-flow__handle-top.source').hover();
  await page.mouse.down();
  const to = await centerOf(node(page, 'B'));
  await page.mouse.move(to.x - 5, to.y - 5, { steps: 5 });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  await expect(edges(page)).toHaveCount(3);
  expect(await source(page)).toContain('\n  N1 --> B');
});
