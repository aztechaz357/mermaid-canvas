import { expect, type Page, test } from '@playwright/test';
import { edges, editor, node, source, write } from './helpers.ts';

const SOURCE = 'flowchart TD\n  P[甲] --> Q[乙]\n  Q -->|次| R[丙]';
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
