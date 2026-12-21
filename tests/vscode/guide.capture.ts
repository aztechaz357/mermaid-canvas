/** 使い方: `npm run images`。使い方の GIF を、本物の VS Code を動かして作り直す。ffmpeg が要る。 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';

type Point = { readonly x: number; readonly y: number };

const GUIDES = [
  {
    displayLanguage: 'en',
    file: 'guide.gif',
    button: 'Add a rectangle node',
    content:
      'flowchart TD\n  A[Receive order] --> B{In stock?}\n  B -->|Yes| C(Ship)\n  B -->|No| D(Reorder)\n',
    typed: 'C --> E[Done]',
    renamed: 'Ship today',
    captions: ['Edit the code, and the diagram follows', 'Edit the diagram, and the code follows'],
  },
  {
    displayLanguage: 'ja',
    file: 'guide.ja.gif',
    button: '四角のノードを足す',
    content:
      'flowchart TD\n  A[注文を受ける] --> B{在庫はある?}\n  B -->|はい| C(発送する)\n  B -->|いいえ| D(取り寄せる)\n',
    typed: 'C --> E[完了]',
    renamed: '今日中に発送',
    captions: ['コードを変えると、図が変わる', '図を変えると、コードが変わる'],
  },
];

const fence = '`'.repeat(3);

/** Markdown の中の図を編集する様子 */
const MARKDOWN_GUIDES = [
  {
    displayLanguage: 'en',
    file: 'markdown.gif',
    fileName: 'order.md',
    lens: 'Open in Diagram Editor',
    content: [
      '# Order flow',
      '',
      'An order is handled like this.',
      '',
      `${fence}mermaid`,
      'flowchart TD',
      '  A[Receive order] --> B{In stock?}',
      '  B -->|Yes| C(Ship)',
      '  B -->|No| D(Reorder)',
      fence,
      '',
      'Ask the warehouse if anything is unclear.',
      '',
    ].join('\n'),
    renamed: 'Ship today',
    captions: [
      'Click Open in Diagram Editor above a mermaid block',
      'Edit the diagram, and only that block changes',
    ],
  },
  {
    displayLanguage: 'ja',
    file: 'markdown.ja.gif',
    fileName: 'order.md',
    lens: '図エディタで開く',
    content: [
      '# 注文の流れ',
      '',
      '注文は、次のように扱う。',
      '',
      `${fence}mermaid`,
      'flowchart TD',
      '  A[注文を受ける] --> B{在庫はある?}',
      '  B -->|はい| C(発送する)',
      '  B -->|いいえ| D(取り寄せる)',
      fence,
      '',
      '分からないことは、倉庫に聞く。',
      '',
    ].join('\n'),
    renamed: '今日中に発送',
    captions: [
      'mermaid のブロックの上の「図エディタで開く」を押す',
      '図を変えると、そのブロックだけが変わる',
    ],
  },
];

const LOOK = {
  'workbench.colorTheme': 'Default Light Modern',
  'workbench.activityBar.location': 'hidden',
  'workbench.sideBar.location': 'right',
  'workbench.secondarySideBar.defaultVisibility': 'hidden',
  'chat.disableAIFeatures': true,
  'window.commandCenter': false,
  'editor.minimap.enabled': false,
  'editor.fontSize': 16,
};

/** 録画には入らない、説明の文とマウスの矢印を、画面に重ねて出す。 */
async function addOverlay(page: Page) {
  await page.evaluate(() => {
    const caption = document.createElement('div');
    caption.id = 'guide-caption';
    Object.assign(caption.style, {
      position: 'fixed',
      left: '50%',
      bottom: '44px',
      transform: 'translateX(-50%)',
      padding: '10px 24px',
      borderRadius: '8px',
      background: '#1f2240',
      color: '#fff',
      font: '600 20px "Segoe UI", "Yu Gothic UI", sans-serif',
      zIndex: '100000',
      pointerEvents: 'none',
    });
    const ns = 'http://www.w3.org/2000/svg';
    const cursor = document.createElementNS(ns, 'svg');
    cursor.id = 'guide-cursor';
    cursor.setAttribute('width', '24');
    cursor.setAttribute('height', '24');
    Object.assign(cursor.style, {
      position: 'fixed',
      left: '0',
      top: '0',
      zIndex: '100001',
      pointerEvents: 'none',
    });
    const arrow = document.createElementNS(ns, 'path');
    arrow.setAttribute('d', 'M2 2 L2 19 L6.5 15 L9.5 21.5 L12.5 20 L9.5 14 L15.5 14 Z');
    arrow.setAttribute('fill', '#111');
    arrow.setAttribute('stroke', '#fff');
    arrow.setAttribute('stroke-width', '1.5');
    cursor.append(arrow);
    document.body.append(caption, cursor);
  });
}

