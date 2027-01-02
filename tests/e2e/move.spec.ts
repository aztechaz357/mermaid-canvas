import { expect, type Page, test } from '@playwright/test';
import { edges, editor, node, settled, source, write } from './helpers.ts';

const SOURCE = 'flowchart TD\n  P[甲] --> Q[乙]\n  Q -->|次| R[丙]';
const selected = (page: Page) => page.locator('.react-flow__node:has(.selected)');
const resetButton = (page: Page) => page.getByRole('button', { name: '自動配置に戻す' });

async function box(page: Page, id: string) {
  const found = await node(page, id).boundingBox();
  if (!found) throw new Error(`${id} が見えない`);
  return found;
}

/** ノードの左寄りをつかんで動かす。`release` が偽なら、つかんだままにする。 */
async function dragNode(page: Page, id: string, dx: number, dy: number, release = true) {
  await node(page, id).hover({ position: { x: 8, y: 12 } });
  const { x, y } = await box(page, id);
  await page.mouse.down();
  await page.mouse.move(x + 8 + dx / 2, y + 12 + dy / 2, { steps: 4 });
  await page.mouse.move(x + 8 + dx, y + 12 + dy, { steps: 4 });
  if (release) await page.mouse.up();
}

/** 矢印の両端の、画面での座標。 */
function ends(page: Page, index: number) {
  return edges(page)
    .nth(index)
    .locator('path.react-flow__edge-path')
    .evaluate((path: SVGPathElement) => {
      const matrix = path.getScreenCTM();
      if (!matrix) throw new Error('線が見えない');
      return [0, path.getTotalLength()].map((at) => {
        const { x, y } = path.getPointAtLength(at).matrixTransform(matrix);
        return { x, y };
      });
    });
}

async function expectAttached(page: Page, index: number, id: string) {
  const b = await box(page, id);
  const [, end] = await ends(page, index);
  // 線は、矢印の先の分だけ手前で終わる
  expect(end?.x).toBeGreaterThan(b.x - 15);
  expect(end?.x).toBeLessThan(b.x + b.width + 15);
  expect(end?.y).toBeGreaterThan(b.y - 15);
  expect(end?.y).toBeLessThan(b.y + b.height + 15);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, SOURCE);
  await expect(edges(page)).toHaveCount(2);
  await node(page, 'R').hover();
});

// @verifies SPEC-MOVE-001
test('ST-MOVE-01 動かすと、位置が本文に書かれ、ほかのノードと表示は動かない', async ({ page }) => {
  const [p, r] = [await box(page, 'P'), await box(page, 'R')];
  await dragNode(page, 'R', 150, -60);
  expect(await source(page)).toMatch(/^flowchart TD\n[\s\S]*\n {2}R@\{ x: \d+, y: \d+ \}$/);
  expect((await source(page)).startsWith(SOURCE)).toBe(true);
  // 表示の位置や拡大率が変わると、動かした先が分からなくなる
  await page.waitForTimeout(300);
  const [p2, r2] = [await box(page, 'P'), await box(page, 'R')];
  expect(Math.abs(p2.x - p.x) + Math.abs(p2.y - p.y)).toBeLessThan(2);
  expect(Math.abs(r2.x - r.x - 150)).toBeLessThan(3);
  expect(Math.abs(r2.y - r.y + 60)).toBeLessThan(3);
  await expectAttached(page, 1, 'R');
});

// @verifies SPEC-MOVE-001
test('ST-MOVE-02 左や上にも動かせる', async ({ page }) => {
  const [before, other] = [await box(page, 'P'), await box(page, 'R')];
  await dragNode(page, 'P', -200, -80);
  expect(Math.abs((await box(page, 'R')).x - other.x)).toBeLessThan(2);
  const after = await box(page, 'P');
  expect(Math.abs(after.x - before.x + 200)).toBeLessThan(3);
  expect(Math.abs(after.y - before.y + 80)).toBeLessThan(3);
});

