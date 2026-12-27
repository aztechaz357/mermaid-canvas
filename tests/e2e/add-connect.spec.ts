import { expect, type Page, test } from '@playwright/test';
import { edges, editor, node, source, write } from './helpers.ts';

const field = (page: Page) => page.getByRole('textbox', { name: 'ラベル' });
const addButton = (page: Page, shape: string) =>
  page.getByRole('button', { name: `${shape}のノードを足す`, exact: true });

/** ノードの中心から見た位置（-0.5〜0.5）を、画面の座標にする。 */
async function pointOn(page: Page, id: string, dx = 0, dy = 0) {
  const box = await node(page, id).boundingBox();
  if (!box) throw new Error(`${id} が見えない`);
  return { x: box.x + box.width * (0.5 + dx), y: box.y + box.height * (0.5 + dy) };
}

const SIDES = ['top', 'right', 'bottom', 'left'] as const;
type Side = (typeof SIDES)[number];

/** ノードの `side` 側の端から線を引き、`to` で離す。引く点が現れて止まるまで待つ。 */
async function pull(
  page: Page,
  id: string,
  side: Side,
  to: () => Promise<{ x: number; y: number }>,
) {
  await node(page, id).locator(`.react-flow__handle-${side}.source`).hover();
  await page.mouse.down();
  const end = await to();
  await page.mouse.move(end.x - 5, end.y - 5, { steps: 5 });
  await page.mouse.move(end.x, end.y, { steps: 5 });
  await page.mouse.up();
}

/** 図が `direction` の向きに並び直すまで待つ。待たずにつかむと、引いている途中でノードが動く */
async function arranged(page: Page, direction: 'TB' | 'BT' | 'LR' | 'RL') {
  await expect(async () => {
    const [a, b] = [await pointOn(page, 'A'), await pointOn(page, 'B')];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const isAcross = direction === 'LR' || direction === 'RL';
    expect(Math.abs(dx) > Math.abs(dy) * 1.5).toBe(isAcross);
    const isForward = direction === 'TB' || direction === 'LR';
    expect(Math.sign(isAcross ? dx : dy)).toBe(isForward ? 1 : -1);
  }).toPass();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, 'flowchart TD\n  A[甲] --> B[乙]\n  A --> C[丙]');
  await expect(node(page, 'C')).toHaveText('丙');
});

for (const [shape, written] of [
  ['四角', 'N1[確認]'],
  ['角丸', 'N1(確認)'],
  ['ひし形', 'N1{確認}'],
  ['丸', 'N1((確認))'],
  ['円柱', 'N1[(確認)]'],
] as const) {
  // @verifies SPEC-EDIT-005
  test(`ST-ADD-01 ${shape}のノードを足し、続けてラベルを書ける`, async ({ page }) => {
    await addButton(page, shape).click();
    await expect(field(page)).toBeFocused();
    await page.keyboard.insertText('確認');
    await page.keyboard.press('Enter');
    await expect(node(page, 'N1')).toHaveText('確認');
    expect(await source(page)).toBe(`flowchart TD\n  A[甲] --> B[乙]\n  A --> C[丙]\n  ${written}`);
  });
}

