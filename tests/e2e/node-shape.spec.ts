import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { edges, node, source, write } from './helpers.ts';

const code = `flowchart LR
  A[甲] --> B["在庫 (東)<br>あり?"] --> C[丙]
  %% 残すコメント
  C --> B
  style B fill:#ff9`;
const shape = (page: Page) => page.getByRole('combobox', { name: '形', exact: true });
/** 矢じりと隙間のために、線は輪郭のこれだけ手前で止まる */
const HEAD = 13;
/** B に入る 2 本の線の先が、B を囲む四角の左右の辺から、画面でどれだけ離れているか */
const gaps = (page: Page) =>
  page.evaluate(() => {
    const box = document.querySelector('.react-flow__node[data-id="B"]')?.getBoundingClientRect();
    const endOf = (id: string) => {
      const path = document.querySelector<SVGPathElement>(
        `.react-flow__edge[data-id="${id}"] .react-flow__edge-path`,
      );
      const matrix = path?.getScreenCTM();
      return path && matrix
        ? path.getPointAtLength(path.getTotalLength()).matrixTransform(matrix).x
        : Number.NaN;
    };
    if (!box) return [];
    return [Math.round(box.left - endOf('e:A>B')), Math.round(endOf('e:C>B') - box.right)];
  });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

// @verifies SPEC-EDIT-020 SPEC-EDIT-021
test('ST-SHAPE-01 選んだノードの形を続けて変え、矢印をつなぎ直し、元に戻してやり直す', async ({
  page,
}) => {
  await write(page, code);
  await expect(node(page, 'C')).toHaveText('丙');
  await expect(shape(page)).toHaveCount(0);
  await node(page, 'B').click();
  await expect(shape(page)).toHaveValue('rectangle');
  const written = '["在庫 (東)<br>あり?"]';
  const codes = [code];
  for (const [name, value, open, close] of [
    ['ひし形', 'diamond', '{', '}'],
    ['丸', 'circle', '((', '))'],
    ['円柱', 'cylinder', '[(', ')]'],
    ['角丸', 'rounded', '(', ')'],
  ] as const) {
    await shape(page).selectOption({ label: name });
    const next = code.replace(written, open + written.slice(1, -1) + close);
    codes.push(next);
    await expect.poll(() => source(page)).toBe(next);
    // 選んだままなので、続けて変えられる
    await expect(shape(page)).toHaveValue(value);
    await expect(node(page, 'B')).toContainText('あり?');
    await expect(edges(page)).toHaveCount(3);
    // ひし形では、中央から外れた線が、囲む四角より内側の斜めの辺まで届く
    await expect
      .poll(() => gaps(page))
      .toEqual([HEAD, value === 'diamond' ? HEAD - 8 : expect.any(Number)]);
  }
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(codes[3]);
  await page.keyboard.press('ControlOrMeta+y');
  await expect.poll(() => source(page)).toBe(codes[4]);
});

/** ひし形に変える前と後の、書き出したファイル */
async function saveBoth(page: Page, kind: 'SVG' | 'PNG'): Promise<[Buffer, Buffer]> {
  const save = async () => {
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: `${kind} で書き出す`, exact: true }).click();
    return readFile(await (await download).path());
  };
  await write(page, 'flowchart LR\n  A[甲] --> B[乙]');
  await expect(node(page, 'B')).toHaveText('乙');
  const before = await save();
  await node(page, 'B').click();
  await shape(page).selectOption({ label: 'ひし形' });
  await expect(shape(page)).toHaveValue('diamond');
  return [before, await save()];
}

// @verifies SPEC-EDIT-020
test('ST-SHAPE-02 変えた形が、SVG に出る', async ({ page }) => {
  const [before, after] = await saveBoth(page, 'SVG');
  const rects = (file: Buffer) => file.toString().match(/<rect /g)?.length ?? 0;
  expect(rects(after)).toBe(rects(before) - 1);
  expect(after.toString()).toContain('乙');
});

// @verifies SPEC-EDIT-020
test('ST-SHAPE-04 変えた形が、PNG に出る', async ({ page }) => {
  const [before, after] = await saveBoth(page, 'PNG');
  // 幅と高さは、PNG の先頭の決まった所にある。ひし形のほうが高い
  expect(after.readUInt32BE(20)).toBeGreaterThan(before.readUInt32BE(20));
});

// @verifies SPEC-EDIT-020 SPEC-EDIT-021
test('ST-SHAPE-03 図から選べない形は名前を出し、断るときは本文を変えない', async ({ page }) => {
  const other = 'flowchart LR\n  A([甲]) --> B@{ shape: doc, label: "乙" }';
  await write(page, other);
  await expect(node(page, 'B')).toBeVisible();
  await node(page, 'B').click();
  await expect(shape(page).locator('option:checked')).toHaveText('ほかの形');
  await shape(page).selectOption({ label: '丸' });
  await expect(page.getByText('形やラベルを @{ } で書いたノードの形は')).toBeVisible();
  expect(await source(page)).toBe(other);
  await node(page, 'A').click();
  await shape(page).selectOption({ label: '丸' });
  await expect.poll(() => source(page)).toBe(other.replace('A([甲])', 'A((甲))'));
  // 2 つ選ぶと、欄は出ない
  await node(page, 'B').click({ modifiers: ['Control'] });
  await expect(shape(page)).toHaveCount(0);
});
