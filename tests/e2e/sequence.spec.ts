import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { edges, leaveBar, node, source, write } from './helpers.ts';

const SOURCE =
  'sequenceDiagram\n  actor U as 利用者\n  participant S as サーバー\n  U->>S: 開く\n  S-->>U: 画面を返す';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function centerOf(page: Page, id: string) {
  const box = await node(page, id).boundingBox();
  if (!box) throw new Error('見えない');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
const label = (page: Page, text: string) => page.locator('.edge-label', { hasText: text });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, SOURCE);
  await expect(edges(page)).toHaveCount(2);
  await expect(label(page, '画面を返す')).toBeInViewport({ ratio: 0.99 });
});

// @verifies SPEC-SEQ-014
test('ST-SEQ-10 参加者を並べ替えると、絵・箱と活性の帯の色も変わる', async ({ page }) => {
  await write(
    page,
    'sequenceDiagram\nactor U\nparticipant S\nparticipant D@{ "type": "database" }\nU->>+S: Hello\nS-->>-U: Hi',
  );
  const actor = node(page, 'U').locator('.shape-actor path');
  const server = node(page, 'S').locator('.shape');
  const database = node(page, 'D').locator('.shape-cylinder path');
  const bar = page.locator('.lifelines > rect');
  await expect(database).toHaveCSS('fill', 'rgb(255, 247, 237)');
  await expect(database).toHaveCSS('stroke', 'rgb(251, 146, 60)');
  await expect(actor).toHaveCSS('fill', 'rgb(253, 244, 255)');
  await expect(server).toHaveCSS('background-color', 'rgb(240, 253, 250)');
  await expect(bar).toHaveCSS('fill', 'rgb(240, 253, 250)');
  await expect(bar).toHaveCSS('stroke', 'rgb(45, 212, 191)');
  await server.click();
  await button(page, '左へ').click();
  await expect(actor).toHaveCSS('stroke', 'rgb(45, 212, 191)');
  await expect(server).toHaveCSS('border-top-color', 'rgb(232, 121, 249)');
  await expect(bar).toHaveCSS('fill', 'rgb(253, 244, 255)');
});

// @verifies SPEC-SEQ-001 SPEC-SEQ-002
test('ST-SEQ-01 参加者を横に、メッセージを上から順に表示する', async ({ page }) => {
  await expect(node(page, 'U')).toHaveText('利用者');
  await expect(node(page, 'U').locator('.shape-actor')).toBeVisible();
  const [u, s] = [await centerOf(page, 'U'), await centerOf(page, 'S')];
  expect(s.x).toBeGreaterThan(u.x + 50);
  const first = await label(page, '開く').boundingBox();
  const second = await label(page, '画面を返す').boundingBox();
  expect(second?.y).toBeGreaterThan((first?.y ?? 0) + 10);
  await expect(page.locator('.lifelines line')).toHaveCount(2);
  await expect(button(page, '四角のノードを足す')).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('');
});

// @verifies SPEC-SEQ-003
test('ST-SEQ-02 参加者を足し、引いてメッセージを送り、文字を変える', async ({ page }) => {
  await button(page, '参加者を足す').click();
  await page.keyboard.insertText('DB');
  await page.keyboard.press('Enter');
  await expect(node(page, 'N1')).toHaveText('DB');
  await node(page, 'S').hover();
  const handle = await node(page, 'S').locator('.source').boundingBox();
  if (!handle) throw new Error('見えない');
  const to = await centerOf(page, 'N1');
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
  await expect(edges(page)).toHaveCount(3);
  await label(page, '新しいメッセージ').dblclick();
  await page.keyboard.insertText('保存');
  await page.keyboard.press('Enter');
  await node(page, 'N1').click();
  await button(page, '自分に送る').click();
  await expect(edges(page)).toHaveCount(4);
  expect(await source(page)).toBe(
    `${SOURCE}\n  participant N1 as DB\n  S->>N1: 保存\n  N1->>N1: 新しいメッセージ`,
  );
});

