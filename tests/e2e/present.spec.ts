import { expect, type Locator, type Page, test } from '@playwright/test';
import { edges, node, sampleGone, settled, source, write } from './helpers.ts';

const code = 'flowchart TB\n  A[甲] --> B{乙} -->|はい| C[丙]\n  subgraph S[組]\n    D[丁]\n  end';
const bar = (page: Page) => page.getByRole('toolbar', { name: '選んだものへの操作' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const adding = (page: Page) => page.getByRole('group', { name: '足す' });
const shape = (page: Page, id: string) => node(page, id).locator('.shape');
const viewport = (page: Page) => page.locator('.react-flow__viewport');
const transform = (page: Page) => viewport(page).getAttribute('style');

async function present(page: Page) {
  await button(page, 'プレゼン').click();
  await expect(button(page, '終わる')).toBeVisible();
}

async function centerOf(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error('見えない');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, right: box.x + box.width };
}

async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 3 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, code);
  await expect(node(page, 'D')).toHaveText('丁');
});

// @verifies SPEC-VIEW-044 SPEC-VIEW-045
test('ST-PRESENT-01 押したものだけを強調し、操作の欄もつまみも出さず、終わると編集できる', async ({
  page,
}) => {
  await expect(button(page, '終わる')).toHaveCount(0);
  await expect(button(page, '分岐を角に揃える')).toBeVisible();
  await expect(button(page, '流れに揃える')).toBeVisible();
  await present(page);
  await expect(button(page, '分岐を角に揃える')).toHaveCount(0);
  await expect(button(page, '流れに揃える')).toHaveCount(0);
  await expect(adding(page)).toHaveCount(0);
  await expect(button(page, '↓ SVG')).toHaveCount(0);

  await node(page, 'A').click();
  await expect(shape(page, 'A')).toHaveClass(/selected/);
  await expect(page.locator('.selection-status')).toHaveText('ノード「甲」');
  await expect(node(page, 'A').locator('.react-flow__handle').last()).toBeHidden();
  await page.locator('.edge-label').click();
  await expect(shape(page, 'A')).not.toHaveClass(/selected/);
  await expect(page.locator('.react-flow__edge.selected')).toHaveCount(1);
  await expect(page.locator('.edge-end')).toHaveCount(0);
  await expect(bar(page)).toHaveCount(0);
  const pane = await page.locator('.react-flow').boundingBox();
  if (!pane) throw new Error('見えない');
  await page.mouse.click(pane.x + pane.width - 30, pane.y + pane.height - 60);
  await expect(page.locator('.react-flow .selected')).toHaveCount(0);

  await node(page, 'A').click();
  await button(page, '終わる').click();
  await expect(adding(page)).toBeVisible();
  await expect(bar(page)).toContainText('ノード「甲」');
  await node(page, 'A').dblclick();
  await page.keyboard.insertText('新');
  await page.keyboard.press('Enter');
  await expect.poll(() => source(page)).toContain('A[新]');
});

/** 押す・ダブルクリック・引く・消すを、出ている要素と、線を引く点のある縁のすべてで試す */
async function tryEditing(page: Page) {
  const targets = page.locator(
    '.react-flow__node:is(.react-flow__node-shape, .react-flow__node-task, .react-flow__node-step, .react-flow__node-timelineItem, .react-flow__node-caption, .react-flow__node-note), .class-member, .class-annotation, .edge-label',
  );
  const count = Math.min(await targets.count(), 7);
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const target = targets.nth(i);
    const at = await centerOf(target);
    await page.mouse.click(at.x, at.y);
    await page.keyboard.press('Delete');
    await page.mouse.dblclick(at.x, at.y);
    await page.keyboard.press('Backspace');
    // 引くと画面が動くので、次は、動いた先の右の縁を逆に引いて戻す
    await drag(page, at, { x: at.x + 70, y: at.y + 50 });
    const edge = { x: at.right + 69, y: at.y + 50 };
    await drag(page, edge, { x: edge.x - 70, y: edge.y - 50 });
  }
  await page.keyboard.press('ControlOrMeta+z');
}

