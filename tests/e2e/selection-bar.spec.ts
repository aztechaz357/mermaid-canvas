import { expect, type Page, test } from '@playwright/test';
import { edges, node, source, write } from './helpers.ts';

const code = 'flowchart TB\n  A[甲] --> B{乙} -->|はい| C[丙]\n  B --> D[(丁)]';
const bar = (page: Page) => page.getByRole('toolbar', { name: '選んだものへの操作' });
const top = (page: Page) => page.locator('.react-flow__panel.toolbar');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
type Rect = { x: number; y: number; width: number; height: number };
async function boxOf(page: Page, target: ReturnType<typeof node>): Promise<Rect> {
  const box = await target.boundingBox();
  if (!box) throw new Error(`見えない: ${page.url()}`);
  return box;
}
const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
/** 上の欄のボタンと選択欄の、名前と位置 */
const layout = (page: Page) =>
  top(page).evaluate((el) =>
    [...el.querySelectorAll('button, select')].map((b) => {
      const { x, y, width } = b.getBoundingClientRect();
      return [b.textContent, Math.round(x), Math.round(y), Math.round(width)];
    }),
  );

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, code);
  // はじめに出る例にも D があるので、文字が変わるまで待つ
  await expect(node(page, 'D')).toHaveText('丁');
});

// @verifies SPEC-VIEW-031
test('ST-BAR-01 上の欄は 2 つに分かれ、何を選んでもボタンが増減せず、動かない', async ({
  page,
}) => {
  await expect(top(page).getByRole('group', { name: '足す' })).toContainText('四角');
  await expect(top(page).getByRole('group', { name: '図全体' })).toContainText('検索');
  const before = await layout(page);
  await node(page, 'A').click();
  expect(await layout(page)).toEqual(before);
  await page.locator('.edge-label').click();
  expect(await layout(page)).toEqual(before);
  await button(page, '四角のノードを足す').click();
  await page.keyboard.press('Enter');
  await node(page, 'N1').click();
  await button(page, '枠で囲む').click();
  await page.keyboard.press('Enter');
  await expect(bar(page)).toContainText('枠');
  expect(await layout(page)).toEqual(before);
});

// @verifies SPEC-VIEW-032
test('ST-BAR-02 選ぶと、名前と操作の欄がすぐ近くに出て、外すと消える', async ({ page }) => {
  await expect(bar(page)).toHaveCount(0);
  await node(page, 'A').click();
  await expect(bar(page)).toContainText('ノード「甲」');
  await expect(page.locator('.selection-status')).toContainText('ノード「甲」');
  const [a, b] = [await boxOf(page, node(page, 'A')), await boxOf(page, bar(page))];
  expect(overlaps(a, b)).toBe(false);
  // 上下左右のどこかで、すぐ隣にある
  const gap = Math.max(
    b.x - a.x - a.width,
    a.x - b.x - b.width,
    b.y - a.y - a.height,
    a.y - b.y - b.height,
  );
  expect(gap).toBeLessThan(20);

  await page.locator('.edge-label').click();
  await expect(bar(page)).toContainText('矢印「はい」');
  await page.keyboard.press('Escape');
  await expect(bar(page)).toHaveCount(0);
  await expect(edges(page).and(page.locator('.selected'))).toHaveCount(0);
  expect(await source(page)).toBe(code);
});

// @verifies SPEC-VIEW-032 SPEC-VIEW-033
test('ST-BAR-03 Shift を押している間は、欄の下の要素も選べ、数が出る', async ({ page }) => {
  await node(page, 'C').click();
  await expect(bar(page)).toBeVisible();
  const b = await boxOf(page, bar(page));
  await page.keyboard.down('Shift');
  const under = await page.evaluate(
    ({ x, y, width, height }) =>
      document.elementFromPoint(x + width / 2, y + height / 2)?.closest('.selection-bar') !== null,
    b,
  );
  expect(under).toBe(false);
  for (const id of ['A', 'B']) await node(page, id).click();
  await page.keyboard.up('Shift');
  await expect(bar(page)).toContainText('3 個を選択中');
  await button(page, '削除').click();
  await expect(node(page, 'D')).toBeVisible();
  await expect(node(page, 'A')).toHaveCount(0);
  await expect(bar(page)).toHaveCount(0);
});

