import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { edges, node, settled, source, write } from './helpers.ts';

const code = `swimlane LR
  subgraph sales[営業]
    A[受注] --> B{在庫?}
  end
  %% 倉庫のメモ
  subgraph store[倉庫]
    C[出荷]
  end
  X[客] --> A
  B -->|あり| C`;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const lane = (page: Page) => page.getByRole('combobox', { name: 'レーン', exact: true });
const caption = (page: Page, id: string) =>
  page.locator(`.react-flow__node[data-id$="${id}"] .caption`);
async function boxOf(page: Page, id: string) {
  const box = await node(page, id).boundingBox();
  if (!box) throw new Error(`${id} が見えない`);
  return box;
}
async function enter(page: Page, value: string) {
  const field = page.getByRole('textbox', { name: 'ラベル', exact: true });
  await field.fill(value);
  await field.press('Enter');
}
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, code);
  await expect(node(page, 'X')).toBeInViewport();
});

// @verifies SPEC-SWIMLANE-001 SPEC-SWIMLANE-002
test('ST-SWIMLANE-01 レーンを書いた順に帯で並べ、向きを変えると縦横が入れ替わる', async ({
  page,
}) => {
  const stacked = async (axis: 'x' | 'y', size: 'width' | 'height') => {
    const [sales, store] = [await boxOf(page, 'sales'), await boxOf(page, 'store')];
    expect(Math.abs(sales[axis] + sales[size] - store[axis])).toBeLessThan(2);
    const c = await boxOf(page, 'C');
    expect(c[axis]).toBeGreaterThan(store[axis]);
    expect(c[axis] + c[size]).toBeLessThan(store[axis] + store[size]);
  };
  await stacked('y', 'height');
  // 左下の拡大のボタンに、題が隠れない
  const buttons = await page.locator('.react-flow__controls').boundingBox();
  const title = await caption(page, 'store').boundingBox();
  expect(title?.x).toBeGreaterThan((buttons?.x ?? 0) + (buttons?.width ?? 0));
  await expect(edges(page)).toHaveCount(3);
  await expect(page.locator('.edge-label')).toHaveText('あり');
  await write(page, code.replace('LR', 'TB'));
  await expect
    .poll(async () => (await boxOf(page, 'store')).x)
    .toBeGreaterThan((await boxOf(page, 'sales')).x + 20);
  await stacked('x', 'width');
  await page.locator('.edge-label').dblclick();
  await enter(page, '在庫あり');
  await expect.poll(() => source(page)).toContain('B -->|在庫あり| C');
});

// @verifies SPEC-SWIMLANE-003 SPEC-SWIMLANE-004
test('ST-SWIMLANE-02 レーンを足して名前を付け、中にノードを足し、並べ替えて元に戻す', async ({
  page,
}) => {
  await button(page, '+ レーン').click();
  await enter(page, '経理');
  await expect.poll(() => source(page)).toBe(`${code}\n  subgraph N1[経理]\n  end`);
  await button(page, '四角のノードを足す').click();
  await enter(page, '請求');
  await expect.poll(() => source(page)).toContain('  subgraph N1[経理]\n    N2[請求]\n  end');
  await caption(page, 'store').click();
  await expect(button(page, 'レーンを後ろへ')).toBeEnabled();
  await button(page, 'レーンを前へ').click();
  await expect
    .poll(() => source(page))
    .toContain(
      '  subgraph store[倉庫]\n    C[出荷]\n  end\n  %% 倉庫のメモ\n  subgraph sales[営業]',
    );
  await expect(button(page, 'レーンを前へ')).toBeDisabled();
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toContain('%% 倉庫のメモ\n  subgraph store[倉庫]');
  await page.keyboard.press('ControlOrMeta+y');
  await expect.poll(() => source(page)).toContain('%% 倉庫のメモ\n  subgraph sales[営業]');
});

// @verifies SPEC-SWIMLANE-005
test('ST-SWIMLANE-03 選択欄とドラッグで、ノードを別のレーンへ移す', async ({ page }) => {
  await node(page, 'C').click();
  await expect(lane(page)).toHaveValue('store');
  await lane(page).selectOption({ label: '営業' });
  await expect.poll(() => source(page)).toContain('B{在庫?}\n    C[出荷]\n  end');
  await expect(lane(page)).toHaveValue('sales');
  // 空になったレーンへ、線の文に書かれたノードを引いて入れる
  const from = await boxOf(page, 'A');
  const to = await boxOf(page, 'store');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect.poll(() => source(page)).toContain('  subgraph store[倉庫]\n    A\n  end');
  const after = await source(page);
  expect(after).toContain('  end\n  A[受注] --> B{在庫?}\n');
  expect(after).toContain('    B\n');
  await expect(edges(page)).toHaveCount(3);
  // 同じレーンの中では動かせない
  const own = await boxOf(page, 'A');
  await page.mouse.move(own.x + own.width / 2, own.y + own.height / 2);
  await page.mouse.down();
  await page.mouse.move(own.x + own.width / 2 + 30, own.y + own.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByText('スイムレーン図の位置は自動で決まります')).toBeVisible();
  expect(await source(page)).toBe(after);
});

// @verifies SPEC-SWIMLANE-003 SPEC-SWIMLANE-006
test('ST-SWIMLANE-04 2 つのレーンに書いたノードを知らせ、レーンを外しても中身を残す', async ({
  page,
}) => {
  await write(page, code.replace('    C[出荷]', '    C[出荷]\n    A'));
  await expect(page.getByText('「受注」は 2 つ以上のレーンに書かれているので')).toBeVisible();
  await caption(page, 'sales').click();
  await button(page, 'レーンを後ろへ').click();
  await expect(page.getByText('「受注」は両方のレーンに書かれているので')).toBeVisible();
  await write(page, code);
  await caption(page, 'store').click();
  await page.keyboard.press('Delete');
  await expect
    .poll(() => source(page))
    .toBe(code.replace('  subgraph store[倉庫]\n    C[出荷]\n  end', '  C[出荷]'));
  await expect(node(page, 'C')).toBeVisible();
});

// @verifies SPEC-SWIMLANE-008
test('ST-SWIMLANE-05 SVG と PNG に書き出し、Mermaid で確認する', async ({ page }) => {
  for (const format of ['SVG', 'PNG']) {
    const download = page.waitForEvent('download');
    await button(page, `${format} で書き出す`).click();
    const file = await readFile(await (await download).path());
    if (format === 'SVG') {
      for (const part of ['営業', '倉庫', '受注', 'あり', 'rotate(-90'])
        expect(file.toString()).toContain(part);
    } else expect(file.subarray(1, 4).toString()).toBe('PNG');
  }
  await button(page, 'Mermaid で確認').click();
  await expect(page.getByRole('dialog').locator('img')).toBeVisible();
});

// @verifies SPEC-SWIMLANE-004
test('ST-SWIMLANE-06 レーンの中の枠にあるノードも、入っているレーンが選択欄に出る', async ({
  page,
}) => {
  await write(
    page,
    'swimlane-beta\n  subgraph L1[受付]\n    subgraph S[中]\n      A\n    end\n  end\n  subgraph L2[倉庫]\n    B\n  end\n  A --> B',
  );
  // 前の図にも A がある。前の図にしかない X が消えるまで待つ
  await expect(node(page, 'X')).toHaveCount(0);
  await settled(node(page, 'A'));
  await node(page, 'A').click();
  await expect(
    page.getByRole('combobox', { name: 'レーン', exact: true }).locator('option:checked'),
  ).toHaveText('受付');
});