// @verifies SPEC-SEQ-004
test('ST-SEQ-03 メッセージと参加者の順番を変える', async ({ page }) => {
  await write(page, 'sequenceDiagram\n  A->>B: 1\n  A->>B: 2\n  A->>B: 3');
  await expect(edges(page)).toHaveCount(3);
  await label(page, '3').click();
  // 続けて押しても、同じメッセージが動く
  await button(page, '上へ').click();
  await button(page, '上へ').click();
  await expect.poll(() => source(page)).toBe('sequenceDiagram\n  A->>B: 3\n  A->>B: 1\n  A->>B: 2');
  await button(page, '上へ').click();
  await expect(page.getByRole('status')).toContainText('これより上');
  await leaveBar(page);

  await node(page, 'B').click();
  await button(page, '左へ').click();
  await expect
    .poll(async () => (await centerOf(page, 'B')).x < (await centerOf(page, 'A')).x)
    .toBe(true);
  // 引いて戻す
  const [a, b] = [await centerOf(page, 'A'), await centerOf(page, 'B')];
  await page.mouse.move(b.x, b.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 40, b.y, { steps: 10 });
  await page.mouse.up();
  await expect
    .poll(async () => (await centerOf(page, 'A')).x < (await centerOf(page, 'B')).x)
    .toBe(true);
});

// @verifies SPEC-SEQ-003 SPEC-SEQ-005
test('ST-SEQ-04 名前を変え、消して、元に戻せる', async ({ page }) => {
  await node(page, 'S').dblclick();
  await page.keyboard.insertText('API');
  await page.keyboard.press('Enter');
  await expect(node(page, 'S')).toHaveText('API');
  await node(page, 'U').click();
  await page.keyboard.press('Delete');
  await expect(edges(page)).toHaveCount(0);
  expect(await source(page)).toBe('sequenceDiagram\n  participant S as API');
  await page.keyboard.press('ControlOrMeta+Z');
  await page.keyboard.press('ControlOrMeta+Z');
  expect(await source(page)).toBe(SOURCE);
});

// @verifies SPEC-SEQ-006 SPEC-SEQ-007
test('ST-SEQ-05 できない操作と、表示できない書き方は、理由を出す', async ({ page }) => {
  const text =
    'sequenceDiagram\n  A->>+B: 始め\n  loop 毎日\n    B->>B: 続き\n  end\n  B<<->>A: 失敗\n  B-->>-A: 終わり';
  await write(page, text);
  await expect(edges(page)).toHaveCount(4);
  const status = page.getByRole('status');
  await expect(status).toContainText('近い形の矢印');
  await label(page, '始め').click();
  await page.keyboard.press('Delete');
  await expect(status).toContainText('活性');
  expect(await source(page)).toBe(text);
});

// @verifies SPEC-SEQ-002 SPEC-SEQ-008
test('ST-SEQ-06 画像に書き出し、本物の Mermaid で確かめる', async ({ page }) => {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'SVG で書き出す').click(),
  ]);
  const svg = await readFile(await file.path(), 'utf8');
  expect(svg).toContain('画面を返す');
  expect(svg.match(/<line /g)).toHaveLength(2);
  await button(page, 'Mermaid で確認').click();
  const picture = page.getByRole('dialog').getByRole('img');
  await expect
    .poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(50);
});

// @verifies SPEC-SEQ-009
test('ST-SEQ-07 autonumber の番号を出し、順番を変えると付け直す', async ({ page }) => {
  await write(page, 'sequenceDiagram\n  autonumber\n  A->>B: 先\n  B->>A: 後');
  const numbers = page.locator('.sequence-number');
  await expect(numbers).toHaveText(['1', '2']);
  await expect(page.getByRole('status')).toHaveText('');
  await label(page, '後').click();
  await button(page, '上へ').click();
  await expect.poll(() => source(page)).toContain('B->>A: 後\n  A->>B: 先');
  await expect(numbers).toHaveText(['1', '2']);
  await expect(edges(page).filter({ hasText: '後' }).locator('.sequence-number')).toHaveText('1');
});