// @verifies SPEC-VIEW-032
test('ST-BAR-04 動かす間と文字を入れる間は隠れ、終わるとまた出る', async ({ page }) => {
  await node(page, 'A').click();
  await expect(bar(page)).toBeVisible();
  const { x, y, width, height } = await boxOf(page, node(page, 'A'));
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 2 + 40, y + height / 2 + 30, { steps: 4 });
  await expect(bar(page)).toBeHidden();
  await page.mouse.up();
  await expect(bar(page)).toBeVisible();
  await button(page, '文字').click();
  await expect(bar(page)).toBeHidden();
  await page.keyboard.insertText('変えた');
  await page.keyboard.press('Enter');
  await expect(bar(page)).toContainText('ノード「変えた」');
});

/** ブラウザの幅を変え、どのノードを選んでも、欄が図の欄に収まることを確かめる */
async function expectBarInside(page: Page, width: number) {
  await page.setViewportSize({ width, height: 720 });
  const pane = await boxOf(page, page.locator('.react-flow'));
  // 幅を変えても、図は収め直されない。はみ出した要素は押せないので、収めてから押す
  await expect(async () => {
    await page.locator('.react-flow__controls-fitview').click();
    for (const id of ['A', 'B', 'C', 'D']) {
      const n = await boxOf(page, node(page, id));
      expect(n.x).toBeGreaterThanOrEqual(pane.x);
      expect(n.x + n.width).toBeLessThanOrEqual(pane.x + pane.width);
    }
  }).toPass();
  for (const id of ['A', 'B', 'C', 'D']) {
    await page.keyboard.press('Escape');
    await expect(bar(page)).toHaveCount(0);
    await node(page, id).click();
    await expect(bar(page)).toBeVisible();
    const b = await boxOf(page, bar(page));
    expect(b.x).toBeGreaterThanOrEqual(pane.x);
    expect(b.x + b.width).toBeLessThanOrEqual(pane.x + pane.width);
    expect(b.y + b.height).toBeLessThanOrEqual(pane.y + pane.height);
    if (pane.width < 520) expect(b.y + b.height).toBeGreaterThan(pane.y + pane.height - 20);
    else expect(overlaps(b, await boxOf(page, node(page, id)))).toBe(false);
  }
}

// @verifies SPEC-VIEW-033
test('ST-BAR-05 図の欄が狭ければ下の端に出し、はみ出さない', async ({ page }) => {
  await expectBarInside(page, 640);
});

// @verifies SPEC-VIEW-033
test('ST-BAR-12 図の欄が広ければ、選んだものを覆わず、はみ出さない', async ({ page }) => {
  await expectBarInside(page, 1280);
});

// @verifies SPEC-VIEW-033
test('ST-BAR-13 図の欄が少し狭くても、選んだものを覆わず、はみ出さない', async ({ page }) => {
  await expectBarInside(page, 900);
});

// @verifies SPEC-VIEW-031
test('ST-BAR-09 図の欄が狭くて上の欄が何段になっても、図に重ならない', async ({ page }) => {
  await page.setViewportSize({ width: 760, height: 720 });
  await page.goto('/');
  await expect(node(page, 'A')).toBeVisible();
  const gap = async () => {
    const [bar, first] = [await boxOf(page, top(page)), await boxOf(page, node(page, 'A'))];
    return first.y - bar.y - bar.height;
  };
  await expect.poll(gap).toBeGreaterThan(0);
  // 「自動配置に戻す」が増えて、段も増える
  await write(page, 'flowchart TD\n  A@{ x: 1, y: 1 } --> B');
  await expect(button(page, '自動配置に戻す')).toBeVisible();
  await expect.poll(gap).toBeGreaterThan(0);
});

// @verifies SPEC-VIEW-009 SPEC-VIEW-031
test('ST-BAR-10 「全体を収める」を押しても、等倍より大きくせず、上の欄に重ならない', async ({
  page,
}) => {
  await write(page, 'flowchart TD\n  A --> B');
  await expect(node(page, 'D')).toHaveCount(0);
  const zoom = () =>
    page
      .locator('.react-flow__viewport')
      .evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
  await expect.poll(zoom).toBe(1);
  await page.locator('.react-flow__controls-zoomout').click();
  await expect.poll(zoom).toBeLessThan(1);
  await page.locator('.react-flow__controls-fitview').click();
  await expect.poll(zoom).toBe(1);
  expect(overlaps(await boxOf(page, top(page)), await boxOf(page, node(page, 'A')))).toBe(false);
});

