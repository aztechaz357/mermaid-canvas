import { expect, type Page, test } from '@playwright/test';
import { edges, node, source, write } from './helpers.ts';

async function centers(page: Page, ...ids: string[]) {
  return Promise.all(
    ids.map(async (id) => {
      const box = await node(page, id).boundingBox();
      if (!box) throw new Error(`${id} が見えない`);
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    }),
  );
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

// @verifies SPEC-VIEW-001
test('ST-VIEW-01 最初の例が図になっている', async ({ page }) => {
  await expect(page.locator('.react-flow__node').first()).toBeVisible();
  await expect(edges(page).first()).toBeAttached();
});

// @verifies SPEC-VIEW-004
test('ST-VIEW-02 本文を変えると、図が変わる', async ({ page }) => {
  await write(page, 'flowchart TD\n  X[新しい] -->|はい| Y{判断}\n');
  await expect(page.locator('.react-flow__node')).toHaveCount(2);
  await expect(node(page, 'X')).toHaveText('新しい');
  await expect(node(page, 'Y')).toHaveText('判断');
  await expect(edges(page)).toHaveCount(1);
  await expect(edges(page)).toContainText('はい');
});

// @verifies SPEC-VIEW-006
test('ST-VIEW-03 TD は縦、LR は横に並ぶ', async ({ page }) => {
  await write(page, 'flowchart TD\n  X --> Y\n');
  await expect(node(page, 'Y')).toBeVisible();
  const [tx, ty] = await centers(page, 'X', 'Y');
  expect(Math.abs((tx?.x ?? 0) - (ty?.x ?? 0))).toBeLessThan(2);
  expect(ty?.y).toBeGreaterThan((tx?.y ?? 0) + 10);

  await write(page, 'flowchart LR\n  X --> Y\n');
  await expect
    .poll(async () => {
      const [a, b] = await centers(page, 'X', 'Y');
      return a && b ? b.x > a.x + 10 && Math.abs(a.y - b.y) < 2 : false;
    })
    .toBe(true);
});

// @verifies SPEC-VIEW-011 SPEC-VIEW-012
test('ST-VIEW-04 誤りがある間は図が薄く残り、波線が出て、直すと戻る', async ({ page }) => {
  await write(page, 'flowchart TD\n  X[残る] --> Y\n');
  await expect(node(page, 'X')).toHaveText('残る');
  const diagram = page.getByRole('region', { name: '図' });

  await write(page, 'flowchart TD\n  X[閉じ忘れ --> Y\n');
  await expect(diagram).toHaveAttribute('data-stale', 'true');
  await expect(node(page, 'X')).toHaveText('残る');
  await expect(page.locator('.cm-lintRange-error')).toBeVisible();
  await expect(page.getByRole('status')).toContainText('2 行目');

  await write(page, 'flowchart TD\n  X[直した] --> Y\n');
  await expect(diagram).toHaveAttribute('data-stale', 'false');
  await expect(node(page, 'X')).toHaveText('直した');
  await expect(page.locator('.cm-lintRange-error')).toHaveCount(0);
});

// @verifies SPEC-VIEW-013
test('ST-VIEW-05 まだ正確に出せない要素を知らせる', async ({ page }) => {
  await write(page, 'flowchart TD\n  X --> Y\n  Y -.-> Z\n');
  await expect(page.getByRole('status')).toContainText('点線で出ます');
});

// @verifies SPEC-VIEW-016 SPEC-VIEW-017 SPEC-EDIT-001
test('ST-FRAME-01 枠が中身を囲み、中身を動かすと付いてきて、枠の矢印も直せる', async ({ page }) => {
  await write(
    page,
    'flowchart TD\n  subgraph S [まとまり]\n    X --> Y\n  end\n  S -->|次| Z\n  A --> Z\n',
  );
  const frame = page.locator('.react-flow__node-frame[data-id="S"]');
  await expect(frame).toHaveText('まとまり');
  await expect(edges(page)).toHaveCount(3);
  await expect(page.getByRole('status')).toBeEmpty();
  const boxes = () =>
    Promise.all([frame, node(page, 'X'), node(page, 'Y')].map((l) => l.boundingBox()));
  const expectInside = async () => {
    const [f, ...inside] = await boxes();
    for (const b of inside) {
      if (!f || !b) throw new Error('見えない');
      expect(b.x).toBeGreaterThan(f.x);
      expect(b.y).toBeGreaterThan(f.y);
      expect(b.x + b.width).toBeLessThan(f.x + f.width);
      expect(b.y + b.height).toBeLessThan(f.y + f.height);
    }
  };
  await expectInside();
  const [before] = await boxes();
  await node(page, 'Y').hover({ position: { x: 8, y: 12 } });
  const y = await node(page, 'Y').boundingBox();
  if (!y) throw new Error('見えない');
  await page.mouse.down();
  await page.mouse.move(y.x - 60, y.y + 50, { steps: 6 });
  await page.mouse.up();
  await expectInside();
  expect((await boxes())[0]?.width).toBeGreaterThan(before?.width ?? 0);

  await page.locator('.edge-label').dblclick();
  await page.keyboard.insertText('後');
  await page.keyboard.press('Enter');
  expect(await source(page)).toContain('S -->|後| Z');
});

// @verifies SPEC-VIEW-009
test('ST-VIEW-06 図を変えても、全体が見える位置に収まる', async ({ page }) => {
  const chain = Array.from({ length: 15 }, (_, i) => `  N${i} --> N${i + 1}`).join('\n');
  await write(page, `flowchart TD\n${chain}\n`);
  await expect(node(page, 'N15')).toBeInViewport({ ratio: 0.99 });
  await expect(node(page, 'N0')).toBeInViewport({ ratio: 0.99 });
});

// @verifies SPEC-VIEW-014
test('ST-VIEW-07 画面の警告や例外が出ない', async ({ page }) => {
  const messages: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') messages.push(m.text());
  });
  page.on('pageerror', (e) => messages.push(e.message));
  await page.reload();
  await write(page, 'flowchart TD\n  X --> X\n  X --> Y\n  X --> Y\n');
  await expect(edges(page)).toHaveCount(3);
  expect(messages).toEqual([]);
});

