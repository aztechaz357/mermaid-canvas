import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { edges, node, sampleGone, settled, source, write } from './helpers.ts';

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
const grip = (page: Page, id: string, side = 'right') =>
  node(page, id).locator(`.react-flow__handle-${side}.source`);
async function drag(page: Page, from: Locator, to: Locator, at?: { x: number; y: number }) {
  // 並び直す前に点に乗せると、押すときには点がそこにない
  await settled(to);
  await from.hover();
  await page.mouse.down();
  const box = await to.boundingBox();
  if (!box) throw new Error('見えない');
  const [x, y] = at ? [at.x, at.y] : [box.width / 2, box.height / 2];
  await page.mouse.move(box.x + x, box.y + y, { steps: 8 });
  await page.mouse.up();
}

for (const side of ['top', 'right', 'bottom', 'left']) {
  // @verifies SPEC-GROUP-006 SPEC-EDIT-025
  test(`ST-GROUP-13 枠の ${side} から引いても、枠をつなげる`, async ({ page }) => {
    await write(page, PAIR);
    await title(page, 'S').click();
    await expect(grip(page, 'S', side)).toHaveCSS('opacity', '1');
    await drag(page, grip(page, 'S', side), title(page, 'T'));
    await expect.poll(() => source(page)).toBe(`${PAIR}\n  S --> T`);
  });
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

const NESTED = [
  'stateDiagram-v2',
  '  state "外" as O {',
  '    state "中" as I {',
  '      A',
  '    }',
  '    B',
  '  }',
  '  N1 : 新しい状態',
  '  N1 --> B : 送る',
  '  note right of N1 : メモ',
].join('\n');
/** つかんで、`to` の左下の、中身のない所まで引く。離さない */
async function lift(page: Page, id: string, to: Locator) {
  await node(page, id).hover();
  await page.mouse.down();
  const box = await to.boundingBox();
  if (!box) throw new Error('見えない');
  await page.mouse.move(box.x + 8, box.y + box.height - 8, { steps: 8 });
}

// @verifies SPEC-GROUP-009
test('ST-GROUP-07 状態を枠の上へ引くと、入る枠が分かり、離すと中に入る', async ({ page }) => {
  await write(page, NESTED);
  await expect(frames(page)).toHaveText(['外', '中']);
  const landing = page.locator('.react-flow__node-frame.landing');
  const before = await node(page, 'N1').boundingBox();
  await lift(page, 'N1', node(page, 'I'));
  // いちばん内側の枠だけを示し、状態は指に付いてくる
  await expect(landing).toHaveCount(1);
  await expect(landing).toHaveAttribute('data-id', 'I');
  await expect(landing).toHaveCSS('outline-style', 'solid');
  expect((await node(page, 'N1').boundingBox())?.x).not.toBe(before?.x);
  expect(await source(page)).toBe(NESTED);
  await page.mouse.up();
  const after = NESTED.replace('  N1 : 新しい状態\n', '').replace(
    '      A\n',
    '      A\n      N1 : 新しい状態\n',
  );
  await expect.poll(() => source(page)).toBe(after);
  await expect(landing).toHaveCount(0);
  await expect(edges(page)).toHaveCount(1);
  await expect(page.locator('.react-flow__node-note')).toHaveText(['メモ']);
  const [inner, moved] = [
    await node(page, 'I').boundingBox(),
    await node(page, 'N1').boundingBox(),
  ];
  if (!inner || !moved) throw new Error('見えない');
  expect(moved.x).toBeGreaterThan(inner.x);
  expect(moved.y + moved.height).toBeLessThan(inner.y + inner.height);

  await page.keyboard.press('ControlOrMeta+Z');
  await expect.poll(() => source(page)).toBe(NESTED);
  await page.keyboard.press('ControlOrMeta+Y');
  await expect.poll(() => source(page)).toBe(after);
});

// @verifies SPEC-GROUP-010
test('ST-GROUP-08 状態を枠の外へ引いて出し、空になった枠へ戻せる', async ({ page }) => {
  const text = 'stateDiagram-v2\n  state S {\n    A : 文\n  }\n  B --> C';
  await write(page, text);
  await sampleGone(page);
  await settled(node(page, 'A'));
  await node(page, 'A').hover();
  await page.mouse.down();
  const box = await node(page, 'B').boundingBox();
  if (!box) throw new Error('見えない');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height + 20, { steps: 8 });
  await page.mouse.up();
  await expect
    .poll(() => source(page))
    .toBe('stateDiagram-v2\n  state S {\n  }\n  A : 文\n  B --> C');
  // 空になっても枠は残り、また入れられる
  await expect(frames(page)).toHaveText(['S']);
  await lift(page, 'A', node(page, 'S'));
  await page.mouse.up();
  await expect.poll(() => source(page)).toBe(text);
});

// @verifies SPEC-GROUP-005 SPEC-GROUP-009
test('ST-GROUP-09 Escape でやめ、同じ枠の中と、移せない枠では、本文を変えない', async ({
  page,
}) => {
  await write(page, NESTED);
  await expect(frames(page)).toHaveCount(2);
  const status = page.getByRole('status');
  const landing = page.locator('.react-flow__node-frame.landing');
  await lift(page, 'N1', node(page, 'I'));
  await expect(landing).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(landing).toHaveCount(0);
  await page.mouse.up();
  await expect(status).toHaveText('');
  expect(await source(page)).toBe(NESTED);

  // やめた後も、また引ける。同じ枠の中では、示さずに理由を出す
  await lift(page, 'B', node(page, 'O'));
  await expect(landing).toHaveCount(0);
  await page.mouse.up();
  await expect(status).toContainText('位置の書き方がない');
  expect(await source(page)).toBe(NESTED);

  const split = 'stateDiagram-v2\n  state S {\n    A\n    --\n    B\n  }\n  C';
  await write(page, split);
  await expect(node(page, 'C')).toBeVisible();
  await lift(page, 'C', node(page, 'S'));
  await page.mouse.up();
  await expect(status).toContainText('-- で区切った枠');
  expect(await source(page)).toBe(split);
});