// @verifies SPEC-SEQ-010 SPEC-SEQ-011
test('ST-SEQ-08 活性の帯を出し、図から始まりと終わりを付け外しする', async ({ page }) => {
  const text = 'sequenceDiagram\n  A->>B: 頼む\n  B-->>A: 返す';
  await write(page, text);
  await label(page, '頼む').click();
  await button(page, '活性を始める').click();
  await expect.poll(() => source(page)).toContain('A->>+B: 頼む');
  await expect(page.getByRole('status')).toContainText('終わりのない活性');
  await label(page, '返す').click();
  await button(page, '活性を終える').click();
  await expect.poll(() => source(page)).toContain('B-->>-A: 返す');
  await expect(page.locator('.lifelines rect')).toHaveCount(1);
  await expect(page.getByRole('status')).toHaveText('');
  await button(page, '活性の終わりを外す').click();
  await expect(page.locator('.lifelines rect')).toHaveCount(0);
  await button(page, '活性を終える').click();
  await label(page, '頼む').click();
  await button(page, '活性を外す').click();
  await expect.poll(() => source(page)).toBe(text);
  await expect(page.locator('.lifelines rect')).toHaveCount(0);
});

// @verifies SPEC-SEQ-012 SPEC-SEQ-013
test('ST-SEQ-09 メッセージを枠で囲み、区切り、文字を変えて、枠だけを外す', async ({ page }) => {
  const text = 'sequenceDiagram\n  A->>B: 買う\n  B-->>A: 渡す\n  B-->>A: 断る';
  await write(page, text);
  await label(page, '買う').click();
  await label(page, '渡す').click({ modifiers: ['Shift'] });
  await label(page, '断る').click({ modifiers: ['Shift'] });
  await button(page, 'alt で囲む').click();
  await expect
    .poll(() => source(page))
    .toBe(
      'sequenceDiagram\n  alt 条件\n    A->>B: 買う\n    B-->>A: 渡す\n    B-->>A: 断る\n  end',
    );
  await expect(page.locator('.sequence-frame')).toHaveCount(1);
  await expect(page.getByRole('status')).toHaveText('');

  await label(page, '断る').click();
  await button(page, '上に else を入れる').click();
  const captions = page.locator('.caption');
  await expect(captions).toHaveText(['[条件]', '[条件]']);
  await captions.nth(1).dblclick();
  await page.keyboard.insertText('在庫なし');
  await page.keyboard.press('Enter');
  await expect(captions).toHaveText(['[条件]', '[在庫なし]']);
  expect(await source(page)).toContain('  else 在庫なし\n    B-->>A: 断る');

  await captions.nth(1).click();
  await button(page, '区切りだけ外す').click();
  await expect(captions).toHaveCount(1);
  await captions.click();
  await button(page, '枠だけ外す').click();
  await expect.poll(() => source(page)).toBe(text);
  await expect(page.locator('.sequence-frame')).toHaveCount(0);
});

const arrow = (page: Page) => page.getByRole('combobox', { name: '矢印の種類', exact: true });