const say = (page: Page, text: string) =>
  page.evaluate((value) => {
    const caption = document.getElementById('guide-caption');
    if (caption) caption.textContent = value;
  }, text);

/** 見る人が追える速さで、マウスと矢印を動かす。 */
function pointer(page: Page, start: Point) {
  let now = start;
  return async (to: Point) => {
    const from = now;
    const steps = 14;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const ease = t * t * (3 - 2 * t);
      now = { x: from.x + (to.x - from.x) * ease, y: from.y + (to.y - from.y) * ease };
      await page.mouse.move(now.x, now.y);
      await page.evaluate(({ x, y }) => {
        const cursor = document.getElementById('guide-cursor');
        if (cursor) cursor.style.transform = `translate(${x - 2}px, ${y - 2}px)`;
      }, now);
      await page.waitForTimeout(30);
    }
  };
}

async function centerOf(target: Locator): Promise<Point> {
  const box = await target.boundingBox();
  if (!box) throw new Error('見えない場所は指せない');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** 操作の間の画面を、かかった時間のとおりに再生する GIF にする。 */
async function record(page: Page, dir: string, file: string, act: () => Promise<void>) {
  const clip = await page.locator('.part.editor').boundingBox();
  if (!clip) throw new Error('エディタが見えない');
  mkdirSync(dir, { recursive: true });
  // 1 枚ずつ `screenshot` で撮ると、その間のクリックが図に届かない。画面の更新を受け取る形にする
  const session = await page.context().newCDPSession(page);
  const frames: { path: string; at: number }[] = [];
  session.on('Page.screencastFrame', ({ data, sessionId }) => {
    const path = join(dir, `${String(frames.length).padStart(4, '0')}.png`);
    writeFileSync(path, Buffer.from(data, 'base64'));
    frames.push({ path, at: performance.now() });
    session.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await session.send('Page.startScreencast', { format: 'png' });
  await act();
  await session.send('Page.stopScreencast');
  const end = performance.now();
  const entry = (path: string) => `file '${path.replaceAll('\\', '/')}'`;
  const list = frames.flatMap(({ path, at }, i) => [
    entry(path),
    `duration ${(((frames[i + 1]?.at ?? end) - at) / 1000).toFixed(3)}`,
  ]);
  // concat は最後の 1 枚の長さを無視するので、最後の 1 枚をもう一度並べ、全体の長さで切る。
  // そうしないと、操作を終えた画面がすぐに消えて、先頭に戻ってしまう
  const last = frames.at(-1);
  if (last) list.push(entry(last.path));
  const length = ((end - (frames[0]?.at ?? end)) / 1000).toFixed(3);
  writeFileSync(join(dir, 'list.txt'), list.join('\n'));
  // 録画の大きさは、画面の拡大率によって変わるので、割合で切り抜く
  const full = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  const [w, h] = [clip.width / full.width, clip.height / full.height];
  const [x, y] = [clip.x / full.width, clip.y / full.height];
  const filter = [
    `crop=iw*${w}:ih*${h}:iw*${x}:ih*${y}`,
    'fps=10',
    'scale=960:-1:flags=lanczos',
    'split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
  ].join(',');
  const input = ['-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt')];
  const output = ['-vf', filter, '-t', length, `docs/images/${file}`];
  execFileSync('ffmpeg', ['-y', '-v', 'error', ...input, ...output]);
}

for (const guide of GUIDES) {
  test.describe(guide.displayLanguage, () => {
    test.use({ content: guide.content, displayLanguage: guide.displayLanguage, settings: LOOK });
    test(`使い方 ${guide.file}`, async ({ vscode }, { outputDir }) => {
      const { page, diagram } = vscode;
      const node = (id: string) => diagram.locator(`.react-flow__node[data-id="${id}"]`);
      const code = page.locator('.editor-group-container').first().locator('.view-lines');
      const [first = '', second = ''] = guide.captions;
      await vscode.waitForDiagram(guide.button);
      await page.keyboard.press('Control+B');
      await page.waitForTimeout(500);
      // 下に足すノードの場所を空けておく
      await diagram.locator('.react-flow__controls-fitview').click();
      await page.waitForTimeout(400);
      await diagram.locator('.react-flow__controls-zoomout').click();
      await code.click();
      await page.keyboard.press('Control+End');
      await page.waitForTimeout(800);
      await addOverlay(page);
      const start = await centerOf(code);
      const move = pointer(page, start);
      await move({ x: start.x, y: start.y + 60 });

      await record(page, outputDir, guide.file, async () => {
        await say(page, first);
        await page.waitForTimeout(1200);
        await page.keyboard.type(`  ${guide.typed}`, { delay: 90 });
        await expect(node('E')).toBeVisible();
        await page.waitForTimeout(1800);

        await say(page, second);
        await move(await centerOf(node('C')));
        await page.waitForTimeout(300);
        await node('C').dblclick();
        await expect(node('C').locator('textarea')).toBeFocused();
        await page.waitForTimeout(500);
        await page.keyboard.press('Control+A');
        await page.keyboard.type(guide.renamed, { delay: 90 });
        await page.keyboard.press('Enter');
        await expect(code).toContainText(guide.renamed.replaceAll(' ', '\u00a0'));
        await page.waitForTimeout(1500);

        await move(await centerOf(node('D')));
        const handle = node('D').locator('.react-flow__handle-bottom.source');
        await move(await centerOf(handle));
        await handle.hover();
        await page.waitForTimeout(300);
        await page.mouse.down();
        await move(await centerOf(node('E')));
        await page.waitForTimeout(300);
        await page.mouse.up();
        await expect(code).toContainText('D\u00a0-->\u00a0E');
        // つながった図を、じっくり見せる
        await page.waitForTimeout(4500);
      });
    });
  });
}

for (const guide of MARKDOWN_GUIDES) {
  test.describe(`Markdown ${guide.displayLanguage}`, () => {
    test.use({
      content: guide.content,
      fileName: guide.fileName,
      displayLanguage: guide.displayLanguage,
      settings: LOOK,
    });
    test(`使い方 ${guide.file}`, async ({ vscode }, { outputDir }) => {
      const { page, diagram } = vscode;
      const node = (id: string) => diagram.locator(`.react-flow__node[data-id="${id}"]`);
      const code = page.locator('.editor-group-container').first().locator('.view-lines');
      const lens = page.locator('.codelens-decoration a');
      const [first = '', second = ''] = guide.captions;
      await expect(lens).toHaveText([guide.lens], { timeout: 30_000 });
      await page.keyboard.press('Control+B');
      await page.waitForTimeout(800);
      await addOverlay(page);
      const start = await centerOf(code);
      const move = pointer(page, start);

      await record(page, outputDir, guide.file, async () => {
        await say(page, first);
        await page.waitForTimeout(1500);
        await move(await centerOf(lens));
        await page.waitForTimeout(400);
        await lens.click();
        await expect(node('C')).toBeVisible({ timeout: 30_000 });
        await page.waitForTimeout(1800);

        await say(page, second);
        await move(await centerOf(node('C')));
        await page.waitForTimeout(300);
        await node('C').dblclick();
        await expect(node('C').locator('textarea')).toBeFocused();
        await page.waitForTimeout(500);
        await page.keyboard.press('Control+A');
        await page.keyboard.type(guide.renamed, { delay: 90 });
        await page.keyboard.press('Enter');
        await expect(code).toContainText(guide.renamed.replaceAll(' ', '\u00a0'));
        await page.waitForTimeout(1500);

        await move(await centerOf(node('D')));
        const handle = node('D').locator('.react-flow__handle-bottom.source');
        await move(await centerOf(handle));
        await handle.hover();
        await page.waitForTimeout(300);
        await page.mouse.down();
        await move(await centerOf(node('C')));
        await page.waitForTimeout(300);
        await page.mouse.up();
        await expect(code).toContainText('D\u00a0-->\u00a0C');
        // 書き換わったブロックを、じっくり見せる
        await page.waitForTimeout(4500);
      });
    });
  });
}