// @verifies SPEC-MOVE-003
test('ST-MOVE-03 つかんでいる間も、矢印が付いてくる', async ({ page }) => {
  const other = await box(page, 'P');
  await dragNode(page, 'R', 150, -60, false);
  expect(Math.abs((await box(page, 'P')).x - other.x)).toBeLessThan(2);
  await expectAttached(page, 1, 'R');
  expect(await source(page)).toBe(SOURCE);
  await page.mouse.up();
});

// @verifies SPEC-MOVE-002
test('ST-MOVE-04 同じ本文を開き直すと、同じ配置になる', async ({ page }) => {
  await dragNode(page, 'R', 150, -60);
  await dragNode(page, 'Q', -120, 30);
  const saved = await source(page);
  expect(saved.match(/@\{/g)).toHaveLength(2);
  const gaps = async () => {
    const [p, q, r] = [await box(page, 'P'), await box(page, 'Q'), await box(page, 'R')];
    // 拡大率によらず比べられるように、ノードの高さを単位にする
    return [q.x - p.x, q.y - p.y, r.x - p.x, r.y - p.y].map((d) => d / p.height);
  };
  const before = await gaps();
  await page.reload();
  await write(page, saved);
  await expect(edges(page)).toHaveCount(2);
  await node(page, 'R').hover();
  for (const [i, gap] of (await gaps()).entries()) expect(gap).toBeCloseTo(before[i] ?? 0, 1);
});

// @verifies SPEC-MOVE-006
test('ST-MOVE-05 動かした後もラベルを変えられ、位置は残る', async ({ page }) => {
  await dragNode(page, 'R', 150, -60);
  await node(page, 'R').dblclick();
  await page.keyboard.insertText('変更');
  await page.keyboard.press('Enter');
  await expect(node(page, 'R')).toHaveText('変更');
  expect(await source(page)).toMatch(/R\[変更\]\n {2}R@\{ x: \d+, y: \d+ \}$/);
});

// @verifies SPEC-HIST-001
test('ST-MOVE-06 1 回の Ctrl+Z で、動かす前に戻る', async ({ page }) => {
  const before = await box(page, 'R');
  await dragNode(page, 'R', 150, -60);
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+Z');
  await expect.poll(async () => Math.abs((await box(page, 'R')).x - before.x)).toBeLessThan(2);
  expect(await source(page)).toBe(SOURCE);
});

// @verifies SPEC-MOVE-005
test('ST-MOVE-07 ボタンで、すべて自動配置に戻せる', async ({ page }) => {
  await expect(resetButton(page)).toHaveCount(0);
  await dragNode(page, 'R', 150, -60);
  await dragNode(page, 'Q', -120, 30);
  await resetButton(page).click();
  expect(await source(page)).toBe(SOURCE);
  await expect(resetButton(page)).toHaveCount(0);
});

// @verifies SPEC-MOVE-004
test('ST-MOVE-08 クリックやダブルクリックだけでは、位置を書かない', async ({ page }) => {
  await node(page, 'R').click();
  await node(page, 'R').dblclick();
  await page.keyboard.press('Escape');
  await dragNode(page, 'R', 2, 2);
  expect(await source(page)).toBe(SOURCE);
  // わずかにぶれたクリックでも選べる
  await dragNode(page, 'P', 2, 2);
  await expect(selected(page)).toHaveCount(1);
  await expect(selected(page)).toHaveAttribute('data-id', 'P');
  expect(await source(page)).toBe(SOURCE);
});

// @verifies SPEC-EDIT-012
test('ST-MOVE-09 本文に誤りがある間は動かせず、理由が出て元の場所に戻る', async ({ page }) => {
  await write(page, `${SOURCE}\n  Z[`);
  await expect(page.getByRole('region', { name: '図' })).toHaveAttribute('data-stale', 'true');
  const before = await box(page, 'R');
  await dragNode(page, 'R', 100, -40);
  await expect(page.getByRole('status')).toContainText('先に本文の誤り');
  expect(Math.abs((await box(page, 'R')).x - before.x)).toBeLessThan(2);
  expect(await source(page)).toBe(`${SOURCE}\n  Z[`);
});

// @verifies SPEC-VIEW-014
test('ST-MOVE-10 動かしている間に、警告やエラーを出さない', async ({ page }) => {
  const messages: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'warning' || m.type() === 'error') messages.push(m.text());
  });
  await page.evaluate(() => {
    window.addEventListener('error', (e) => console.error(e.message));
  });
  await dragNode(page, 'R', 150, -60);
  await dragNode(page, 'R', -80, 30);
  expect(await source(page)).toContain('R@{');
  expect(messages).toEqual([]);
});