// @verifies SPEC-EDIT-006
test('ST-ADD-02 続けて足しても、ID が重ならない', async ({ page }) => {
  for (const id of ['N1', 'N2']) {
    await addButton(page, '四角').click();
    await expect(field(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(node(page, id)).toBeVisible();
  }
});

// @verifies SPEC-EDIT-012
test('ST-ADD-03 本文に誤りがある間は足せず、理由が出る', async ({ page }) => {
  await write(page, 'flowchart TD\n  A[甲');
  await addButton(page, '四角').click();
  await expect(page.getByRole('status')).toContainText('先に本文の誤り');
  expect(await source(page)).toBe('flowchart TD\n  A[甲');
});

// @verifies SPEC-EDIT-007
test('ST-CONNECT-01 ノードの端から引いて、別のノードの上で離すとつながる', async ({ page }) => {
  // 端の小さな点ではなく、ノードの上ならどこで離してもよい
  await pull(page, 'B', 'bottom', () => pointOn(page, 'C', 0.2, 0.2));
  await expect(edges(page)).toHaveCount(3);
  expect(await source(page)).toBe('flowchart TD\n  A[甲] --> B[乙]\n  A --> C[丙]\n  B --> C');
});

// @verifies SPEC-EDIT-007
test('ST-CONNECT-02 LR では、右端から引く', async ({ page }) => {
  await write(page, 'flowchart LR\n  A[甲] --> B[乙]\n  A --> C[丙]');
  await arranged(page, 'LR');
  await pull(page, 'B', 'right', () => pointOn(page, 'C'));
  await expect(edges(page)).toHaveCount(3);
  expect(await source(page)).toContain('\n  B --> C');
});

// @verifies SPEC-EDIT-008
test('ST-CONNECT-03 何もない場所や自分の上で離すと、何も起きない', async ({ page }) => {
  const before = await source(page);
  await pull(page, 'B', 'bottom', async () => {
    const { x, y } = await pointOn(page, 'B');
    return { x, y: y + 140 };
  });
  await pull(page, 'B', 'bottom', () => pointOn(page, 'B', 0.2, -0.2));
  await page.waitForTimeout(300);
  expect(await source(page)).toBe(before);
  await expect(edges(page)).toHaveCount(2);
});

// @verifies SPEC-HIST-001
test('ST-CONNECT-04 1 回の Ctrl+Z で、つなぐ前に戻る', async ({ page }) => {
  const before = await source(page);
  await pull(page, 'B', 'bottom', () => pointOn(page, 'C'));
  await expect(edges(page)).toHaveCount(3);
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+Z');
  await expect(edges(page)).toHaveCount(2);
  expect(await source(page)).toBe(before);
});

for (const [direction, side] of [
  ['TB', 'top'],
  ['TB', 'right'],
  ['TB', 'bottom'],
  ['TB', 'left'],
  ['BT', 'bottom'],
  ['LR', 'left'],
  ['RL', 'right'],
] as const) {
  // @verifies SPEC-EDIT-007 SPEC-EDIT-025
  test(`ST-CONNECT-05 ${direction} で ${side} から引いても、同じようにつながる`, async ({
    page,
  }) => {
    const before = `flowchart ${direction}\n  A[甲] --> B[乙]\n  A --> C[丙]`;
    await write(page, before);
    await arranged(page, direction);
    await node(page, 'B').hover();
    for (const one of SIDES) {
      const dot = node(page, 'B').locator(`.react-flow__handle-${one}.source`);
      await expect(dot).toHaveCSS('opacity', '1');
    }
    await pull(page, 'B', side, () => pointOn(page, 'C'));
    await expect(edges(page)).toHaveCount(3);
    expect(await source(page)).toBe(`${before}\n  B --> C`);
  });
}

// @verifies SPEC-EDIT-025
test('ST-CONNECT-06 小さな開始の印でも、点は重ならず、印そのものを選べる', async ({ page }) => {
  await write(page, 'stateDiagram-v2\n  [*] --> Idle\n  state fork <<fork>>\n  Idle --> fork');
  for (const id of ['root_start', 'fork']) {
    const mark = await node(page, id).boundingBox();
    if (!mark) throw new Error('見えない');
    const dots = await Promise.all(
      SIDES.map((side) =>
        node(page, id).locator(`.react-flow__handle-${side}.source`).boundingBox(),
      ),
    );
    const all = [mark, ...dots.map((d) => d ?? mark)];
    for (const [i, a] of all.entries()) {
      for (const b of all.slice(i + 1)) {
        const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
        const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
        expect(Math.min(overlapX, overlapY)).toBeLessThan(1);
      }
    }
  }
  await node(page, 'root_start').click();
  await expect(node(page, 'root_start').locator('.shape')).toHaveClass(/selected/);
});
