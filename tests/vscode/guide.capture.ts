/** 使い方: `npm run images`。使い方の GIF を、本物の VS Code を動かして作り直す。ffmpeg が要る。 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { expect, showWhole, test } from './fixtures.ts';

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

/** 空の面に付箋を書き散らし、枠で分けて、構造のあるテキストとして保存する様子 */
const BRAINSTORM_GUIDES = [
  {
    displayLanguage: 'en',
    file: 'brainstorm.gif',
    command: 'New Brainstorming Board',
    wrap: 'Wrap in a frame',
    notes: [
      'Search is slow',
      'Dark theme',
      'Text is too small',
      'Share as image',
      'Too many alerts',
    ],
    titles: ['Problems', 'Wishes'],
    captions: [
      'Open a blank board from the Command Palette',
      'Double-click anywhere and write what comes to mind',
      'Shift+drag to select notes, then wrap them in a frame',
      'Drag a note to another frame to sort it again',
      'Press Ctrl+S, and it is a structured text file',
    ],
  },
  {
    displayLanguage: 'ja',
    file: 'brainstorm.ja.gif',
    command: '新しいブレストの面',
    wrap: '枠で囲む',
    notes: ['検索が遅い', '暗い配色がほしい', '文字が小さい', '画像で共有したい', '通知が多すぎる'],
    titles: ['不満', '要望'],
    captions: [
      'コマンドパレットから、空の面を開く',
      'ダブルクリックして、思いつくまま書く',
      'Shift を押しながら引いて選び、枠で囲む',
      '別の枠へ引いて、仕分け直す',
      'Ctrl+S で保存すると、構造のあるテキストになる',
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
async function addOverlay(page: Page, left = '25%') {
  await page.evaluate((captionLeft) => {
    const caption = document.createElement('div');
    caption.id = 'guide-caption';
    Object.assign(caption.style, {
      position: 'fixed',
      // 左のコードの下に出し、図と操作の欄を隠さない
      left: captionLeft,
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
  }, left);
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

/** 操作の間の画面を GIF にする。`speed` が 1 なら、かかった時間のとおりに再生する。 */
async function record(page: Page, dir: string, file: string, act: () => Promise<void>, speed = 1) {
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
    `duration ${(((frames[i + 1]?.at ?? end) - at) / 1000 / speed).toFixed(3)}`,
  ]);
  // concat は最後の 1 枚の長さを無視するので、最後の 1 枚をもう一度並べ、全体の長さで切る。
  // そうしないと、操作を終えた画面がすぐに消えて、先頭に戻ってしまう
  const last = frames.at(-1);
  if (last) list.push(entry(last.path));
  const length = ((end - (frames[0]?.at ?? end)) / 1000 / speed).toFixed(3);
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
      await showWhole(diagram);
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

/** 付箋を書く場所。図の幅と高さに対する割合。左の 2 つと右の 3 つを、後でまとめて選ぶ */
const NOTE_SPOTS = [
  { x: 0.2, y: 0.32 },
  { x: 0.62, y: 0.28 },
  { x: 0.27, y: 0.58 },
  { x: 0.8, y: 0.46 },
  { x: 0.6, y: 0.64 },
];

for (const guide of BRAINSTORM_GUIDES) {
  test.describe(`ブレスト ${guide.displayLanguage}`, () => {
    test.use({
      content: 'flowchart TD\n',
      displayLanguage: guide.displayLanguage,
      settings: { ...LOOK, 'canvextMermaid.openAutomatically': false },
    });
    test(`使い方 ${guide.file}`, async ({ vscode }, { outputDir }) => {
      test.setTimeout(120_000);
      const { page, diagram, read } = vscode;
      const note = (label = '') => diagram.locator('.react-flow__node', { hasText: label }).last();
      const input = page.locator('.quick-input-widget input[type="text"]');
      const command = page.locator('.quick-input-widget .monaco-list-row', {
        hasText: guide.command,
      });
      const [opening = '', writing = '', wrapping = '', sorting = '', saving = ''] = guide.captions;
      const [slow, dark, small, share, alerts] = guide.notes;

      // 拡張機能のコマンドが載るまで待ってから、何も開いていない画面で始める
      await expect(page.locator('.editor-group-container .view-lines')).toBeVisible({
        timeout: 30_000,
      });
      await expect(async () => {
        await page.keyboard.press('Escape');
        await page.keyboard.press('F1');
        await input.fill(`>${guide.command}`, { timeout: 2_000 });
        await expect(command.first()).toBeVisible({ timeout: 2_000 });
      }).toPass({ timeout: 30_000 });
      await page.keyboard.press('Escape');
      await page.keyboard.press('Control+B');
      await page.keyboard.press('Control+F4');
      await expect(page.locator('.tab')).toHaveCount(0);
      await page.waitForTimeout(500);
      await addOverlay(page, '50%');
      const start = await centerOf(page.locator('.part.editor'));
      const move = pointer(page, start);
      await move({ x: start.x, y: start.y + 60 });

      const select = async (labels: readonly (string | undefined)[]) => {
        const boxes = await Promise.all(labels.map((label) => note(label).boundingBox()));
        const seen = boxes.filter((box) => box !== null);
        await move({
          x: Math.min(...seen.map((b) => b.x)) - 16,
          y: Math.min(...seen.map((b) => b.y)) - 16,
        });
        await page.keyboard.down('Shift');
        await page.mouse.down();
        await move({
          x: Math.max(...seen.map((b) => b.x + b.width)) + 12,
          y: Math.max(...seen.map((b) => b.y + b.height)) + 12,
        });
        await page.mouse.up();
        await page.keyboard.up('Shift');
        await expect(diagram.locator('.react-flow__node.selected')).toHaveCount(labels.length);
        await page.waitForTimeout(500);
      };
      const wrap = async (labels: readonly (string | undefined)[], title = '') => {
        await select(labels);
        const button = diagram.getByRole('button', { name: guide.wrap, exact: true });
        await move(await centerOf(button));
        await page.waitForTimeout(300);
        await button.click();
        await expect(diagram.locator('textarea')).toBeFocused();
        await page.waitForTimeout(400);
        await page.keyboard.press('Control+A');
        await page.keyboard.type(title, { delay: 80 });
        await page.keyboard.press('Enter');
        await expect(diagram.getByText(title, { exact: true }).first()).toBeVisible();
        await page.waitForTimeout(900);
      };

      await record(
        page,
        outputDir,
        guide.file,
        async () => {
          await say(page, opening);
          await page.waitForTimeout(900);
          await page.keyboard.press('F1');
          await expect(input).toBeFocused();
          await page.keyboard.type(guide.command, { delay: 50 });
          await expect(command.first()).toBeVisible();
          await page.waitForTimeout(900);
          await page.keyboard.press('Enter');
          const pane = diagram.locator('.react-flow__pane');
          await expect(pane).toBeVisible({ timeout: 30_000 });
          await page.waitForTimeout(1000);

          await say(page, writing);
          const area = await pane.boundingBox();
          if (!area) throw new Error('図が見えない');
          for (const [i, label] of guide.notes.entries()) {
            const spot = NOTE_SPOTS[i] ?? { x: 0.5, y: 0.5 };
            const at = { x: area.x + area.width * spot.x, y: area.y + area.height * spot.y };
            await move(at);
            await page.mouse.dblclick(at.x, at.y);
            await expect(diagram.locator('.draft-note textarea')).toBeFocused();
            await page.keyboard.type(label, { delay: 55 });
            await page.keyboard.press('Enter');
            await expect(note(label)).toBeVisible();
            await page.waitForTimeout(250);
          }
          await page.waitForTimeout(900);

          await say(page, wrapping);
          await wrap([slow, small], guide.titles[0]);
          await wrap([dark, share, alerts], guide.titles[1]);
          await page.waitForTimeout(500);

          await say(page, sorting);
          await move(await centerOf(note(alerts)));
          await page.mouse.down();
          const above = await centerOf(note(slow));
          const below = await centerOf(note(small));
          await move({ x: (above.x + below.x) / 2, y: (above.y + below.y) / 2 });
          await expect(diagram.locator('.react-flow__node-frame.landing')).toHaveCount(1);
          await page.waitForTimeout(500);
          await page.mouse.up();
          await page.waitForTimeout(1500);

          await say(page, saving);
          // 保存先を選ぶ画面には、撮った人のフォルダの名前が出るので、見せない
          await page.addStyleTag({ content: '.quick-input-widget { opacity: 0 !important; }' });
          await page.keyboard.press('Control+S');
          await expect(input).toHaveValue(/[\\/]work[\\/][^\\/]+\.mmd$/);
          await input.fill((await input.inputValue()).replace(/[^\\/]*$/, 'ideas.mmd'));
          await input.press('Enter');
          await expect(page.locator('.editor-group-container')).toHaveCount(2);
          await expect(page.locator('.view-lines').first()).toContainText('subgraph');
          await expect(note(alerts)).toBeVisible();
          // 枠が subgraph として残ったテキストを、じっくり見せる
          await page.waitForTimeout(7000);
        },
        1.4,
      );
      expect(read('ideas.mmd')?.toString('utf8')).toContain(`[${guide.titles[0]}]`);
    });
  });
}
