import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { edges, editor, node, source, write } from './helpers.ts';

const SOURCE =
  'flowchart TD\n  P["甲 <1> & 2"] -->|"はい<br/>次へ"| Q{乙}\n  Q --> R(丙)\n  P@{ x: 100, y: 50 }\n  R@{ x: 700, y: 400 }';

async function download(page: Page, name: 'SVG' | 'PNG') {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: `${name} で書き出す` }).click(),
  ]);
  return { name: file.suggestedFilename(), data: await readFile(await file.path()) };
}

/** 書き出した SVG を単独で開き、XML としての誤りと文字を調べる。 */
async function inspect(page: Page, data: Buffer) {
  return page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    return {
      error: doc.querySelector('parsererror')?.textContent ?? null,
      texts: [...doc.querySelectorAll('tspan')].map((t) => t.textContent),
      width: Number(doc.documentElement.getAttribute('width')),
      height: Number(doc.documentElement.getAttribute('height')),
    };
  }, data.toString('utf8'));
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, SOURCE);
  await expect(edges(page)).toHaveCount(2);
});

// @verifies SPEC-EXPORT-001
test('ST-EXPORT-01 見えている配置のまま、SVG に書き出す', async ({ page }) => {
  const { name, data } = await download(page, 'SVG');
  expect(name).toBe('diagram.svg');
  const svg = await inspect(page, data);
  expect(svg.error).toBeNull();
  expect([...svg.texts].sort()).toEqual(['甲 <1> & 2', '乙', '丙', 'はい', '次へ'].sort());
  // 左上の P から右下の R まで。自動配置なら、幅はずっと狭い
  expect(svg.width).toBeGreaterThan(600 + 32);
  expect(svg.height).toBeGreaterThan(350 + 32);
  expect(data.toString('utf8')).not.toMatch(/foreignObject|href=/);
  expect(await source(page)).toBe(SOURCE);
});

// @verifies SPEC-EXPORT-002
test('ST-EXPORT-02 PNG は、SVG の 2 倍の細かさで書き出す', async ({ page }) => {
  const svg = await inspect(page, (await download(page, 'SVG')).data);
  const { name, data } = await download(page, 'PNG');
  expect(name).toBe('diagram.png');
  expect(data.subarray(1, 4).toString()).toBe('PNG');
  expect([data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual([svg.width * 2, svg.height * 2]);
});

// @verifies SPEC-SEQ-014 SPEC-EXPORT-001
test('ST-EXPORT-08 参加者の箱と活性の帯の色を SVG と PNG に書き出す', async ({ page }) => {
  await write(page, 'sequenceDiagram\nA->>+B: Hello\nB-->>-A: Hi');
  await expect(page.locator('.lifelines > rect')).toHaveCount(1);
  const svg = (await download(page, 'SVG')).data.toString('utf8');
  const png = (await download(page, 'PNG')).data.toString('base64');
  const colors = await page.evaluate(
    async ({ svg, png }) => {
      const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
      const view = doc.querySelector('svg')?.viewBox.baseVal;
      if (!view) throw new Error('SVG がない');
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d');
      context?.drawImage(image, 0, 0);
      // 帯、左の箱、右の箱の順に、左上から 5 px 内側を読む。
      return Array.from(doc.querySelectorAll<SVGRectElement>('rect[stroke]'), (rect) => {
        const x = (rect.x.baseVal.value - view.x + 5) * 2;
        const y = (rect.y.baseVal.value - view.y + 5) * 2;
        return [
          rect.getAttribute('fill'),
          [...(context?.getImageData(x, y, 1, 1).data.slice(0, 3) ?? [])],
        ];
      });
    },
    { svg, png },
  );
  expect(colors).toEqual([
    ['#f0fdfa', [240, 253, 250]],
    ['#fdf4ff', [253, 244, 255]],
    ['#f0fdfa', [240, 253, 250]],
  ]);
});

// @verifies SPEC-EXPORT-001 SPEC-VIEW-015
test('ST-EXPORT-07 円柱のふたの中も、同じ色で塗る', async ({ page }) => {
  await write(page, 'flowchart TD\n  D[(台帳)]');
  await expect(node(page, 'P')).toHaveCount(0);
  const { data } = await download(page, 'PNG');
  const colors = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    context?.drawImage(image, 0, 0);
    // 余白 16 px の内側で、上のふたの真ん中から、その少し下まで（2 倍の細かさ）
    return [18.5, 20, 24, 26.5].map((y) => [
      ...(context?.getImageData(image.width / 2, y * 2, 1, 1).data.slice(0, 3) ?? []),
    ]);
  }, data.toString('base64'));
  for (const color of colors) expect(color).toEqual([0xf0, 0xf1, 0xfe]);
});

// @verifies SPEC-EXPORT-001
test('ST-EXPORT-03 拡大や選択をしても、同じ画像になる', async ({ page }) => {
  const before = await download(page, 'SVG');
  await page.getByRole('button', { name: 'Zoom In' }).click();
  await node(page, 'Q').click();
  const after = await download(page, 'SVG');
  expect(after.data.equals(before.data)).toBe(true);
});

// @verifies SPEC-EXPORT-001
test('ST-EXPORT-04 入力した直後でも、今の本文の図を書き出す', async ({ page }) => {
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.insertText('\n  R --> 追加');
  const { texts } = await inspect(page, (await download(page, 'SVG')).data);
  expect(texts).toContain('追加');
});

// @verifies SPEC-EXPORT-003
test('ST-EXPORT-05 書き出せないときは、理由が出る', async ({ page }) => {
  const button = page.getByRole('button', { name: 'SVG で書き出す' });
  await write(page, `${SOURCE}\n  Z[`);
  await button.click();
  await expect(page.getByRole('status')).toContainText('先に本文の誤り');
  await write(page, 'flowchart TD');
  await button.click();
  await expect(page.getByRole('status')).toContainText('図に何もない');
});

// @verifies SPEC-EXPORT-001
test('ST-EXPORT-06 矢印の文字の改行が、画面でも行に分かれる', async ({ page }) => {
  const lines = edges(page).nth(0).locator('tspan');
  await expect(lines).toHaveText(['はい', '次へ']);
  const [first, second] = [await lines.nth(0).boundingBox(), await lines.nth(1).boundingBox()];
  expect((second?.y ?? 0) - (first?.y ?? 0)).toBeGreaterThan(5);
});
