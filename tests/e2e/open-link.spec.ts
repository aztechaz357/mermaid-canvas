import { expect, type Page, test } from '@playwright/test';
import { node, sampleGone, settled, source, write } from './helpers.ts';

const MINDMAP = 'mindmap\n  Root\n    A\n    ["https://example.com/a?tab=repositories"]';
const mark = (page: Page, url: string) =>
  page.getByRole('link', { name: `${url} を開く`, exact: true });

test.beforeEach(async ({ page, context }) => {
  // 外のサイトにはつながない
  await context.route('https://example.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>行き先</title>' }),
  );
  await page.goto('/');
});

// @verifies SPEC-VIEW-050 SPEC-VIEW-051
test('ST-URL-01 枝に書いた URL の印を押すと、別のタブで開き、選択も本文も変わらない', async ({
  page,
}) => {
  await write(page, MINDMAP);
  const link = mark(page, 'https://example.com/a?tab=repositories');
  await expect(link).toHaveCount(1);
  await settled(link);
  const opened = page.waitForEvent('popup');
  await link.click();
  await expect(await opened).toHaveURL('https://example.com/a?tab=repositories');
  await expect(page.locator('.react-flow .selected')).toHaveCount(0);
  await link.dblclick();
  await expect(page.locator('.react-flow textarea')).toHaveCount(0);
  expect(await source(page)).toBe(MINDMAP);
});

// @verifies SPEC-VIEW-050
test('ST-URL-02 ノードとメモに出し、URL のないものと、http と https のほかには出さない', async ({
  page,
}) => {
  await write(
    page,
    'flowchart TD\n  A["資料 https://example.com/a と https://example.com/b"] --> B["javascript:alert(1)"]\n  B --> C[丙]',
  );
  await expect(node(page, 'A').getByRole('link')).toHaveCount(2);
  await expect(mark(page, 'https://example.com/b')).toBeVisible();
  await expect(page.locator('.links')).toHaveCount(1);
  await write(page, 'sequenceDiagram\n  A->>B: 甲\n  Note over A: https://example.com/n');
  await expect(mark(page, 'https://example.com/n')).toBeVisible();
});

// @verifies SPEC-VIEW-051
test('ST-URL-03 URL の文字の所は、これまでどおり、押すと選び、ダブルクリックで書き換えられる', async ({
  page,
}) => {
  await write(page, 'flowchart TD\n  A["https://example.com/a"]');
  await sampleGone(page);
  await settled(node(page, 'A'));
  await node(page, 'A').click();
  await expect(node(page, 'A').locator('.selected')).toBeVisible();
  await node(page, 'A').dblclick();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('https://example.com/b');
  await page.keyboard.press('Enter');
  await expect(mark(page, 'https://example.com/b')).toBeVisible();
});