async function expectUntouched(page: Page, samples: readonly string[]) {
  for (const sample of samples) {
    await write(page, sample);
    await expect(page.locator('section[data-stale="false"]')).toBeVisible();
    // 本文が図に届くまで待つ
    await page.waitForTimeout(300);
    await settled(viewport(page));
    await present(page);
    await tryEditing(page);
    expect(await source(page), sample).toBe(sample);
    await expect(page.locator('.react-flow textarea')).toHaveCount(0);
    await expect(bar(page)).toHaveCount(0);
    await expect(page.locator('footer p')).toHaveCount(0);
    await button(page, '終わる').click();
  }
}

// @verifies SPEC-VIEW-045
test('ST-PRESENT-02 フローチャートとスイムレーン図を、図のどの操作でも変えない', async ({
  page,
}) => {
  test.setTimeout(30_000);
  await expectUntouched(page, [
    code,
    'swimlane LR\n  subgraph sales[営業]\n    A[受注] --> B[確認]\n  end\n  subgraph store[倉庫]\n    C[出荷]\n  end\n  B -->|あり| C',
  ]);
});

// @verifies SPEC-VIEW-045
test('ST-PRESENT-03 状態遷移図とブロック図を、図のどの操作でも変えない', async ({ page }) => {
  test.setTimeout(30_000);
  await expectUntouched(page, [
    'stateDiagram-v2\n  [*] --> Idle\n  Idle --> Run : 開始\n  state Run {\n    X --> Y\n  }\n  note right of Idle : 待つ',
    'block-beta\n  columns 2\n  A["開始"] B["次"]\n  A -- "送信" --> B',
  ]);
});

// @verifies SPEC-VIEW-045
test('ST-PRESENT-04 C4 図とユースケース図を、図のどの操作でも変えない', async ({ page }) => {
  test.setTimeout(30_000);
  await expectUntouched(page, [
    'C4Container\n  Person(u, "客")\n  System_Boundary(shop, "販売") {\n    Container(web, "注文", "TS", "購入する")\n  }\n  Rel(u, web, "使う", "HTTPS")',
    'usecase\n  actor User("客")\n  systemBoundary shop["店"]\n    Buy("買う")\n  end\n  User --> Buy',
  ]);
});

// @verifies SPEC-VIEW-045
test('ST-PRESENT-08 シーケンス図と ER 図を、図のどの操作でも変えない', async ({ page }) => {
  test.setTimeout(30_000);
  await expectUntouched(page, [
    'sequenceDiagram\n  participant A\n  participant B\n  A->>B: 依頼\n  Note over A: 控え\n  loop 毎日\n    B->>A: 返事\n  end',
    'erDiagram\n  CUSTOMER {\n    int id PK\n    string name\n  }\n  CUSTOMER ||--o{ ORDER : places',
  ]);
});

// @verifies SPEC-VIEW-045
test('ST-PRESENT-09 クラス図と要求図を、図のどの操作でも変えない', async ({ page }) => {
  test.setTimeout(30_000);
  await expectUntouched(page, [
    'classDiagram\n  class A {\n    <<interface>>\n    +名前\n    +動く()\n  }\n  A <|-- B : 継ぐ',
    'requirementDiagram\n  requirement login {\n    id: 1\n    text: "入れる"\n    risk: high\n    verifymethod: test\n  }\n  element auth {\n    type: design\n  }\n  auth - satisfies -> login',
  ]);
});

// @verifies SPEC-VIEW-045
test('ST-PRESENT-10 マインドマップとガントチャートを、図のどの操作でも変えない', async ({
  page,
}) => {
  test.setTimeout(30_000);
  await expectUntouched(page, [
    'mindmap\n  root\n    A\n      C\n    B',
    'gantt\n  dateFormat YYYY-MM-DD\n  section 設計\n    調べる :a1, 2024-01-01, 3d\n    書く :b1, 2024-01-05, 5d',
  ]);
});

// @verifies SPEC-VIEW-045
test('ST-PRESENT-11 ジャーニーとタイムラインを、図のどの操作でも変えない', async ({ page }) => {
  test.setTimeout(30_000);
  await expectUntouched(page, [
    'journey\n  section 店内\n    探す: 2: 客, 店員\n    選ぶ: 4: 客',
    'timeline\n  title 計画\n  2024 : 企画 : 調査\n  2025 : 公開',
  ]);
});

