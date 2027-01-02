import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { edges, editor, node, source, write } from './helpers.ts';

const SOURCE = `mindmap
    root((中心))
        A[四角]
            B
        C`;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function centerOf(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error('見えない');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
/** 枝をつかんで、ほかの枝の上で離す */
async function dropOn(page: Page, from: Locator, to: Locator) {
  const [a, b] = [await centerOf(from), await centerOf(to)];
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 10 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, SOURCE);
  await expect(edges(page)).toHaveCount(3);
  await expect(node(page, 'n:C')).toBeInViewport({ ratio: 0.99 });
});

// @verifies SPEC-MIND-001 SPEC-MIND-007
test('ST-MIND-01 根を真ん中に置き、枝を左右に広げ、形を出す', async ({ page }) => {
  const root = await centerOf(node(page, 'n:root'));
  const a = await centerOf(node(page, 'n:A'));
  const c = await centerOf(node(page, 'n:C'));
  // 本物と同じく、はじめの枝は右、残りは左
  expect(a.x).toBeGreaterThan(root.x);
  expect(c.x).toBeLessThan(root.x);
  expect((await centerOf(node(page, 'n:B'))).x).toBeGreaterThan(a.x);
  await expect(node(page, 'n:root').locator('.shape')).toHaveClass(/shape-circle/);
  await expect(node(page, 'n:A').locator('.shape')).toHaveClass(/shape-rectangle/);
  // 線に矢印の先は付けない
  await expect(edges(page).locator('[marker-end]')).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('');

  await write(page, `${SOURCE}\n            ::icon(fa fa-book)`);
  await expect(page.getByRole('status')).toContainText('アイコン');
});

// @verifies SPEC-MIND-002 SPEC-MIND-006
test('ST-MIND-02 選んだ枝の下と、となりに枝を足す。字下げの幅はそろえる', async ({ page }) => {
  await node(page, 'n:A').click();
  await button(page, '+ 子').click();
  await page.keyboard.insertText('子');
  await page.keyboard.press('Enter');
  await expect(node(page, 'n:子')).toHaveText('子');
  expect(await source(page)).toBe(
    `${SOURCE.replace('            B', '            B\n            子')}`,
  );

  await node(page, 'n:C').click();
  await button(page, '+ となり').click();
  await page.keyboard.insertText('隣');
  await page.keyboard.press('Enter');
  await expect(node(page, 'n:隣')).toHaveText('隣');
  expect(await source(page)).toMatch(/ {8}C\n {8}隣$/);
});

// @verifies SPEC-MIND-002 SPEC-MIND-013
test('ST-MIND-21 同じ名前の枝が下にあっても、足した枝を編集し、選択と開閉は元の枝に残る', async ({
  page,
}) => {
  const code = 'mindmap\n  Root\n    B\n      D\n    新しい枝\n      x\n    C';
  await write(page, code);
  await expect(edges(page)).toHaveCount(5);
  await fold(page, 'n:新しい枝').click();
  await expect(node(page, 'n:x')).toHaveCount(0);
  await node(page, 'n:D').click();
  await button(page, '+ となり').click();
  await expect(page.getByRole('textbox', { name: 'ラベル' })).toBeFocused();
  // 下にある枝は、ID が変わっても閉じたまま
  await expect(fold(page, 'n:新しい枝@2')).toHaveAttribute('data-mark', '+1');
  await page.keyboard.insertText('足した');
  await page.keyboard.press('Enter');
  await expect.poll(() => source(page)).toBe(code.replace('      D\n', '      D\n      足した\n'));
  await expect(node(page, 'n:足した').locator('.shape')).toHaveClass(/selected/);
  await expect(node(page, 'n:新しい枝').locator('.shape')).not.toHaveClass(/selected/);
  await expect(fold(page, 'n:新しい枝')).toHaveAttribute('data-mark', '+1');
});

// @verifies SPEC-MIND-002
test('ST-MIND-03 見出しだけの本文に、根を足せる', async ({ page }) => {
  await write(page, 'mindmap');
  await button(page, '+ 根').click();
  await page.keyboard.insertText('はじめ');
  await page.keyboard.press('Enter');
  await expect(node(page, 'n:はじめ')).toHaveText('はじめ');
  // 根のとなりは足せない
  await node(page, 'n:はじめ').click();
  await expect(button(page, '+ となり')).toHaveCount(0);
  await expect(button(page, '+ 子')).toBeVisible();
});