// @verifies SPEC-SEQ-015
test('ST-SEQ-13 実線・破線と矢印の先を、図と SVG で描き分ける', async ({ page }) => {
  const signs = ['->>', '-->>', '->', '-->', '-x', '--x', '-)', '--)'];
  await write(page, `sequenceDiagram\n${signs.map((s, i) => `  A${s}B: 文${i}`).join('\n')}`);
  await expect(label(page, '文7')).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('');
  const looks = await page.locator('.react-flow__edge-path').evaluateAll((paths) =>
    paths.map((p) => {
      const isDotted = getComputedStyle(p).strokeDasharray !== 'none';
      return `${isDotted} ${/#([\w-]+)/.exec(p.getAttribute('marker-end') ?? '')?.[1] ?? 'なし'}`;
    }),
  );
  const heads = ['arrow-head', 'なし', 'cross-head', 'open-head'];
  expect(looks).toEqual(heads.flatMap((h) => [`false ${h}`, `true ${h}`]));
  // 使う先の形は、すべて描いてある
  await expect(page.locator('marker')).toHaveCount(3);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'SVG で書き出す', exact: true }).click();
  const svg = (await readFile(await (await download).path())).toString();
  const ends = svg.match(/<path [^>]*fill="none"[^>]*marker-end="url\(#\w+\)"/g) ?? [];
  expect(ends.map((l) => /#(\w+)/.exec(l.slice(l.indexOf('marker-end')))?.[1])).toEqual([
    ...['arrow', 'arrow', 'cross', 'cross', 'open', 'open'],
  ]);
});

// @verifies SPEC-SEQ-016
test('ST-SEQ-14 自分へのメッセージも種類を続けて変え、元に戻してやり直す', async ({ page }) => {
  const text = `sequenceDiagram
  autonumber
  A->>+B: 頼む
  %% 残すコメント
  loop 毎日
    B->>B: 調べる
  end
  B-->>-A: 返す`;
  await write(page, text);
  await label(page, '頼む').click();
  await expect(arrow(page)).toHaveValue('arrow');
  await arrow(page).selectOption('open');
  const first = text.replace('->>+', '-)+');
  await expect.poll(() => source(page)).toBe(first);
  await expect(arrow(page)).toHaveValue('open');
  await label(page, '調べる').click();
  await arrow(page).selectOption('dottedCross');
  const second = first.replace('B->>B', 'B--xB');
  await expect.poll(() => source(page)).toBe(second);
  await expect(arrow(page)).toHaveValue('dottedCross');
  await expect(page.locator('.sequence-number')).toHaveCount(3);
  await expect(page.locator('.lifelines > rect')).toHaveCount(1);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(first);
  await page.keyboard.press('ControlOrMeta+y');
  await expect.poll(() => source(page)).toBe(second);
});

// @verifies SPEC-SEQ-015 SPEC-SEQ-016
test('ST-SEQ-15 図から選べない矢印は名前を出して知らせ、選べる種類に変えられる', async ({
  page,
}) => {
  await write(page, 'sequenceDiagram\n  A<<->>B: 双方向\n  B->>A: 別');
  await label(page, '双方向').click();
  await expect(arrow(page).locator('option:checked')).toHaveText('ほかの矢印');
  await expect(page.getByRole('status')).toContainText('近い形の矢印');
  await arrow(page).selectOption('dotted');
  await expect.poll(() => source(page)).toBe('sequenceDiagram\n  A-->>B: 双方向\n  B->>A: 別');
  await expect(page.getByRole('status')).toHaveText('');
  // 2 つ選ぶと、欄は出ない
  await label(page, '別').click({ modifiers: ['Shift'] });
  await expect(arrow(page)).toHaveCount(0);
});

const caption = (page: Page, name: string) =>
  page.locator('.react-flow__node-caption').filter({ has: page.getByRole('img', { name }) });
const field = (page: Page) => page.getByRole('textbox', { name: 'ラベル', exact: true });

