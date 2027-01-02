import { expect, type Page, test } from '@playwright/test';
import { node, sampleGone, settled } from './helpers.ts';

const JAPANESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;
const editor = (page: Page) => page.getByRole('textbox', { name: 'Mermaid source' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const status = (page: Page) => page.getByRole('status');

async function write(page: Page, source: string) {
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText(source);
}

/** 見える文字と、読み上げや吹き出しの文字。 */
const wordsOf = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('*')]
      .flatMap((e) => [
        ...['aria-label', 'title', 'alt'].map((name) => e.getAttribute(name) ?? ''),
        ...[...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent ?? ''),
      ])
      .join('\n'),
  );

test.describe('英語のブラウザ', () => {
  test.use({ locale: 'en-US' });
  test.beforeEach(({ page }) => page.goto('/'));

  // @verifies SPEC-LANG-001 SPEC-LANG-002
  test('ST-LANG-01 はじめの図も、どの種類の図のボタンも英語で出る', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.react-flow__node').first()).toBeVisible();
    expect(await wordsOf(page)).not.toMatch(JAPANESE);

    for (const [source, id, add] of [
      ['flowchart TD\n  A@{ x: 1, y: 1 } --> B', 'A', 'Add a cylinder node'],
      ['stateDiagram-v2\n  A --> B', 'A', 'Add a state'],
      ['sequenceDiagram\n  A->>B: x', 'A', 'Add a participant'],
    ] as const) {
      await write(page, source);
      // フローチャートのボタンは見本の図でも出ているので、それだけでは入れ替わりが分からない
      await sampleGone(page);
      await expect(button(page, add)).toBeVisible();
      await settled(node(page, id));
      await node(page, id).click();
      await expect(button(page, 'Delete')).toBeVisible();
      expect(await wordsOf(page)).not.toMatch(JAPANESE);
    }
    await button(page, 'Preview in Mermaid').click();
    await expect(page.getByRole('dialog', { name: 'How Mermaid draws it' })).toBeVisible();
    expect(await wordsOf(page)).not.toMatch(JAPANESE);
  });

  // @verifies SPEC-LANG-001
  test('ST-LANG-02 断る理由と、本文に足す文字も英語になる', async ({ page }) => {
    await write(page, 'flowchart TD\n  A --x B');
    await expect(status(page)).toContainText('shown as dashed arrows');
    await write(page, 'stateDiagram-v2\n  [*] --> A');
    await page.locator('.react-flow__node[data-id="root_start"]').dblclick();
    await expect(status(page)).toContainText('cannot have text');
    await write(page, 'sequenceDiagram\n  A->>B: x');
    // 前の図にも A がある。前の図にしかない開始の印が消えるまで待つ
    await expect(node(page, 'root_start')).toHaveCount(0);
    await settled(node(page, 'A'));
    await node(page, 'A').click();
    await button(page, 'Message to self').click();
    await expect(page.locator('.cm-content')).toContainText('A->>A: New message');
    await write(page, 'flowchart TD\n  A[');
    await expect(status(page)).toContainText('Line 2:');
    expect(await status(page).textContent()).not.toMatch(JAPANESE);
  });
});

// @verifies SPEC-LANG-001
test('ST-LANG-03 日本語のブラウザでは、日本語で出る', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
  await expect(button(page, '保存')).toBeVisible();
  await expect(page.locator('.cm-content')).toContainText('開始');
});