// @verifies SPEC-VIEW-005
test('ST-VIEW-08 日本語入力の変換中は図を変えず、確定すると変える', async ({ page }) => {
  await write(page, 'flowchart TD\n  X --> Y\n  Z');
  await expect(node(page, 'Z')).toBeVisible();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'かんじ', selectionStart: 3, selectionEnd: 3 });
  await expect(page.getByRole('textbox')).toContainText('Zかんじ');
  // 更新を待つ時間（150 ms）より長く待っても、変わらないことを確かめる
  await page.waitForTimeout(500);
  await expect(node(page, 'Z')).toBeVisible();

  await cdp.send('Input.insertText', { text: '漢字' });
  await expect(node(page, 'Z漢字')).toBeVisible();
  await expect(node(page, 'Z')).toHaveCount(0);
});

for (const colorScheme of ['light', 'dark'] as const) {
  // @verifies SPEC-VIEW-010
  test(`ST-VIEW-09 OS の配色が ${colorScheme} でも、図の背景は白い`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.reload();
    await expect(node(page, 'A')).toBeVisible();
    // 透けている要素を飛ばし、図の後ろに実際に見えている色を調べる
    const background = await page.locator('.react-flow').evaluate((start) => {
      for (let e: Element | null = start; e; e = e.parentElement) {
        const color = getComputedStyle(e).backgroundColor;
        if (color !== 'rgba(0, 0, 0, 0)') return color;
      }
      return null;
    });
    expect(background).toBe('rgb(255, 255, 255)');
  });
}

// @verifies SPEC-VIEW-015
test('ST-VIEW-10 DFD の丸と円柱を、文字がはみ出さない大きさで描く', async ({ page }) => {
  await page.goto('/');
  await write(
    page,
    'flowchart LR\n  C[顧客] -->|注文| P((注文を<br/>受け付ける))\n  P -->|注文データ| D[(注文台帳の長い名前)]',
  );
  await expect(node(page, 'D')).toBeVisible();
  for (const id of ['P', 'D']) {
    const outer = await node(page, id).boundingBox();
    const text = await node(page, id).locator('span').boundingBox();
    if (!outer || !text) throw new Error('見えない');
    const [w, h] = [text.width / outer.width, text.height / outer.height];
    // 丸では、文字の四隅が縁の内側に入る
    if (id === 'P') expect(Math.hypot(w, h)).toBeLessThan(1);
    else expect(Math.max(w, h)).toBeLessThan(0.9);
  }
  const circle = await node(page, 'P').boundingBox();
  expect(circle?.width).toBeCloseTo(circle?.height ?? 0, 0);
  // 道具の並びが図に重ならない
  const bar = await page.locator('.toolbar').first().boundingBox();
  for (const id of ['C', 'P', 'D']) {
    expect((await node(page, id).boundingBox())?.y).toBeGreaterThan(
      (bar?.y ?? 0) + (bar?.height ?? 0),
    );
  }
});