// @verifies SPEC-SEQ-017 SPEC-SEQ-018
test('ST-SEQ-16 題を足し、変え、消す', async ({ page }) => {
  await button(page, '題を足す').click();
  await field(page).fill('画面の表示');
  await field(page).press('Enter');
  const titled = SOURCE.replace('  actor', '  title 画面の表示\n  actor');
  await expect.poll(() => source(page)).toBe(titled);
  await expect(button(page, '題を足す')).toHaveCount(0);
  const title = caption(page, 'title 画面の表示');
  const [top, person] = [await title.boundingBox(), await node(page, 'U').boundingBox()];
  expect((top?.y ?? 0) + (top?.height ?? 0)).toBeLessThan(person?.y ?? 0);
  await title.dblclick();
  await field(page).fill('表示');
  await field(page).press('Enter');
  await expect.poll(() => source(page)).toBe(titled.replace('画面の表示', '表示'));
  await caption(page, 'title 表示').click();
  await button(page, '削除').click();
  await expect.poll(() => source(page)).toBe(SOURCE);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(titled.replace('画面の表示', '表示'));
});

// @verifies SPEC-SEQ-017 SPEC-SEQ-019
test('ST-SEQ-17 参加者を box で囲み、見出しを変え、囲みだけを外す', async ({ page }) => {
  await node(page, 'U').click();
  await node(page, 'S').click({ modifiers: ['Shift'] });
  await button(page, 'box で囲む').click();
  await field(page).fill('Red team');
  await field(page).press('Enter');
  const boxed =
    'sequenceDiagram\n  box transparent Red team\n    actor U as 利用者\n    participant S as サーバー\n  end\n  U->>S: 開く\n  S-->>U: 画面を返す';
  await expect.poll(() => source(page)).toBe(boxed);
  const outer = await page.locator('.sequence-box').boundingBox();
  for (const id of ['U', 'S']) {
    const inner = await node(page, id).boundingBox();
    expect(inner?.x).toBeGreaterThan(outer?.x ?? 0);
    expect((inner?.x ?? 0) + (inner?.width ?? 0)).toBeLessThan(
      (outer?.x ?? 0) + (outer?.width ?? 0),
    );
  }
  await expect(page.getByRole('status')).toHaveText('');
  await caption(page, 'box Red team').click();
  await button(page, '枠だけ外す').click();
  await expect.poll(() => source(page)).toBe(SOURCE);
  await expect(page.locator('.sequence-box')).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(boxed);
  await page.keyboard.press('ControlOrMeta+y');
  await expect.poll(() => source(page)).toBe(SOURCE);
});

// @verifies SPEC-SEQ-020 SPEC-SEQ-023
test('ST-SEQ-18 途中で現れる参加者を囲みに入れようとすると、理由を出して断る', async ({ page }) => {
  const created =
    'sequenceDiagram\n  box Aqua 社内\n    participant A\n    participant B\n  end\n  A->>B: 頼む\n  create participant C\n  B->>C: 作る';
  await write(page, created);
  await expect(page.locator('.sequence-box')).toHaveCSS('fill', 'rgb(0, 255, 255)');
  await node(page, 'C').click();
  await button(page, '左へ').click();
  await expect(page.getByRole('status')).toContainText('囲みに出し入れできません');
  expect(await source(page)).toBe(created);
});

const BOXED =
  'sequenceDiagram\n  box Aqua 社内\n    participant A\n    participant B\n  end\n  box 社外\n    participant C\n    participant D\n  end\n  participant E\n  A->>E: 頼む';
/** 参加者をつかみ、`to` の横の位置まで動かす。まだ離さない */
async function hold(page: Page, id: string, to: number) {
  const from = await centerOf(page, id);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to, from.y, { steps: 10 });
}
const landing = (page: Page) => page.locator('.sequence-box.landing');

