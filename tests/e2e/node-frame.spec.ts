import { expect, type Locator, type Page, test } from '@playwright/test';
import { editor, node, settled, source, write } from './helpers.ts';

type Spot = { x: number; y: number };

const landing = (page: Page) => page.locator('.react-flow__node-frame.landing');

async function boxOf(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error('見えない');
  return box;
}
async function draw(page: Page, code: string, last: string) {
  await write(page, code);
  await expect(node(page, last)).toBeVisible();
  // 書き換えてから図が並び直すまでの時間より、長く待つ
  await page.waitForTimeout(250);
  await settled(node(page, last));
}
/** 枠の、左下の角の内側 */
async function cornerOf(page: Page, id: string): Promise<Spot> {
  const { x, y, height } = await boxOf(node(page, id));
  return { x: x + 8, y: y + height - 8 };
}
/** ノードの中心をつかんで `to` まで引く。まだ離さない */
async function pull(page: Page, id: string, to: Spot) {
  const { x, y, width, height } = await boxOf(node(page, id));
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move((x + to.x) / 2, (y + to.y) / 2, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
}
/** 位置の数字を除いた本文 */
const code = async (page: Page) => (await source(page)).replace(/\d+, y: \d+/g, '_');

const SOURCE = [
  'flowchart LR',
  '  subgraph S[甲]',
  '    A[付箋] --> B',
  '  end',
  '  %% メモ',
  '  subgraph T[乙]',
  '    C',
  '    subgraph U[丙]',
  '      D',
  '    end',
  '  end',
  '  B --> C',
].join('\n');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  // はじめの見本の図にも A〜D がある。見本にない枠 U を待ち、古い図を押さない
  await draw(page, SOURCE, 'U');
});

// @verifies SPEC-GROUP-012 SPEC-GROUP-013 SPEC-HIST-001
test('ST-NODEFRAME-01 別の枠へ引くと移動先を示し、枠に入れ、1 回で元に戻る', async ({ page }) => {
  const frame = await boxOf(node(page, 'S'));
  await pull(page, 'A', await cornerOf(page, 'T'));
  await expect(landing(page)).toHaveText(['乙']);
  // つかんでいる間、もとの枠は伸びない
  expect(await boxOf(node(page, 'S'))).toEqual(frame);
  expect(await source(page)).toBe(SOURCE);
  await page.mouse.up();
  await expect(landing(page)).toHaveCount(0);
  const moved = SOURCE.replace(
    '    A[付箋] --> B\n  end\n',
    '    B\n  end\n  A[付箋] --> B\n',
  ).replace('      D\n    end\n', '      D\n    end\n    A\n');
  await expect.poll(() => source(page)).toBe(moved);
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+Z');
  await expect.poll(() => source(page)).toBe(SOURCE);
  await page.keyboard.press('ControlOrMeta+Y');
  await expect.poll(() => source(page)).toBe(moved);
});

// @verifies SPEC-GROUP-012
test('ST-NODEFRAME-02 重なった所では内側の枠に入れ、枠の外へも出せる', async ({ page }) => {
  await pull(page, 'A', await cornerOf(page, 'U'));
  await expect(landing(page)).toHaveText(['丙']);
  await page.mouse.up();
  await expect.poll(() => code(page)).toContain('      D\n      A\n    end');

  await draw(page, SOURCE, 'D');
  const t = await boxOf(node(page, 'T'));
  await pull(page, 'D', { x: t.x + t.width / 2, y: t.y + t.height + 60 });
  await expect(landing(page)).toHaveCount(0);
  await page.mouse.up();
  await expect
    .poll(() => code(page))
    .toBe(SOURCE.replace('      D\n', '').replace('    end\n  end\n', '    end\n  end\n  D\n'));
});

