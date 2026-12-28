import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { edges, node, source, write } from './helpers.ts';

const code = `requirementDiagram
  functionalRequirement "ログイン" {
    id: "1.1"
    text: "パスワードで入れる"
    risk: high
    verifymethod: test
  }
  %% 設計とテスト
  element auth {
    type: "design"
    docref: src/auth
  }
  element loginTest {
    type: "test"
  }
  auth - satisfies -> "ログイン"
  "ログイン" <- verifies - loginTest`;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const choice = (page: Page, name: string) => page.getByRole('combobox', { name, exact: true });
const rows = (page: Page, id: string) => node(page, id).locator('.class-rows text');
async function enter(page: Page, value: string) {
  const field = page.getByRole('textbox', { name: 'ラベル', exact: true });
  await field.fill(value);
  await field.press('Enter');
}
async function drag(page: Page, from: string, to: string) {
  await node(page, from).locator('.react-flow__handle-bottom.source').hover();
  const target = await node(page, to).boundingBox();
  if (!target) throw new Error(`${to} が見えない`);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
  await page.mouse.up();
}
/** 中心は項目の行なので、上の縁の近くを押す */
const pick = (page: Page, id: string) => node(page, id).click({ position: { x: 6, y: 6 } });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, code);
  await expect(node(page, 'loginTest')).toBeInViewport();
});

// @verifies SPEC-REQUIREMENT-001 SPEC-REQUIREMENT-002
test('ST-REQ-01 要求と要素の中身と、関係の種類と向きを表示する', async ({ page }) => {
  await expect(rows(page, 'ログイン')).toHaveText([
    '«Functional Requirement»',
    'ログイン',
    'ID: 1.1',
    'Text: パスワードで入れる',
    'Risk: High',
    'Verification: Test',
  ]);
  await expect(rows(page, 'auth')).toHaveText([
    '«Element»',
    'auth',
    'Type: design',
    'Doc Ref: src/auth',
  ]);
  const color = (id: string) =>
    node(page, id)
      .locator('.shape')
      .evaluate((e) => getComputedStyle(e).borderColor);
  expect(await color('auth')).toBe(await color('ログイン'));
  await expect(page.locator('.edge-label')).toHaveText(['«satisfies»', '«verifies»']);
  const design = await node(page, 'auth').boundingBox();
  const wanted = await node(page, 'ログイン').boundingBox();
  expect((design?.y ?? 0) + (design?.height ?? 0)).toBeLessThan(wanted?.y ?? 0);
});

// @verifies SPEC-REQUIREMENT-003 SPEC-REQUIREMENT-005 SPEC-REQUIREMENT-006
test('ST-REQ-02 要求と要素を足して名前を付け、つなぎ、種類と向きを変え、消して元に戻す', async ({
  page,
}) => {
  await button(page, '要求を足す').click();
  await enter(page, '応答の速さ');
  await expect.poll(() => source(page)).toBe(`${code}\n  requirement "応答の速さ" {\n  }`);
  await pick(page, '応答の速さ');
  await choice(page, '要求の種類').selectOption('performanceRequirement');
  await expect.poll(() => source(page)).toContain('\n  performanceRequirement "応答の速さ" {');
  const added = await source(page);
  await drag(page, 'auth', '応答の速さ');
  await expect.poll(() => source(page)).toBe(`${added}\n  auth - satisfies -> "応答の速さ"`);
  await expect(edges(page)).toHaveCount(3);
  await page.locator('.edge-label').last().click();
  await choice(page, '関係').selectOption('contains');
  await expect.poll(() => source(page)).toBe(`${added}\n  auth - contains -> "応答の速さ"`);
  await button(page, '向きを逆にする').click();
  await expect.poll(() => source(page)).toBe(`${added}\n  auth <- contains - "応答の速さ"`);
  await expect(choice(page, '関係')).toHaveValue('contains');
  await button(page, '削除').click();
  await expect.poll(() => source(page)).toBe(added);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => source(page)).toContain('auth <- contains - "応答の速さ"');
  await page.keyboard.press('ControlOrMeta+y');
  await expect.poll(() => source(page)).toBe(added);
});

// @verifies SPEC-REQUIREMENT-004 SPEC-REQUIREMENT-006
test('ST-REQ-03 項目を書き換え、足し、消す', async ({ page }) => {
  await rows(page, 'ログイン').nth(3).dblclick();
  await enter(page, '合言葉: "x"');
  let after = code.replace('パスワードで入れる', '合言葉: #quot;x#quot;');
  await expect.poll(() => source(page)).toBe(after);
  await expect(rows(page, 'ログイン').nth(3)).toHaveText('Text: 合言葉: "x"');
  await pick(page, 'ログイン');
  await choice(page, 'リスク').selectOption({ label: 'なし' });
  after = after.replace('    risk: high\n', '');
  await expect.poll(() => source(page)).toBe(after);
  await choice(page, '検証方法').selectOption('inspection');
  after = after.replace('verifymethod: test', 'verifymethod: inspection');
  await expect.poll(() => source(page)).toBe(after);
  await pick(page, 'loginTest');
  await button(page, '参照先').click();
  await enter(page, 'tests/login');
  after = after.replace('    type: "test"\n', '    type: "test"\n    docref: "tests/login"\n');
  await expect.poll(() => source(page)).toBe(after);
});

// @verifies SPEC-REQUIREMENT-003 SPEC-REQUIREMENT-006 SPEC-REQUIREMENT-007
test('ST-REQ-04 ぶつかる名前と、使われているものの削除を、行を示して断る', async ({ page }) => {
  const styled = `${code}\n  style auth fill:#f00`;
  await write(page, styled);
  await expect(node(page, 'auth').locator('.shape')).toHaveCSS(
    'background-color',
    'rgb(255, 0, 0)',
  );
  await node(page, 'auth').dblclick({ position: { x: 6, y: 6 } });
  await enter(page, 'loginTest');
  await expect(page.getByText('「loginTest」という名前は、13 行目で使われています')).toBeVisible();
  await pick(page, 'auth');
  await button(page, '削除').click();
  await expect(page.getByText('「auth」は、18 行目（style）でも使われています')).toBeVisible();
  expect(await source(page)).toBe(styled);
  // 名前を変えると、使っている所も変わる
  await node(page, 'auth').dblclick({ position: { x: 6, y: 6 } });
  await enter(page, '認証');
  await expect
    .poll(() => source(page))
    .toBe(
      styled
        .replace('element auth', 'element "認証"')
        .replace('auth - satisfies', '"認証" - satisfies')
        .replace('style auth', 'style "認証"'),
    );
  await expect(node(page, '認証')).toBeVisible();
  // 改名しても、選んだままになる
  await expect(button(page, '参照先')).toBeVisible();
});

// @verifies SPEC-REQUIREMENT-008
test('ST-REQ-05 要求図を SVG と PNG に書き出し、Mermaid で確認する', async ({ page }) => {
  const save = async (name: string) => {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      button(page, `${name} で書き出す`).click(),
    ]);
    return readFile(await download.path());
  };
  const svg = (await save('SVG')).toString('utf8');
  for (const part of ['«Functional Requirement»', 'Text: パスワードで入れる', '«verifies»'])
    expect(svg).toContain(part);
  expect((await save('PNG')).subarray(1, 4).toString()).toBe('PNG');
  await button(page, 'Mermaid で確認').click();
  await expect(page.getByRole('dialog').locator('img')).toBeVisible();
});