// @verifies SPEC-MIND-003
test('ST-MIND-04 枝をダブルクリックして、文字を変える', async ({ page }) => {
  await node(page, 'n:A').dblclick();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('新しい 名前');
  await page.keyboard.press('Enter');
  await expect(node(page, 'n:A')).toHaveText('新しい 名前');
  expect(await source(page)).toContain('        A["新しい 名前"]\n');
});

// @verifies SPEC-MIND-004
test('ST-MIND-05 枝をほかの枝の上で離すと、下の枝ごとその下へ移る', async ({ page }) => {
  await dropOn(page, node(page, 'n:A'), node(page, 'n:C'));
  await expect
    .poll(() => source(page))
    .toBe('mindmap\n    root((中心))\n        C\n            A[四角]\n                B');
  // 何もない所で離すと、理由が出て、元に戻る
  await dropOn(page, node(page, 'n:B'), page.locator('.react-flow__pane'));
  await expect(page.getByRole('status')).toContainText('ほかの枝の上で離す');
});

// @verifies SPEC-MIND-005
test('ST-MIND-06 枝を消すと下の枝も消え、根は消せない', async ({ page }) => {
  await node(page, 'n:A').click();
  await page.keyboard.press('Delete');
  await expect(node(page, 'n:B')).toHaveCount(0);
  expect(await source(page)).toBe('mindmap\n    root((中心))\n        C');

  await node(page, 'n:root').click();
  await page.keyboard.press('Delete');
  await expect(page.getByRole('status')).not.toHaveText('');
  await expect(node(page, 'n:root')).toBeVisible();
});

// @verifies SPEC-MIND-008
test('ST-MIND-07 SVG に書き出し、本物の Mermaid でも描ける', async ({ page }) => {
  const downloading = page.waitForEvent('download');
  await button(page, 'SVG で書き出す').click();
  const svg = await readFile(await (await downloading).path(), 'utf8');
  for (const part of ['中心', '四角', '>B<', '>C<']) expect(svg).toContain(part);

  await button(page, 'Mermaid で確認').click();
  await expect(page.getByRole('dialog').getByRole('img')).toBeVisible();
});

/** 枝の縁の点をつかむ。離すのは呼び出し側 */
async function grab(page: Page, id: string) {
  await node(page, id).hover();
  const at = await centerOf(node(page, id).locator('.react-flow__handle-bottom.source'));
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  return at;
}
/** 離すと枝が生えることを示す箱 */
const sprout = (page: Page) => page.locator('.sprout');

// @verifies SPEC-MIND-009 SPEC-MIND-006
test('ST-MIND-08 枝から引いて何もない所で離すと、子が最後に足され、すぐ名前を付けられる', async ({
  page,
}) => {
  // 右の枝、左の枝、根のどれからも引ける
  const lines = SOURCE.split('\n');
  for (const [id, name, row, indent] of [
    ['n:A', '右', 4, 12],
    ['n:C', '左', 6, 12],
    ['n:root', '根の子', 7, 8],
  ] as const) {
    const at = await grab(page, id);
    await page.mouse.move(at.x + 30, at.y + 90, { steps: 5 });
    await expect(sprout(page)).toHaveText('+ 子');
    await page.mouse.up();
    await expect(sprout(page)).toHaveCount(0);
    await expect(page.getByRole('textbox', { name: 'ラベル' })).toBeFocused();
    await page.keyboard.insertText(name);
    await page.keyboard.press('Enter');
    await expect(node(page, `n:${name}`)).toHaveText(name);
    lines.splice(row, 0, ' '.repeat(indent) + name);
    expect(await source(page)).toBe(lines.join('\n'));
  }
  // 名前と枝で 1 回ずつ、元に戻る
  await page.keyboard.press('ControlOrMeta+z');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(node(page, 'n:根の子')).toHaveCount(0);
  expect(await source(page)).toBe(lines.toSpliced(7, 1).join('\n'));
});

// @verifies SPEC-MIND-004 SPEC-MIND-010
test('ST-MIND-09 枝の上では足さずに移し、足すときと見分けられる', async ({ page }) => {
  const at = await grab(page, 'n:C');
  await page.mouse.move(at.x + 30, at.y + 90, { steps: 5 });
  await expect(sprout(page)).toBeVisible();
  const to = await centerOf(node(page, 'n:A'));
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await expect(sprout(page)).toHaveCount(0);
  await expect(node(page, 'n:A').locator('.receiving')).toHaveCSS('outline-style', 'solid');
  await page.mouse.up();
  await expect
    .poll(() => source(page))
    .toBe('mindmap\n    root((中心))\n        C\n            A[四角]\n                B');
  await expect(page.getByRole('textbox', { name: 'ラベル' })).toHaveCount(0);
});