// @verifies SPEC-SEQ-023
test('ST-SEQ-22 参加者をドラッグして、囲みの中で入れ替え、外へ出し、別の囲みへ入れる', async ({
  page,
}) => {
  await write(page, BOXED);
  await expect(page.locator('.sequence-box')).toHaveCount(2);
  await expect(node(page, 'E')).toBeInViewport({ ratio: 0.99 });

  await hold(page, 'A', (await centerOf(page, 'B')).x + 10);
  await expect(landing(page)).toHaveCount(0);
  await page.mouse.up();
  const swapped = BOXED.replace(
    'participant A\n    participant B',
    'participant B\n    participant A',
  );
  await expect.poll(() => source(page)).toBe(swapped);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(BOXED);

  await hold(page, 'B', (await centerOf(page, 'D')).x - 10);
  await expect(landing(page)).toHaveCount(1);
  await expect(landing(page)).toHaveCSS('stroke', 'rgb(224, 122, 31)');
  await page.mouse.up();
  const moved = BOXED.replace('    participant B\n', '').replace(
    'participant C\n',
    'participant C\n    participant B\n',
  );
  await expect.poll(() => source(page)).toBe(moved);
  await expect(landing(page)).toHaveCount(0);

  await hold(page, 'B', (await centerOf(page, 'E')).x + 20);
  await expect(landing(page)).toHaveCount(0);
  await page.mouse.up();
  const out = BOXED.replace('    participant B\n', '').replace(
    'participant E\n',
    'participant E\n  participant B\n',
  );
  await expect.poll(() => source(page)).toBe(out);
  await expect(page.getByRole('status')).toHaveText('');
});

// @verifies SPEC-SEQ-023
test('ST-SEQ-23 囲みを越えて反対側へ動かし、Escape ではやめられる', async ({ page }) => {
  await write(page, BOXED);
  await expect(node(page, 'E')).toBeInViewport({ ratio: 0.99 });
  const before = await centerOf(page, 'E');
  await hold(page, 'E', (await centerOf(page, 'C')).x + 5);
  await expect(landing(page)).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(landing(page)).toHaveCount(0);
  await page.mouse.move(before.x - 200, before.y, { steps: 3 });
  await expect(landing(page)).toHaveCount(0);
  await page.mouse.up();
  expect((await centerOf(page, 'E')).x).toBeCloseTo(before.x, 0);
  expect(await source(page)).toBe(BOXED);

  const box = await page.locator('.sequence-box').first().boundingBox();
  await hold(page, 'E', (box?.x ?? 0) - 5);
  await page.mouse.up();
  await expect
    .poll(() => source(page))
    .toBe(
      BOXED.replace('  participant E\n', '').replace('  box Aqua', '  participant E\n  box Aqua'),
    );
});

// @verifies SPEC-SEQ-023
test('ST-SEQ-24 左へ・右へのボタンで、囲みの境目を越える', async ({ page }) => {
  await write(page, BOXED);
  await node(page, 'E').click();
  await button(page, '左へ').click();
  const inside = BOXED.replace('  participant E\n', '').replace(
    'participant D\n',
    'participant D\n    participant E\n',
  );
  await expect.poll(() => source(page)).toBe(inside);
  await button(page, '左へ').click();
  await expect
    .poll(() => source(page))
    .toBe(inside.replace('D\n    participant E', 'E\n    participant D'));
});

/** 参加者の縦の線の、`y` の高さの場所。`y` は画面の高さ */
async function onLifeline(page: Page, id: string, y: number) {
  return { x: (await centerOf(page, id)).x, y };
}
/** 文字のあるメッセージの線の高さ。線は文字のすぐ下にある */
async function lineOf(page: Page, message: string) {
  const box = await label(page, message).boundingBox();
  if (!box) throw new Error('見えない');
  return box.y + box.height + 4;
}
async function pull(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
}

