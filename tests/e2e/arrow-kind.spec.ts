import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { edges, node, source, write } from './helpers.ts';

const code = `flowchart LR
  A[甲] -->|一| B[乙] -->|二| C[丙]
  %% 残すコメント
  A -->|三| B
  linkStyle 1 stroke:red`;
const kind = (page: Page) => page.getByRole('combobox', { name: '線の種類', exact: true });
const label = (page: Page, text: string) => page.locator('.edge-label', { hasText: text });
/** 図での線の見た目。太さは、選んでいないときのもの */
const looks = (page: Page) =>
  page.locator('.react-flow__edge-path').evaluateAll((paths) =>
    paths.map((p) => {
      const { strokeWidth, strokeDasharray } = getComputedStyle(p);
      return [strokeWidth, strokeDasharray !== 'none', p.hasAttribute('marker-end')].join(' ');
    }),
  );

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

// @verifies SPEC-EDIT-017
test('ST-ARROW-01 実線・点線・太線・矢印なしを、図と画像で描き分ける', async ({ page }) => {
  await write(
    page,
    'flowchart LR\n  A --> B\n  A -.-> C\n  A ==> D\n  A --- E\n  A -.- F\n  A === G',
  );
  await expect(edges(page)).toHaveCount(6);
  await page.mouse.move(0, 0);
  expect(await looks(page)).toEqual([
    '2px false true',
    '2px true true',
    '4px false true',
    '2px false false',
    '2px true false',
    '4px false false',
  ]);
  await expect(page.getByRole('status')).not.toContainText('点線で出ます');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'SVG で書き出す', exact: true }).click();
  const svg = (await readFile(await (await download).path())).toString();
  const lines = svg.match(/<path [^>]*fill="none"[^>]*>/g) ?? [];
  expect(lines.map((l) => /stroke-width="4"/.test(l))).toEqual([
    false,
    false,
    true,
    false,
    false,
    true,
  ]);
  expect(lines.map((l) => /marker-end/.test(l))).toEqual([true, true, true, false, false, false]);
});

// @verifies SPEC-EDIT-018 SPEC-EDIT-019
test('ST-ARROW-02 選んだ 1 本の種類だけを変え、続けて変えて、元に戻してやり直す', async ({
  page,
}) => {
  await write(page, code);
  await expect(node(page, 'C')).toHaveText('丙');
  await expect(kind(page)).toHaveCount(0);
  await label(page, '二').click();
  await expect(kind(page)).toHaveValue('arrow');
  await kind(page).selectOption({ label: '点線の矢印' });
  await expect.poll(() => source(page)).toBe(code.replace('-->|二|', '-.->|二|'));
  // 選んだままなので、続けて変えられる
  await expect(kind(page)).toHaveValue('dotted');
  await kind(page).selectOption({ label: '矢印なし' });
  const second = code.replace('-->|二|', '---|二|');
  await expect.poll(() => source(page)).toBe(second);
  await label(page, '三').click();
  await kind(page).selectOption({ label: '太線の矢印' });
  const third = second.replace('-->|三|', '==>|三|');
  await expect.poll(() => source(page)).toBe(third);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(second);
  await page.keyboard.press('ControlOrMeta+y');
  await expect.poll(() => source(page)).toBe(third);
});

// @verifies SPEC-EDIT-018 SPEC-EDIT-019
test('ST-ARROW-03 図から選べない種類は名前を出し、断るときは本文を変えない', async ({ page }) => {
  await write(page, 'flowchart LR\n  A x--x|両端| B\n  C e1@-->|組| D & E');
  await expect(node(page, 'E')).toBeVisible();
  await label(page, '組').first().click();
  await kind(page).selectOption({ label: '太線の矢印' });
  await expect(page.getByText('ID の付いた矢印を & でまとめて書いている')).toBeVisible();
  await expect(kind(page)).toHaveValue('arrow');
  await label(page, '両端').click();
  await expect(kind(page).locator('option:checked')).toHaveText('ほかの線');
  await kind(page).selectOption({ label: '実線の矢印' });
  await expect.poll(() => source(page)).toBe('flowchart LR\n  A -->|両端| B\n  C e1@-->|組| D & E');
});
