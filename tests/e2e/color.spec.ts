import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { node, source, write } from './helpers.ts';

const code = `flowchart LR
  A[四角]:::hot --> B(角丸) --> C{ひし形}
  D((丸)) --> E[(円柱)]
  subgraph S[倉庫]
    F([ほか])
  end
  classDef default stroke:#010203
  classDef hot fill:#ff0000,color:#ffff00
  classDef cold fill:#0000ff
  class A,C,D,E,F cold
  style B fill:#ffeecc,stroke:#0a0b0c,color:#112233
  style E fill:#00ff00
  style S fill:#222222,stroke:#00ffff`;

const css = (target: Locator, name: string) =>
  target.evaluate((e, property) => getComputedStyle(e).getPropertyValue(property), name);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** 画面に出ている塗り・線・文字の色 */
async function look(page: Page, id: string) {
  const path = node(page, id).locator('.shape svg').locator('path, polygon');
  const box = node(page, id).locator('.shape');
  const isPath = (await path.count()) > 0;
  return [
    await css(isPath ? path : box, isPath ? 'fill' : 'background-color'),
    await css(isPath ? path : box, isPath ? 'stroke' : 'border-top-color'),
    await css(box.locator('span'), 'color'),
  ];
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await write(page, code);
  await expect(node(page, 'F')).toHaveText('ほか');
});

// @verifies SPEC-VIEW-026
test('ST-COLOR-01 クラスと個別に指定した色が、どの形と枠にも出て、本文は変わらない', async ({
  page,
}) => {
  const [blue, line, white] = ['rgb(0, 0, 255)', 'rgb(1, 2, 3)', 'rgb(255, 255, 255)'];
  // A は hot の文字の色を保ち、後に書いた cold で塗りが変わる
  expect(await look(page, 'A')).toEqual([blue, line, 'rgb(255, 255, 0)']);
  expect(await look(page, 'B')).toEqual([
    'rgb(255, 238, 204)',
    'rgb(10, 11, 12)',
    'rgb(17, 34, 51)',
  ]);
  for (const id of ['C', 'D', 'F']) expect(await look(page, id), id).toEqual([blue, line, white]);
  expect((await look(page, 'E')).slice(0, 2)).toEqual(['rgb(0, 255, 0)', line]);
  const frame = node(page, 'S').locator('svg.frame');
  expect(await css(frame.locator('rect').first(), 'fill')).toBe('rgb(34, 34, 34)');
  expect(await css(frame.locator('rect').first(), 'stroke')).toBe('rgb(0, 255, 255)');
  expect(await css(frame.locator('text'), 'fill')).toBe(white);
  expect(await source(page)).toBe(code);
});

// @verifies SPEC-VIEW-026
test('ST-COLOR-02 色を付けたノードと枠でも選んだことが分かり、形と名前を変えても色が残る', async ({
  page,
}) => {
  const selected = 'rgb(224, 122, 31)';
  await node(page, 'A').click();
  expect(await css(node(page, 'A').locator('.shape'), 'outline-color')).toBe(selected);
  await button(page, 'ひし形').click();
  await expect.poll(() => source(page)).toBe(code.replace('A[四角]', 'A{四角}'));
  expect(await look(page, 'A')).toEqual(['rgb(0, 0, 255)', 'rgb(1, 2, 3)', 'rgb(255, 255, 0)']);
  await node(page, 'A').dblclick();
  const field = node(page, 'A').getByRole('textbox');
  // 白い入力欄に、明るい文字の色を使わない
  expect(await css(field, 'color')).toBe('rgb(31, 36, 48)');
  await field.fill('新しい');
  await field.press('Enter');
  await expect(node(page, 'A')).toHaveText('新しい');
  expect((await look(page, 'A'))[2]).toBe('rgb(255, 255, 0)');
  await page.locator('.react-flow__node-caption').click();
  await expect(node(page, 'S').locator('svg.frame')).toHaveClass(/selected/);
  expect(await css(node(page, 'S').locator('rect').first(), 'stroke')).toBe(selected);
});