// @verifies SPEC-MIND-010
test('ST-MIND-10 Escape・わずかな動き・もとの枝・ボタンの上では、何も足さず何も移さない', async ({
  page,
}) => {
  const release = async (x: number, y: number) => {
    await page.mouse.move(x, y, { steps: 5 });
    await expect(sprout(page)).toHaveCount(0);
    await page.mouse.up();
  };
  const at = await grab(page, 'n:C');
  await release(at.x, at.y + 12);
  await grab(page, 'n:C');
  const own = await centerOf(node(page, 'n:C'));
  await release(own.x, own.y);
  await grab(page, 'n:C');
  const exporting = await centerOf(button(page, 'SVG で書き出す'));
  await release(exporting.x, exporting.y);

  // Escape の後は、動かし続けて枝の上で離しても、移さない
  const to = await centerOf(node(page, 'n:A'));
  for (const [x, y] of [
    [at.x + 30, at.y + 90],
    [to.x, to.y],
  ] as const) {
    await grab(page, 'n:C');
    await page.mouse.move(x, y, { steps: 5 });
    await expect(page.locator('.react-flow__connectionline')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.react-flow__connectionline')).toHaveCount(0);
    await release(x + 3, y);
  }
  await page.waitForTimeout(300);
  expect(await source(page)).toBe(SOURCE);
  await expect(page.getByRole('textbox', { name: 'ラベル' })).toHaveCount(0);

  // やめた後も、次は足せる
  await grab(page, 'n:C');
  await page.mouse.move(at.x + 30, at.y + 90, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByRole('textbox', { name: 'ラベル' })).toBeFocused();

  // ほかの図種では、何もない所で離しても、何も起きない
  await write(page, 'flowchart LR\n  P --> Q');
  await expect(node(page, 'Q')).toBeVisible();
  const p = await grab(page, 'P');
  await release(p.x + 20, p.y + 120);
  expect(await source(page)).toBe('flowchart LR\n  P --> Q');
});

const SWAPPING =
  'mindmap\n  Root\n    A\n      c[丙]\n        B\n          x\n        y\n      %% メモ\n      C';
const SWAPPED = SWAPPING.replace('c[丙]', '?').replace('B', 'c[丙]').replace('?', 'B');
/** c と、その子の B を入れ替える */
async function swap(page: Page) {
  await write(page, SWAPPING);
  await expect(node(page, 'n:y')).toBeInViewport({ ratio: 0.99 });
  await node(page, 'n:c').click();
  await expect(button(page, '入れ替える')).toHaveCount(0);
  await node(page, 'n:B').click({ modifiers: ['Shift'] });
  await button(page, '入れ替える').click();
  await expect.poll(() => source(page)).toBe(SWAPPED);
  // B が親に、c が子になる
  await expect
    .poll(async () => (await centerOf(node(page, 'n:c'))).x - (await centerOf(node(page, 'n:B'))).x)
    .toBeGreaterThan(0);
  for (const id of ['n:c', 'n:B'])
    await expect(node(page, id).locator('.shape')).toHaveClass(/selected/);
}

// @verifies SPEC-MIND-011
test('ST-MIND-11 選んだ 2 つの枝を入れ替え、選んだままにし、元に戻してやり直す', async ({
  page,
}) => {
  await swap(page);

  // 選んだままなので、もう一度押すと元に戻る
  await button(page, '入れ替える').click();
  await expect.poll(() => source(page)).toBe(SWAPPING);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(SWAPPED);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(SWAPPING);
  await page.keyboard.press('ControlOrMeta+y');
  await expect.poll(() => source(page)).toBe(SWAPPED);
  await expect(node(page, 'n:B')).toBeVisible();
});

// @verifies SPEC-MIND-011
test('ST-MIND-22 入れ替えた図は、初めからそう書いた図と同じ SVG になる', async ({ page }) => {
  const save = async () => {
    const downloading = page.waitForEvent('download');
    await button(page, 'SVG で書き出す').click();
    // 中身だけを比べる。ファイルになるのを待つと、混んでいるときに 1 回で数秒かかる
    const url = (await downloading).url();
    return page.evaluate(async (from) => (await fetch(from)).text(), url);
  };
  await swap(page);
  const svg = await save();

  await write(page, 'mindmap');
  await expect(node(page, 'n:B')).toHaveCount(0);
  await write(page, SWAPPED);
  await expect(node(page, 'n:B')).toBeInViewport({ ratio: 0.99 });
  expect(await save()).toBe(svg);
});

// @verifies SPEC-MIND-011
test('ST-MIND-12 同じ名前の枝も選んだままにし、3 つ選んだときとほかの図種では出さない', async ({
  page,
}) => {
  await write(page, 'mindmap\n  r\n    A[一]\n      x\n    A[二]');
  await expect(node(page, 'n:A@2')).toHaveText('二');
  await node(page, 'n:A').click();
  await node(page, 'n:x').click({ modifiers: ['Shift'] });
  await button(page, '入れ替える').click();
  await expect.poll(() => source(page)).toBe('mindmap\n  r\n    x\n      A[一]\n    A[二]');
  await expect(node(page, 'n:A').locator('.shape')).toHaveClass(/selected/);
  await node(page, 'n:x').click({ modifiers: ['Shift'] });
  await node(page, 'n:A@2').click({ modifiers: ['Shift'] });
  await button(page, '入れ替える').click();
  await expect.poll(() => source(page)).toBe('mindmap\n  r\n    x\n      A[二]\n    A[一]');
  for (const id of ['n:A', 'n:A@2'])
    await expect(node(page, id).locator('.shape')).toHaveClass(/selected/);
  await node(page, 'n:x').click({ modifiers: ['Shift'] });
  await expect(button(page, '入れ替える')).toHaveCount(0);

  await write(page, 'flowchart LR\n  P --> Q');
  await node(page, 'P').click();
  await node(page, 'Q').click({ modifiers: ['Shift'] });
  await expect(button(page, '枠で囲む')).toBeVisible();
  await expect(button(page, '入れ替える')).toHaveCount(0);
});

/** 枝を開閉するボタン */
const fold = (page: Page, id: string) => node(page, id).locator('.fold');
const FOLDING =
  'mindmap\n  root((中心))\n    A[四角]\n      B\n        D\n      E\n    %% メモ\n    C\n      F';
async function openFolding(page: Page) {
  await write(page, FOLDING);
  await expect(edges(page)).toHaveCount(6);
  await expect(node(page, 'n:F')).toBeInViewport({ ratio: 0.99 });
}

// @verifies SPEC-MIND-012
test('ST-MIND-13 枝を閉じて下の枝を隠し、数を出し、開くと元に戻る。本文は変わらない', async ({
  page,
}) => {
  await openFolding(page);
  // 下に枝のない枝には、ボタンを出さない
  await expect(page.locator('.fold')).toHaveCount(4);
  await expect(fold(page, 'n:D')).toHaveCount(0);
  const gap = async () =>
    (await centerOf(node(page, 'n:root'))).y - (await centerOf(node(page, 'n:A'))).y;
  const before = await gap();

  await fold(page, 'n:B').click();
  await expect(node(page, 'n:D')).toHaveCount(0);
  await expect(fold(page, 'n:B')).toHaveAttribute('data-mark', '+1');
  await fold(page, 'n:A').click();
  await expect(edges(page)).toHaveCount(3);
  await expect(fold(page, 'n:A')).toHaveAttribute('data-mark', '+3');
  await expect(fold(page, 'n:A')).toHaveAccessibleName('開く（隠れている枝: 3）');
  await expect(node(page, 'n:F')).toBeVisible();
  // ボタンを押しても、枝は選ばれない
  await expect(page.locator('.shape.selected')).toHaveCount(0);

  // 中の枝の開閉は、上の枝を開き直しても変わらない
  await fold(page, 'n:A').click();
  await expect(node(page, 'n:E')).toBeVisible();
  await expect(node(page, 'n:D')).toHaveCount(0);
  await fold(page, 'n:B').click();
  await expect(edges(page)).toHaveCount(6);
  await expect.poll(gap).toBeCloseTo(before, 0);

  // 根を閉じると、根だけになる
  await fold(page, 'n:root').click();
  await expect(edges(page)).toHaveCount(0);
  await expect(fold(page, 'n:root')).toHaveAttribute('data-mark', '+6');
  expect(await source(page)).toBe(FOLDING);
  // 履歴に残らないので、元に戻すと、その前の書き換えが戻る
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(SOURCE);
});

/** 見えている枝の、画面での位置 */
const places = (page: Page) =>
  page.locator('.react-flow__node').evaluateAll((all) =>
    Object.fromEntries(
      all.map((n) => {
        const { x, y } = n.getBoundingClientRect();
        return [n.getAttribute('data-id'), [Math.round(x), Math.round(y)]];
      }),
    ),
  );
const PACK = '中央に寄せる';

/** 表示が動くとしたら少し遅れるので、待ってから確かめる */
const settled = (page: Page) => page.waitForTimeout(400);
async function openTall(page: Page) {
  await write(
    page,
    'mindmap\n  root\n    A\n      B\n        D1\n        D2\n        D3\n      E\n      C',
  );
  await expect(edges(page)).toHaveCount(7);
  await expect(node(page, 'n:D3')).toBeInViewport({ ratio: 0.99 });
  await settled(page);
}

// @verifies SPEC-MIND-012
test('ST-MIND-18 枝を開閉しても、残りの枝と表示は動かない', async ({ page }) => {
  await openTall(page);
  await expect(button(page, PACK)).toHaveCount(0);
  const before = await places(page);
  await fold(page, 'n:B').click();
  await expect(edges(page)).toHaveCount(4);
  await settled(page);
  expect(before).toMatchObject(await places(page));
  await fold(page, 'n:A').click();
  await expect(edges(page)).toHaveCount(1);
  await settled(page);
  expect(before).toMatchObject(await places(page));
  await fold(page, 'n:A').click();
  await fold(page, 'n:B').click();
  await expect(edges(page)).toHaveCount(7);
  await settled(page);
  expect(await places(page)).toEqual(before);
});

// @verifies SPEC-MIND-016
test('ST-MIND-20 ボタンで空いた所を詰めて中央に寄せ、詰めた枝を開くと、また場所を空ける', async ({
  page,
}) => {
  await openTall(page);
  const before = await places(page);
  /** 拡大率によらない、B と E の間 */
  const gap = async () => {
    const [b, e] = [await node(page, 'n:B').boundingBox(), await node(page, 'n:E').boundingBox()];
    return b && e ? (e.y - b.y) / b.height : Number.NaN;
  };
  await fold(page, 'n:B').click();
  await expect(edges(page)).toHaveCount(4);
  const wide = await gap();
  await button(page, PACK).click();
  await expect(button(page, PACK)).toHaveCount(0);
  await expect.poll(gap).toBeLessThan(wide - 0.5);
  await settled(page);
  const pane = await centerOf(page.locator('.react-flow'));
  const [left, right] = [await centerOf(node(page, 'n:root')), await centerOf(node(page, 'n:C'))];
  expect(Math.abs((left.x + right.x) / 2 - pane.x)).toBeLessThan(40);

  // 詰めた後に別の枝を閉じても、動かない
  const packed = await places(page);
  await fold(page, 'n:A').click();
  await expect(edges(page)).toHaveCount(1);
  await settled(page);
  expect(packed).toMatchObject(await places(page));
  await fold(page, 'n:A').click();
  await fold(page, 'n:B').click();
  await expect(edges(page)).toHaveCount(7);
  await expect.poll(() => places(page)).toEqual(before);
});

// @verifies SPEC-MIND-015
test('ST-MIND-19 閉じた図を画像にすると、隠れた枝の分の余白は残さない', async ({ page }) => {
  await openFolding(page);
  const svgOf = async () => {
    const downloading = page.waitForEvent('download');
    await button(page, 'SVG で書き出す').click();
    return readFile(await (await downloading).path(), 'utf8');
  };
  const widthOf = (svg: string) => Number(/<svg[^>]* width="([\d.]+)"/.exec(svg)?.[1]);
  const open = widthOf(await svgOf());
  await fold(page, 'n:A').click();
  await expect(node(page, 'n:B')).toHaveCount(0);
  const closed = widthOf(await svgOf());
  expect(closed).toBeGreaterThan(0);
  expect(closed).toBeLessThan(open);
});

// @verifies SPEC-MIND-013
test('ST-MIND-14 閉じた枝を、隠れた枝ごと移し、名前を変えても閉じたままで、消すと一緒に消える', async ({
  page,
}) => {
  await openFolding(page);
  await fold(page, 'n:B').click();
  await expect(node(page, 'n:D')).toHaveCount(0);
  await node(page, 'n:B').dblclick();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('改名');
  await page.keyboard.press('Enter');
  await expect(node(page, 'n:改名')).toHaveText('改名');
  await expect(fold(page, 'n:改名')).toHaveAttribute('data-mark', '+1');

  // 閉じた枝の下へ移すと、移した枝が見えるように開く
  await fold(page, 'n:C').click();
  await expect(node(page, 'n:F')).toHaveCount(0);
  await dropOn(page, node(page, 'n:改名'), node(page, 'n:C'));
  await expect
    .poll(() => source(page))
    .toBe(
      'mindmap\n  root((中心))\n    A[四角]\n      E\n    %% メモ\n    C\n      F\n      改名\n        D',
    );
  await expect(node(page, 'n:F')).toBeVisible();
  await expect(fold(page, 'n:改名')).toHaveAttribute('data-mark', '+1');

  await node(page, 'n:改名').click();
  await page.keyboard.press('Delete');
  await expect
    .poll(() => source(page))
    .toBe('mindmap\n  root((中心))\n    A[四角]\n      E\n    %% メモ\n    C\n      F');
});

// @verifies SPEC-MIND-013
test('ST-MIND-15 閉じた枝に子を足すと開き、入れ替えても、その場所の枝は閉じたままになる', async ({
  page,
}) => {
  await openFolding(page);
  await fold(page, 'n:A').click();
  await expect(node(page, 'n:B')).toHaveCount(0);
  await node(page, 'n:A').click();
  await button(page, '+ 子').click();
  await expect(page.getByRole('textbox', { name: 'ラベル' })).toBeFocused();
  await page.keyboard.insertText('新');
  await page.keyboard.press('Enter');
  await expect(node(page, 'n:新')).toBeVisible();
  await expect(node(page, 'n:B')).toBeVisible();

  await fold(page, 'n:A').click();
  await expect(node(page, 'n:B')).toHaveCount(0);
  await node(page, 'n:A').click();
  await node(page, 'n:C').click({ modifiers: ['Shift'] });
  await button(page, '入れ替える').click();
  await expect(fold(page, 'n:C')).toHaveAttribute('data-mark', '+4');
  await expect(node(page, 'n:F')).toBeVisible();
});

// @verifies SPEC-MIND-014
test('ST-MIND-16 検索は隠れた枝も数え、見に行く枝だけを開いて、中央に出す', async ({ page }) => {
  await write(page, `${FOLDING}\n      D2`);
  await expect(edges(page)).toHaveCount(7);
  await fold(page, 'n:C').click();
  await expect(node(page, 'n:D2')).toHaveCount(0);
  await fold(page, 'n:B').click();
  await expect(node(page, 'n:D')).toHaveCount(0);
  await fold(page, 'n:A').click();
  await expect(node(page, 'n:B')).toHaveCount(0);

  await button(page, '検索').click();
  await page.keyboard.insertText('D');
  await expect(page.locator('.find-count')).toHaveText('1 / 2');
  const expectCentered = async (id: string) => {
    await expect(node(page, id)).toHaveClass(/found-current/);
    await expect(async () => {
      const at = await centerOf(node(page, id));
      const pane = await centerOf(page.locator('.react-flow'));
      expect(Math.hypot(at.x - pane.x, at.y - pane.y)).toBeLessThan(5);
    }).toPass({ timeout: 5_000 });
  };
  await expectCentered('n:D');
  await expect(node(page, 'n:D2')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expectCentered('n:D2');
  await expect(page.locator('.find-count')).toHaveText('2 / 2');
  expect(await source(page)).toBe(`${FOLDING}\n      D2`);
});

// @verifies SPEC-MIND-015
test('ST-MIND-17 見えている図は閉じたまま、Mermaid の図はすべて開いて書き出す', async ({
  page,
}) => {
  await openFolding(page);
  await fold(page, 'n:A').click();
  await expect(node(page, 'n:B')).toHaveCount(0);
  const downloading = page.waitForEvent('download');
  await button(page, 'SVG で書き出す').click();
  const svg = await readFile(await (await downloading).path(), 'utf8');
  for (const part of ['中心', '四角', '>C<', '>F<']) expect(svg).toContain(part);
  for (const part of ['>B<', '>D<', '>E<']) expect(svg).not.toContain(part);

  await button(page, 'Mermaid で確認').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('img')).toBeVisible();
  const again = page.waitForEvent('download');
  await dialog.getByRole('button', { name: /SVG/ }).click();
  const drawn = await readFile(await (await again).path(), 'utf8');
  for (const part of ['B', 'D', 'E', 'F']) expect(drawn).toMatch(new RegExp(`>\\s*${part}\\s*<`));
});