// @verifies SPEC-SEQ-021 SPEC-SEQ-022
test('ST-SEQ-19 縦の線から引いて、その高さにメッセージを足し、元に戻す', async ({ page }) => {
  const written =
    'sequenceDiagram\n  A->>B: 一\n  B->>C: 二\n  %% メモ\n  alt 条件\n    C->>A: 三\n  end';
  await write(page, written);
  await expect(edges(page)).toHaveCount(3);
  await expect(label(page, '三')).toBeInViewport({ ratio: 0.99 });

  // 一と二の間。離す高さは違ってもよい
  const from = await onLifeline(page, 'A', (await lineOf(page, '一')) + 14);
  await pull(page, from, await onLifeline(page, 'C', await lineOf(page, '三')));
  const line = await page.locator('.react-flow__connection-path').boundingBox();
  expect(line?.height).toBeLessThan(5);
  expect(Math.abs((line?.y ?? 0) - from.y)).toBeLessThan(5);
  const receiving = page.locator('.react-flow__node-lifeline .receiving:hover');
  await expect(receiving).toHaveCSS('outline-style', 'solid');
  await page.mouse.up();
  await expect
    .poll(() => source(page))
    .toBe(written.replace('一\n', '一\n  A->>C: 新しいメッセージ\n'));
  await expect(page.getByRole('status')).toHaveText('');
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(written);
  await expect(edges(page)).toHaveCount(3);

  // 枠の中の、横切るメッセージのすぐ下。箱の上でも離せる
  await expect(label(page, '三')).toBeInViewport({ ratio: 0.99 });
  const frame = await page.locator('.sequence-frame > rect').boundingBox();
  const inside = await onLifeline(page, 'B', (frame?.y ?? 0) + (frame?.height ?? 0) - 3);
  await pull(page, inside, await centerOf(page, 'A'));
  await page.mouse.up();
  await expect
    .poll(() => source(page))
    .toBe(written.replace('三\n', '三\n    B->>A: 新しいメッセージ\n'));
});

// @verifies SPEC-SEQ-021
test('ST-SEQ-20 縦の線を押すだけ、Escape、何もない所で離すときは、何も変えない', async ({
  page,
}) => {
  const y = (await lineOf(page, '画面を返す')) + 15;
  const [u, s] = [await onLifeline(page, 'U', y), await onLifeline(page, 'S', y)];
  await node(page, 'U').click();
  await expect(node(page, 'U')).toHaveClass(/selected/);
  await page.mouse.click(u.x, u.y);
  await expect(node(page, 'U')).not.toHaveClass(/selected/);
  await page.mouse.click(s.x, s.y);
  await page.mouse.dblclick(s.x, s.y);

  await pull(page, u, s);
  await expect(page.locator('.react-flow__connection-path')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('.react-flow__connection-path')).toHaveCount(0);
  await page.mouse.up();

  await pull(page, u, { x: (u.x + s.x) / 2, y });
  await page.mouse.up();
  expect(await source(page)).toBe(SOURCE);
  await expect(page.getByRole('textbox', { name: 'ラベル', exact: true })).toHaveCount(0);
});

