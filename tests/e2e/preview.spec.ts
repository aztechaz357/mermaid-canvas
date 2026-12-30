import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { edges, node, source, write } from './helpers.ts';

const SOURCE = 'flowchart TD\n  P[甲] --> Q[乙]\n  subgraph S [枠]\n    Q\n  end';
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Mermaid での見え方' });
const picture = (page: Page) => dialog(page).getByRole('img');
const openPreview = (page: Page) => page.getByRole('button', { name: 'Mermaid で確認' }).click();

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, SOURCE);
  await expect(edges(page)).toHaveCount(1);
});

// @verifies SPEC-EXPORT-004
test('ST-PREVIEW-01 本物の Mermaid で描いた図を見て、閉じられる', async ({ page }) => {
  await openPreview(page);
  await expect(picture(page)).toBeVisible();
  const size = () =>
    picture(page).evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]);
  await expect.poll(async () => Math.min(...(await size()))).toBeGreaterThan(50);
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await openPreview(page);
  await dialog(page).getByRole('button', { name: '閉じる' }).click();
  await expect(dialog(page)).toHaveCount(0);
});

// @verifies SPEC-EXPORT-005
test('ST-PREVIEW-02 入力した直後の本文で描き、SVG と PNG に書き出す', async ({ page }) => {
  await write(page, `${SOURCE}\n  Q --> 追加`);
  await openPreview(page);
  await expect(picture(page)).toBeVisible();
  const save = async (format: string) => {
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      dialog(page)
        .getByRole('button', { name: `Mermaid の ${format} を書き出す` })
        .click(),
    ]);
    return { name: file.suggestedFilename(), data: await readFile(await file.path()) };
  };
  const svg = await save('SVG');
  expect(svg.name).toBe('diagram-mermaid.svg');
  expect(svg.data.toString('utf8')).toContain('追加');
  const png = await save('PNG');
  expect(png.name).toBe('diagram-mermaid.png');
  expect(png.data.subarray(1, 4).toString()).toBe('PNG');
});

// @verifies SPEC-EXPORT-006
test('ST-PREVIEW-03 動かした位置が反映されないことを知らせる', async ({ page }) => {
  await write(page, `${SOURCE}\n  P@{ x: 700, y: 700 }`);
  await openPreview(page);
  await expect(dialog(page)).toContainText('動かした位置は反映されず');
});

// @verifies SPEC-EXPORT-007
test('ST-PREVIEW-04 本文に誤りがあれば、理由が出て開かない', async ({ page }) => {
  await write(page, `${SOURCE}\n  Z[`);
  await openPreview(page);
  await expect(page.getByRole('status')).toContainText('先に本文の誤り');
  await expect(dialog(page)).toHaveCount(0);
});

// @verifies SPEC-EXPORT-008
test('ST-PREVIEW-05 開いている間のキーは、後ろの図に効かない', async ({ page }) => {
  await node(page, 'P').click();
  await openPreview(page);
  await expect(picture(page)).toBeVisible();
  await page.keyboard.press('Delete');
  await page.keyboard.press('ControlOrMeta+Z');
  expect(await source(page)).toBe(SOURCE);
});

// @verifies SPEC-EXPORT-011
test('ST-PREVIEW-06 確認画面は白黒とグレーで描き、本文で指定した色を残す', async ({ page }) => {
  const colors = async () => {
    await openPreview(page);
    await expect(picture(page)).toBeVisible();
    return picture(page).evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('画像を読み取れません');
      ctx.drawImage(img, 0, 0);
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const result = new Set<string>();
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b, a] = data.subarray(i, i + 4);
        if (a === 255 && (r !== g || g !== b)) result.add(`${r},${g},${b}`);
      }
      return [...result];
    });
  };
  expect(await colors()).toEqual([]);
  await page.keyboard.press('Escape');
  const styled = `${SOURCE}\n  style P fill:#ff0000`;
  await write(page, styled);
  expect(await colors()).toContain('255,0,0');
  expect(await source(page)).toBe(styled);
});