// @verifies SPEC-VIEW-026
test('ST-COLOR-03 SVG と PNG にも、画面と同じ色で書き出す', async ({ page }) => {
  const save = async (name: string) => {
    const download = page.waitForEvent('download');
    await button(page, `${name} で書き出す`).click();
    return readFile(await (await download).path());
  };
  const svg = (await save('SVG')).toString();
  expect(svg.match(/fill="#0000ff" stroke="#010203"/g)).toHaveLength(4);
  for (const paint of [
    '"#ffeecc" stroke="#0a0b0c"',
    '"#00ff00" stroke="#010203"',
    '"#222222" stroke="#00ffff"',
  ])
    expect(svg).toContain(`fill=${paint}`);
  const png = (await save('PNG')).toString('base64');
  const colors = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [image.width, image.height];
    const context = canvas.getContext('2d');
    context?.drawImage(image, 0, 0);
    const pixels = context?.getImageData(0, 0, image.width, image.height).data ?? [];
    const found = new Set<string>();
    for (let i = 0; i < pixels.length; i += 4)
      found.add(`${pixels[i]},${pixels[i + 1]},${pixels[i + 2]}`);
    return [...found];
  }, png);
  for (const color of ['0,0,255', '255,238,204', '0,255,0', '34,34,34', '0,255,255', '1,2,3'])
    expect(colors).toContain(color);
});

// @verifies SPEC-VIEW-027
test('ST-COLOR-04 色として使えない値と、色のほかの指定を知らせ、外部を読みに行かない', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await write(page, 'flowchart LR\n  A[甲]\n  style A fill:nocolor,stroke-width:4px,stroke:red');
  await expect(
    page.getByText('色として使えない指定は、図に出ません: fill:nocolor', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('塗り・線・文字の色のほかの指定は、図に出ません: stroke-width', { exact: true }),
  ).toBeVisible();
  expect((await look(page, 'A')).slice(0, 2)).toEqual(['rgb(240, 241, 254)', 'rgb(255, 0, 0)']);
  const outside = 'flowchart LR\n  A[甲]\n  style A fill:url(https://example.com/a.svg)';
  await write(page, outside);
  await expect(page.getByText(/^3 行目: /).first()).toBeVisible();
  expect(await source(page)).toBe(outside);
  expect(requests.filter((url) => url.includes('example.com'))).toEqual([]);
});

// @verifies SPEC-VIEW-052
test('ST-COLOR-05 色を指定しない箱は同じ標準の色で、指定した箱だけ色が変わる', async ({ page }) => {
  const standard = ['rgb(240, 241, 254)', 'rgb(106, 111, 220)'];
  const box = async (id: string) => {
    const shape = node(page, id).locator('.shape');
    return [await css(shape, 'background-color'), await css(shape, 'border-top-color')];
  };
  const kinds = [
    ['classDiagram', 'class A', 'class B', 'class C'],
    ['erDiagram', 'A', 'B', 'C'],
    ['stateDiagram-v2', 'A', 'B', 'C'],
    ['requirementDiagram', 'requirement A {\n}', 'element B {\n}', 'element C {\n}'],
  ];
  for (const [header, ...boxes] of kinds) {
    const plain = [header, ...boxes].join('\n');
    await write(page, plain);
    await expect(page.locator('.react-flow__node .shape')).toHaveCount(3);
    for (const id of ['A', 'B', 'C']) await expect.poll(() => box(id), header).toEqual(standard);
    await write(page, `${plain}\nstyle C fill:#112233,stroke:#445566`);
    await expect.poll(() => box('C'), header).toEqual(['rgb(17, 34, 51)', 'rgb(68, 85, 102)']);
    expect(
      await css(
        node(page, 'C').locator('text, span').first(),
        header === 'stateDiagram-v2' ? 'color' : 'fill',
      ),
    ).toBe('rgb(255, 255, 255)');
    for (const id of ['A', 'B']) expect(await box(id), header).toEqual(standard);
  }
});
