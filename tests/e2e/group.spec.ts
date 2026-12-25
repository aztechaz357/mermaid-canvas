import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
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

const PAIR =
  'flowchart LR\n  subgraph S[受付]\n    A\n  end\n  %% メモ\n  subgraph T[倉庫]\n    B\n  end';
/** 枠の縁の、線を引く点 */
const grip = (page: Page, id: string) => node(page, id).locator('.react-flow__handle.source');
async function drag(page: Page, from: Locator, to: Locator, at?: { x: number; y: number }) {
  await from.hover();
  await page.mouse.down();
  const box = await to.boundingBox();
  if (!box) throw new Error('見えない');
  const [x, y] = at ? [at.x, at.y] : [box.width / 2, box.height / 2];
  await page.mouse.move(box.x + x, box.y + y, { steps: 8 });
  await page.mouse.up();
}

// @verifies SPEC-GROUP-006 SPEC-GROUP-007
test('ST-GROUP-04 枠から枠へ引いてつなぎ、文字を書き、線だけを消して元に戻す', async ({ page }) => {
  await write(page, PAIR);
  await title(page, 'S').click();
  await expect(grip(page, 'S')).toHaveCSS('opacity', '1');
  // 題の上で離しても、枠につながる
  await drag(page, grip(page, 'S'), title(page, 'T'));
  await expect.poll(() => source(page)).toBe(`${PAIR}\n  S --> T`);

  // 線は、枠の縁から縁までになる
  const [s, t] = [await node(page, 'S').boundingBox(), await node(page, 'T').boundingBox()];
  const line = await edges(page).locator('path').first().boundingBox();
  if (!s || !t || !line) throw new Error('見えない');
  expect(Math.abs(line.x - (s.x + s.width))).toBeLessThan(3);
  expect(Math.abs(line.x + line.width - t.x)).toBeLessThan(8);

  await edges(page).locator('path').first().dblclick({ force: true });
  await page.keyboard.insertText('運ぶ');
  await page.keyboard.press('Enter');
  await expect.poll(() => source(page)).toBe(`${PAIR}\n  S -->|運ぶ| T`);
  const waiting = page.waitForEvent('download');
  await button(page, 'SVG で書き出す').click();
  const svg = await readFile(await (await waiting).path(), 'utf8');
  expect(svg).toContain('運ぶ');

  await page.locator('.edge-label').click();
  await page.keyboard.press('Delete');
  await expect.poll(() => source(page)).toBe(PAIR);
  await expect(frames(page)).toHaveCount(2);
  await page.keyboard.press('Control+Z');
  await expect.poll(() => source(page)).toBe(`${PAIR}\n  S -->|運ぶ| T`);
});

// @verifies SPEC-GROUP-006 SPEC-GROUP-008
test('ST-GROUP-05 入れ子の内側と外側を分けてつなぎ、つなげない所では本文を変えない', async ({
  page,
}) => {
  const text =
    'flowchart LR\n  subgraph O[外]\n    subgraph I[中]\n      A\n    end\n    B\n  end\n  C';
  await write(page, text);
  await node(page, 'C').hover();
  const corner = { x: 6, y: 6 };
  await drag(page, grip(page, 'C'), node(page, 'I'), corner);
  await expect.poll(() => source(page)).toBe(`${text}\n  C --> I`);
  await page.keyboard.press('Control+Z');
  await expect.poll(() => source(page)).toBe(text);
  await expect(edges(page)).toHaveCount(0);
  await drag(page, grip(page, 'C'), node(page, 'O'), corner);
  await expect.poll(() => source(page)).toBe(`${text}\n  C --> O`);
  await page.keyboard.press('Control+Z');
  await expect(edges(page)).toHaveCount(0);

  // 中のノードから引いて、同じ枠の空いた所で離しても、何も起きない
  await drag(page, grip(page, 'A'), node(page, 'I'), corner);
  await expect(page.getByRole('status')).toBeEmpty();
  // 枠から、その中のノードへは、理由を出す
  await drag(page, grip(page, 'O'), node(page, 'B'));
  await expect(page.getByRole('status')).toContainText('その中にあるもの');
  expect(await source(page)).toBe(text);
});

// @verifies SPEC-GROUP-006 SPEC-GROUP-008
test('ST-GROUP-06 ID のない枠には ID を足し、同じ ID の枠では理由を出す', async ({ page }) => {
  await write(page, 'flowchart LR\n  subgraph 受付 の 係\n    A\n  end\n  C');
  await drag(page, grip(page, 'subGraph0'), node(page, 'C'));
  await expect
    .poll(() => source(page))
    .toBe('flowchart LR\n  subgraph N1[受付 の 係]\n    A\n  end\n  C\n  N1 --> C');

  const twice = 'flowchart LR\n  subgraph S[甲]\n    A\n  end\n  subgraph S[乙]\n    B\n  end\n  C';
  await write(page, twice);
  await expect(frames(page)).toHaveText(['甲']);
  await drag(page, grip(page, 'S'), node(page, 'C'));
  await expect(page.getByRole('status')).toContainText('2 か所以上');
  expect(await source(page)).toBe(twice);
});