// @verifies SPEC-SEQ-021
test('ST-SEQ-21 縦の線に重なる文字とメモは、これまでどおり選べる', async ({ page }) => {
  await write(page, 'sequenceDiagram\n  A->>B: 一\n  A->>C: 真ん中\n  Note over B: メモ');
  await expect(edges(page)).toHaveCount(2);
  await label(page, '真ん中').click();
  await expect(button(page, '自分に送る')).toHaveCount(0);
  await expect(button(page, '上へ')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('.react-flow__node-note').click();
  await expect(page.locator('.react-flow__node-note')).toHaveClass(/selected/);
});

const NESTED = 'sequenceDiagram\n  A->>+I: 頼む\n  I->>B: 調べる\n  %% メモ\n  I-->>-A: 返す';
const pulledBar = (page: Page) => page.locator('.pulled-activation');

// @verifies SPEC-SEQ-024
test('ST-SEQ-25 活性の途中から自分の縦の線を引いて、メッセージと重なる活性を足し、元に戻す', async ({
  page,
}) => {
  await write(page, NESTED);
  await expect(edges(page)).toHaveCount(3);
  await expect(label(page, '返す')).toBeInViewport({ ratio: 0.99 });
  const bars = page.locator('.lifelines > rect');
  await expect(bars).toHaveCount(1);
  const top = await onLifeline(page, 'I', (await lineOf(page, '頼む')) + 8);
  const bottom = await onLifeline(page, 'I', (await lineOf(page, '調べる')) + 8);

  await pull(page, top, bottom);
  const shown = await pulledBar(page).boundingBox();
  expect(Math.abs((shown?.y ?? 0) - top.y)).toBeLessThan(5);
  expect(Math.abs((shown?.y ?? 0) + (shown?.height ?? 0) - bottom.y)).toBeLessThan(5);
  await expect(page.locator('.react-flow__connection-path')).toHaveCount(1);
  await page.mouse.up();
  const added = NESTED.replace('頼む\n', '頼む\n  I->>+I: 新しいメッセージ\n').replace(
    '調べる\n',
    '調べる\n  deactivate I\n',
  );
  await expect.poll(() => source(page)).toBe(added);
  await expect(bars).toHaveCount(2);
  await expect(page.getByRole('status')).toHaveText('');
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(NESTED);
  await expect(bars).toHaveCount(1);

  // 上へ引いても同じ
  await expect(label(page, '返す')).toBeInViewport({ ratio: 0.99 });
  await pull(
    page,
    await onLifeline(page, 'I', (await lineOf(page, '調べる')) + 8),
    await onLifeline(page, 'I', (await lineOf(page, '頼む')) + 8),
  );
  await page.mouse.up();
  await expect.poll(() => source(page)).toBe(added);
});

// @verifies SPEC-SEQ-024 SPEC-SEQ-011
test('ST-SEQ-26 活性のない所でも、自分へのメッセージと活性を足し、活性だけを外す', async ({
  page,
}) => {
  await write(page, NESTED);
  await expect(edges(page)).toHaveCount(3);
  await expect(label(page, '返す')).toBeInViewport({ ratio: 0.99 });
  const y = await lineOf(page, '頼む');
  await pull(page, await onLifeline(page, 'A', y + 14), await onLifeline(page, 'A', y + 40));
  await expect(page.locator('.react-flow__connection-path')).toHaveCount(1);
  await expect(pulledBar(page)).toHaveCount(1);
  await page.mouse.up();
  const added = (sign: string, end: string) =>
    NESTED.replace('頼む\n', `頼む\n  A->>${sign}A: 新しいメッセージ\n${end}`);
  await expect.poll(() => source(page)).toBe(added('+', '  deactivate A\n'));
  const bars = page.locator('.lifelines > rect');
  await expect(bars).toHaveCount(2);
  await expect(page.getByRole('status')).toHaveText('');

  await page.keyboard.press('Escape');
  await label(page, '新しいメッセージ').click();
  await button(page, '活性を外す').click();
  await expect.poll(() => source(page)).toBe(added('', ''));
  await expect(bars).toHaveCount(1);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toBe(added('+', '  deactivate A\n'));
});

// @verifies SPEC-SEQ-024
test('ST-SEQ-27 短く動かすか Escape でやめると何も変えず、外側の活性より下で離すと理由を出す', async ({
  page,
}) => {
  const written = `${NESTED}\n  A->>I: 次`;
  await write(page, written);
  await expect(edges(page)).toHaveCount(4);
  await expect(label(page, '次')).toBeInViewport({ ratio: 0.99 });
  const top = await onLifeline(page, 'I', (await lineOf(page, '頼む')) + 8);
  await pull(page, top, { x: top.x + 4, y: top.y + 3 });
  await expect(pulledBar(page)).toHaveCount(0);
  await page.mouse.up();

  const below = await onLifeline(page, 'I', (await lineOf(page, '次')) + 8);
  await pull(page, top, below);
  await expect(pulledBar(page)).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(pulledBar(page)).toHaveCount(0);
  await page.mouse.up();
  expect(await source(page)).toBe(written);
  await expect(page.getByRole('status')).toHaveText('');

  await pull(page, top, below);
  await page.mouse.up();
  await expect(page.getByRole('status')).toContainText('別の活性と、途中で重なって');
  expect(await source(page)).toBe(written);
});