/** ノードを押したまま、本文を `code` に変えて図を並べ直す。ポインターは動かさない */
async function relayoutWhilePressing(page: Page, id: string, code: string, last: string) {
  await settled(node(page, id));
  const before = await box(page, id);
  // 図が右へ伸びると、ノードは左へずれる。左寄りをつかむと、ずれた後もポインターの下に残る
  const at = { x: before.x + 12, y: before.y + before.height / 2 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  // 欄をクリックするとポインターが動くので、キーボードだけで書き換える
  await editor(page).focus();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText(code);
  await expect(node(page, last)).toBeVisible();
  await settled(node(page, id));
  // Chrome は、ポインターの下の絵が変わると、同じ座標の mousemove を送ることがある
  await page.mouse.move(at.x, at.y);
  return { before, at };
}

for (const { name, code, isUnder } of [
  { name: 'ノードがポインターの下に残る', code: `${SOURCE}\n  S[丁]`, isUnder: true },
  {
    name: 'ノードがポインターの下から外れる',
    code: 'flowchart LR\n  P[甲] --> Q[乙] --> R[丙] --> S[丁]',
    isUnder: false,
  },
]) {
  // @verifies SPEC-MOVE-007
  test(`ST-MOVE-11 押している間に図が並び直しても、クリックとして選ぶ（${name}）`, async ({
    page,
  }) => {
    await node(page, 'Q').click();
    const { before, at } = await relayoutWhilePressing(page, 'P', code, 'S');
    await page.mouse.up();
    expect(await source(page)).toBe(code);
    await expect(selected(page)).toHaveCount(1);
    await expect(selected(page)).toHaveAttribute('data-id', 'P');
    // 図が本当に動いていて、ポインターとの関係もねらいどおりだったか
    const after = await box(page, 'P');
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(10);
    expect(
      at.x > after.x &&
        at.x < after.x + after.width &&
        at.y > after.y &&
        at.y < after.y + after.height,
    ).toBe(isUnder);
    // Shift を押しながらのクリックで、続けて足せる
    await node(page, 'S').click({ modifiers: ['Shift'] });
    await expect(selected(page)).toHaveCount(2);
    expect(await source(page)).toBe(code);
  });
}

// @verifies SPEC-MOVE-007 SPEC-MOVE-001
test('ST-MOVE-12 押している間に図が並び直しても、ポインターを動かせば、位置を書く', async ({
  page,
}) => {
  const code = `${SOURCE}\n  S[丁]`;
  const { at } = await relayoutWhilePressing(page, 'P', code, 'S');
  await page.mouse.move(at.x - 120, at.y + 40, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => source(page)).toMatch(/\n {2}P@\{ x: \d+, y: \d+ \}$/);
  expect((await source(page)).startsWith(code)).toBe(true);
});

// @verifies SPEC-MOVE-007
test('ST-MOVE-13 シーケンス図でも、押している間に並び直しただけなら、順番を変えずに選ぶ', async ({
  page,
}) => {
  const people = '  participant B\n  participant C\n  B->>C: 依頼';
  await write(page, `sequenceDiagram\n${people}`);
  await expect(node(page, 'P')).toHaveCount(0);
  const code = `sequenceDiagram\n  participant X\n  participant Y\n  participant Z\n${people}`;
  const { before } = await relayoutWhilePressing(page, 'B', code, 'Z');
  await page.mouse.up();
  expect(await source(page)).toBe(code);
  await expect(selected(page)).toHaveAttribute('data-id', 'B');
  expect(Math.abs((await box(page, 'B')).x - before.x)).toBeGreaterThan(10);
});