/** 枠の題をつかんで、`to` の左下まで引く。離さない */
async function liftFrame(page: Page, id: string, to: Locator) {
  await title(page, id).hover();
  await page.mouse.down();
  const box = await to.boundingBox();
  if (!box) throw new Error('見えない');
  await page.mouse.move(box.x + 8, box.y + box.height - 8, { steps: 8 });
}
const TWO_FRAMES = [
  'stateDiagram-v2',
  '  state "先" as T {',
  '    C',
  '  }',
  '  state "動かす" as F {',
  '    state "奥" as G {',
  '      A --> B : 字',
  '    }',
  '  }',
  '  F --> C',
  '  note right of F : メモ',
].join('\n');

// @verifies SPEC-GROUP-011
test('ST-GROUP-10 枠の題を引くと、中身ごと動き、別の枠の中へ入る', async ({ page }) => {
  await write(page, TWO_FRAMES);
  await expect(frames(page)).toHaveText(['先', '動かす', '奥']);
  const landing = page.locator('.react-flow__node-frame.landing');
  const spots = () => Promise.all(['F', 'G', 'A', 'B'].map((id) => node(page, id).boundingBox()));
  const before = await spots();
  await liftFrame(page, 'F', node(page, 'T'));
  await expect(landing).toHaveCount(1);
  await expect(landing).toHaveAttribute('data-id', 'T');
  // 枠、中の枠、中の状態が、同じだけ動く
  const moves = (await spots()).map((now, i) => [
    Math.round((now?.x ?? 0) - (before[i]?.x ?? 0)),
    Math.round((now?.y ?? 0) - (before[i]?.y ?? 0)),
  ]);
  expect(Math.hypot(...(moves[0] ?? []))).toBeGreaterThan(20);
  for (const move of moves) {
    expect(Math.abs((move[0] ?? 0) - (moves[0]?.[0] ?? 0))).toBeLessThanOrEqual(1);
    expect(Math.abs((move[1] ?? 0) - (moves[0]?.[1] ?? 0))).toBeLessThanOrEqual(1);
  }
  expect(await source(page)).toBe(TWO_FRAMES);
  await page.mouse.up();
  const after = [
    'stateDiagram-v2',
    '  state "先" as T {',
    '    C',
    '    state "動かす" as F {',
    '      state "奥" as G {',
    '        A --> B : 字',
    '      }',
    '    }',
    '  }',
    '  F --> C',
    '  note right of F : メモ',
  ].join('\n');
  await expect.poll(() => source(page)).toBe(after);
  await expect(landing).toHaveCount(0);
  await expect(edges(page)).toHaveCount(2);
  await expect(page.locator('.react-flow__node-note')).toHaveText(['メモ']);

  await page.keyboard.press('ControlOrMeta+Z');
  await expect.poll(() => source(page)).toBe(TWO_FRAMES);
  await page.keyboard.press('ControlOrMeta+Y');
  await expect.poll(() => source(page)).toBe(after);
});

// @verifies SPEC-GROUP-011
test('ST-GROUP-11 枠を外へ引いて出し、題の選択と書き換えもこれまでどおりできる', async ({
  page,
}) => {
  await write(page, 'stateDiagram-v2\n  state S {\n    state F {\n      A\n    }\n  }\n  B --> C');
  await expect(frames(page)).toHaveCount(2);
  const box = await node(page, 'B').boundingBox();
  if (!box) throw new Error('見えない');
  await title(page, 'F').hover();
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height + 20, { steps: 8 });
  await page.mouse.up();
  const out = 'stateDiagram-v2\n  state S {\n  }\n  state F {\n    A\n  }\n  B --> C';
  await expect.poll(() => source(page)).toBe(out);

  await title(page, 'F').click();
  await expect(title(page, 'F').locator('.caption')).toHaveClass(/selected/);
  await title(page, 'F').dblclick();
  await page.getByRole('textbox', { name: 'ラベル' }).fill('新しい題');
  await page.keyboard.press('Enter');
  await expect.poll(() => source(page)).toBe(out.replace('state F {', 'state "新しい題" as F {'));
});

// @verifies SPEC-GROUP-005 SPEC-GROUP-011
test('ST-GROUP-12 枠のドラッグを Escape でやめ、移せないときは理由を出す', async ({ page }) => {
  await write(page, TWO_FRAMES);
  await expect(frames(page)).toHaveCount(3);
  const status = page.getByRole('status');
  const landing = page.locator('.react-flow__node-frame.landing');
  await liftFrame(page, 'F', node(page, 'T'));
  await expect(landing).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(landing).toHaveCount(0);
  await page.mouse.up();
  await expect(status).toHaveText('');
  expect(await source(page)).toBe(TWO_FRAMES);

  // 自分の中の枠は、入る先にならない
  await liftFrame(page, 'F', node(page, 'G'));
  await expect(landing).toHaveCount(0);
  await page.mouse.up();
  await expect(status).toContainText('位置の書き方がない');
  expect(await source(page)).toBe(TWO_FRAMES);

  const split = 'stateDiagram-v2\n  state S {\n    A\n    --\n    B\n  }\n  state T {\n    C\n  }';
  await write(page, split);
  await expect(node(page, 'C')).toBeVisible();
  await liftFrame(page, 'S', node(page, 'T'));
  await page.mouse.up();
  await expect(status).toContainText('-- で区切った枠');
  expect(await source(page)).toBe(split);
});
