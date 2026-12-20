import { expect, type Page, test } from '@playwright/test';
import { edges, node, source, write } from './helpers.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const frames = (page: Page) => page.locator('.react-flow__node-frame');
/** 枠の題。押して枠を選ぶ */
const title = (page: Page, id: string) =>
  page.locator('.react-flow__node-caption').and(page.locator(`[data-id$="${id}"]`));

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

// @verifies SPEC-GROUP-001 SPEC-GROUP-002 SPEC-GROUP-003 SPEC-GROUP-004
test('ST-GROUP-01 ノードを囲み、題を変え、中に足し、枠だけを外す', async ({ page }) => {
  const text = 'flowchart TD\n  A --> B\n  B --> C';
  await write(page, text);
  await expect(edges(page)).toHaveCount(2);
  await node(page, 'A').click();
  await node(page, 'B').click({ modifiers: ['Shift'] });
  await button(page, '枠で囲む').click();
  // 囲んだら、そのまま題を書ける
  await page.keyboard.insertText('受付');
  await page.keyboard.press('Enter');
  await expect.poll(() => source(page)).toBe(`${text}\n  subgraph N1[受付]\n    A\n    B\n  end`);
  await expect(frames(page)).toHaveText(['受付']);

  await title(page, 'N1').click();
  // 選んだ枠が前に出て、中のノードを隠さない
  const depthOf = (id: string) =>
    node(page, id).evaluate((e: HTMLElement) => Number(getComputedStyle(e).zIndex));
  expect(await depthOf('N1')).toBeLessThan(await depthOf('A'));
  await button(page, '四角のノードを足す').click();
  await page.keyboard.insertText('確認');
  await page.keyboard.press('Enter');
  await expect.poll(() => source(page)).toContain('    B\n    N2[確認]\n  end');

  await title(page, 'N1').dblclick();
  await page.keyboard.insertText('窓口');
  await page.keyboard.press('Enter');
  await expect(frames(page)).toHaveText(['窓口']);

  await title(page, 'N1').click();
  await button(page, '枠だけ外す').click();
  await expect(frames(page)).toHaveCount(0);
  expect(await source(page)).toBe(`${text}\n  N2[確認]`);
});

// @verifies SPEC-GROUP-001 SPEC-GROUP-002
test('ST-GROUP-02 入れ子の状態の中に、さらに入れ子を作る', async ({ page }) => {
  await write(page, 'stateDiagram-v2\n  [*] --> A\n  A --> B');
  await expect(edges(page)).toHaveCount(2);
  for (const ids of [['A', 'B'], ['B']]) {
    await node(page, ids[0] ?? '').click();
    for (const id of ids.slice(1)) await node(page, id).click({ modifiers: ['Shift'] });
    await button(page, '枠で囲む').click();
    await page.keyboard.press('Enter');
  }
  await expect(frames(page)).toHaveCount(2);
  expect(await source(page)).toBe(
    [
      'stateDiagram-v2',
      '  [*] --> A',
      '  A --> B',
      '  state "新しい枠" as N1 {',
      '    A',
      '    B',
      '    state "新しい枠" as N2 {',
      '      B',
      '    }',
      '  }',
    ].join('\n'),
  );
  // 1 回で元に戻る
  await page.keyboard.press('ControlOrMeta+Z');
  await expect(frames(page)).toHaveCount(1);
});

// @verifies SPEC-GROUP-005
test('ST-GROUP-03 外せない枠は、本文を変えずに理由を出す', async ({ page }) => {
  const text = 'flowchart TD\n  subgraph S[題]\n    A\n  end\n  S --> B';
  await write(page, text);
  await expect(frames(page)).toHaveCount(1);
  await title(page, 'S').click();
  await page.keyboard.press('Delete');
  await expect(page.getByRole('status')).toContainText('先に矢印を消して');
  expect(await source(page)).toBe(text);
});