// @verifies SPEC-GROUP-012 SPEC-MOVE-001
test('ST-NODEFRAME-03 同じ枠の中で動かすと、これまでどおり位置だけを書く', async ({ page }) => {
  const b = await boxOf(node(page, 'B'));
  await pull(page, 'B', { x: b.x + b.width / 2 + 12, y: b.y + b.height / 2 + 12 });
  await expect(landing(page)).toHaveCount(0);
  await page.mouse.up();
  await expect.poll(() => code(page)).toBe(`${SOURCE}\n  B@{ x: _ }`);
});

// @verifies SPEC-GROUP-012
test('ST-NODEFRAME-04 Escape でやめると、本文も位置も変わらない', async ({ page }) => {
  const before = await boxOf(node(page, 'A'));
  await pull(page, 'A', await cornerOf(page, 'T'));
  await expect(landing(page)).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(landing(page)).toHaveCount(0);
  await page.mouse.up();
  await page.waitForTimeout(200);
  expect(await source(page)).toBe(SOURCE);
  expect(await boxOf(node(page, 'A'))).toEqual(before);
});

// @verifies SPEC-GROUP-013
test('ST-NODEFRAME-05 2 つの枠に書かれたノードは移さず、理由を出す', async ({ page }) => {
  const twice = SOURCE.replace('    C\n', '    C\n    A\n');
  await draw(page, twice, 'D');
  await pull(page, 'A', await cornerOf(page, 'T'));
  await page.mouse.up();
  await expect(page.getByRole('status')).toContainText('「甲」と「乙」の両方の枠に書かれている');
  expect(await source(page)).toBe(twice);
});

// @verifies SPEC-GROUP-012
test('ST-NODEFRAME-06 重なった枠では、今の枠にいる間は移さない', async ({ page }) => {
  // B の位置を決めて、甲を乙に重ねる
  const placed = `${SOURCE}\n  A@{ x: 500, y: 520 }\n  B@{ x: 900, y: 700 }\n  C@{ x: 700, y: 600 }\n  D@{ x: 800, y: 600 }`;
  await draw(page, placed, 'D');
  const a = await boxOf(node(page, 'A'));
  const c = await boxOf(node(page, 'C'));
  await pull(page, 'A', { x: c.x + c.width / 2, y: c.y - 4 });
  await expect(landing(page)).toHaveCount(0);
  await page.mouse.up();
  await expect.poll(() => source(page)).not.toBe(placed);
  expect(await source(page)).toContain('    A[付箋] --> B\n  end');
  expect((await boxOf(node(page, 'A'))).x).not.toBe(a.x);
});

// @verifies SPEC-GROUP-012 SPEC-EXPORT-001
test('ST-NODEFRAME-07 移した後の図が、SVG に出る', async ({ page }) => {
  await pull(page, 'A', await cornerOf(page, 'T'));
  await page.mouse.up();
  await expect.poll(() => source(page)).toContain('    A\n  end');
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'SVG で書き出す' }).click();
  const stream = await (await waiting).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const svg = Buffer.concat(chunks).toString('utf8');
  for (const word of ['甲', '乙', '付箋']) expect(svg).toContain(word);
});

// @verifies SPEC-GROUP-012 SPEC-MOVE-001
test('ST-NODEFRAME-08 位置を決めてあるノードは、離した所に残る', async ({ page }) => {
  await draw(page, `${SOURCE}\n  E[メモ]\n  E@{ x: 520, y: 800 }`, 'E');
  await pull(page, 'E', await cornerOf(page, 'T'));
  await expect(landing(page)).toHaveText(['乙']);
  const held = await boxOf(node(page, 'E'));
  await page.mouse.up();
  await expect
    .poll(() => code(page))
    .toBe(
      `${SOURCE.replace('      D\n    end\n', '      D\n    end\n    E\n')}\n  E[メモ]\n  E@{ x: _ }`,
    );
  await settled(node(page, 'E'));
  const now = await boxOf(node(page, 'E'));
  expect(Math.abs(now.x - held.x) + Math.abs(now.y - held.y)).toBeLessThan(4);
});