// @verifies SPEC-VIEW-031 SPEC-VIEW-033
test('ST-BAR-11 操作の欄は、上の欄に重ならない', async ({ page }) => {
  await node(page, 'C').click();
  // 図を上へ動かし、選んだものを上の欄に近づける
  const before = await boxOf(page, node(page, 'C'));
  await page.mouse.move(1200, 650);
  await page.mouse.down();
  await page.mouse.move(1200, 650 - (before.y - 45), { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await boxOf(page, node(page, 'C'))).y).toBeLessThan(50);
  const [upper, near] = [await boxOf(page, top(page)), await boxOf(page, bar(page))];
  expect(near.y - upper.y - upper.height).toBeGreaterThanOrEqual(0);
});

// @verifies SPEC-VIEW-034
test('ST-BAR-06 形と線を絵で選べ、今のものに印が付く', async ({ page }) => {
  await expect(button(page, 'ひし形のノードを足す').locator('svg')).toBeVisible();
  await node(page, 'B').click();
  const shapes = bar(page).getByRole('group', { name: '形' });
  await expect(shapes.locator('button svg')).toHaveCount(5);
  await expect(shapes.locator('[aria-pressed="true"]')).toHaveAccessibleName('ひし形');
  await shapes.getByRole('button', { name: '丸', exact: true }).click();
  await expect.poll(() => source(page)).toContain('B((乙))');
  await expect(shapes.locator('[aria-pressed="true"]')).toHaveAccessibleName('丸');
  await page.locator('.edge-label').click();
  const lines = bar(page).getByRole('group', { name: '線の種類' });
  await expect(lines.locator('button svg')).toHaveCount(4);
  await expect(lines.locator('[aria-pressed="true"]')).toHaveAccessibleName('実線の矢印');
});

// @verifies SPEC-VIEW-035
test('ST-BAR-07 マウスを重ねるかキーボードで移ると、短い説明が出る', async ({ page }) => {
  const tip = page.getByRole('tooltip');
  await expect(tip).toHaveCount(0);
  await button(page, '検索').hover();
  await expect(tip).toHaveText('図の中の文字を探す（Ctrl+F）');
  await node(page, 'A').click();
  await expect(tip).toHaveCount(0);
  await button(page, '枠で囲む').hover();
  await expect(tip).toHaveText(
    '選んだノードを、題の付いた枠で囲む。Shift を押しながらドラッグすると、まとめて選べる',
  );
  await page.keyboard.press('Tab');
  await button(page, '削除').focus();
  await expect(tip).toHaveText('選んだものを図から消す（Delete）');
});

// @verifies SPEC-VIEW-031 SPEC-VIEW-032
test('ST-BAR-08 ほかの図種でも、足す操作は上に、選んだものへの操作は近くに出す', async ({
  page,
}) => {
  for (const [text, id, add, name, own] of [
    ['sequenceDiagram\n  A->>B: 頼む', 'A', '参加者', '参加者「A」', '自分に送る'],
    ['classDiagram\n  class A', 'A', 'クラス', 'クラス「A」', '操作を足す'],
    ['stateDiagram-v2\n  A --> B', 'A', '状態', '状態「A」', '開始からつなぐ'],
    ['erDiagram\n  A ||--o{ B : 持つ', 'A', 'エンティティ', 'エンティティ「A」', '属性を足す'],
  ] as const) {
    await write(page, text);
    await expect(node(page, id)).toBeVisible();
    await expect(top(page).getByRole('group', { name: '足す' })).toContainText(add);
    const before = await layout(page);
    await node(page, id).click();
    await expect(bar(page)).toContainText(name);
    await expect(bar(page).getByRole('button', { name: own, exact: true })).toBeVisible();
    expect(await layout(page)).toEqual(before);
  }
});

// @verifies SPEC-VIEW-053
test('ST-BAR-14 図の中のものを見える所へ寄せようとしても、図の欄はずれない', async ({ page }) => {
  await write(page, 'sequenceDiagram\n  A->>B: 頼む\n  B-->>A: 返す');
  await page.locator('.edge-label', { hasText: '頼む' }).click();
  const start = button(page, '活性を始める');
  await expect(start).toBeVisible();
  await bar(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  // 図の部品は、ずれた欄を後から元に戻す。戻る前の位置を比べるので、同じ処理の中で測る
  const tops = await start.evaluate((el) =>
    (['start', 'center', 'end'] as const).map((block) => {
      const before = el.getBoundingClientRect().top;
      el.scrollIntoView({ block });
      return el.getBoundingClientRect().top - before;
    }),
  );
  expect(tops).toEqual([0, 0, 0]);
  await start.click();
  await expect.poll(() => source(page)).toContain('A->>+B: 頼む');
});