// @verifies SPEC-VIEW-045
test('ST-PRESENT-05 縦の線から引いても、メッセージも活性も足さない', async ({ page }) => {
  const sample = 'sequenceDiagram\n  participant A\n  participant B\n  A->>B: 依頼\n  B->>A: 返事';
  await write(page, sample);
  // 前の図にも A と 2 本の矢印がある。見本と同じく、D が消えれば入れ替わっている
  await sampleGone(page);
  await expect(edges(page)).toHaveCount(2);
  await settled(node(page, 'A'));
  await present(page);
  for (const to of ['A', 'B']) {
    const a = await centerOf(node(page, 'A'));
    const b = await centerOf(node(page, to));
    await drag(page, { x: a.x, y: a.y + 45 }, { x: b.x, y: b.y + 130 });
  }
  await expect(page.locator('.react-flow__connection')).toHaveCount(0);
  expect(await source(page)).toBe(sample);
});

// @verifies SPEC-VIEW-046
test('ST-PRESENT-06 拡大・移動・検索が使え、検索の欄の Escape は欄だけを閉じる', async ({
  page,
}) => {
  await settled(viewport(page));
  const before = await transform(page);
  await present(page);
  // 入るときに、見えている場所は動かない
  await settled(viewport(page));
  expect(await transform(page)).toBe(before);

  const from = await centerOf(node(page, 'A'));
  await drag(page, from, { x: from.x + 60, y: from.y + 40 });
  await expect.poll(async () => Math.round((await centerOf(node(page, 'A'))).x - from.x)).toBe(60);
  const width = (await node(page, 'A').boundingBox())?.width ?? 0;
  await page.locator('.react-flow__controls-zoomout').click();
  await expect.poll(async () => (await node(page, 'A').boundingBox())?.width).toBeLessThan(width);

  await page.keyboard.press('ControlOrMeta+f');
  const field = page.getByRole('searchbox', { name: '図の中を検索' });
  await field.fill('丙');
  await expect(node(page, 'C')).toHaveClass(/found-current/);
  await field.press('Escape');
  await expect(field).toHaveCount(0);
  await expect(button(page, '終わる')).toBeVisible();
  await button(page, '検索').click();
  await expect(field).toBeFocused();
  await field.press('Escape');

  await node(page, 'A').click();
  await page.keyboard.press('Escape');
  await expect(button(page, '終わる')).toHaveCount(0);
  await expect(adding(page)).toBeVisible();
});

// @verifies SPEC-VIEW-047
test('ST-PRESENT-07 コードを書き換えると図に反映し、開き直すと編集できる状態に戻る', async ({
  page,
}) => {
  await present(page);
  await write(page, `${code}\n  C --> E[戊]`);
  await expect(node(page, 'E')).toHaveText('戊');
  // コードの欄の Escape では終わらない
  await page.keyboard.press('Escape');
  await expect(button(page, '終わる')).toBeVisible();
  // コードの欄では、元に戻せる
  await page.keyboard.press('ControlOrMeta+z');
  await expect(node(page, 'E')).toHaveCount(0);
  await page.reload();
  await expect(node(page, 'D')).toHaveText('丁');
  await expect(adding(page)).toBeVisible();
});

// @verifies SPEC-VIEW-046
test('ST-PRESENT-12 低い画面でコードを変えてから終わっても、上の欄が図を隠さない', async ({
  page,
}) => {
  await page.setViewportSize({ width: 780, height: 500 });
  await write(page, 'flowchart TD\n  A --> B');
  await sampleGone(page);
  await settled(node(page, 'B'));
  await page.getByRole('button', { name: 'プレゼン', exact: true }).click();
  await write(page, 'flowchart TD\n  A --> B\n  B --> C');
  await settled(node(page, 'C'));
  await page.getByRole('button', { name: '終わる' }).click();
  await expect(page.getByRole('button', { name: '線のジャンプ' })).toBeVisible();
  const [bar, a] = [
    await page.locator('.react-flow__panel.toolbar').boundingBox(),
    await node(page, 'A').boundingBox(),
  ];
  if (!bar || !a) throw new Error('見えない');
  expect(a.y).toBeGreaterThanOrEqual(bar.y + bar.height);
});
