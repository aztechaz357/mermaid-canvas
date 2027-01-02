import { readFileSync } from 'node:fs';
import type { Locator } from '@playwright/test';
import { expect, test, type Workbench } from './fixtures.ts';

const node = ({ diagram }: Workbench, id: string) =>
  diagram.locator(`.react-flow__node[data-id="${id}"]`);
const code = ({ page }: Workbench) => page.locator('.monaco-editor .view-lines').first();

async function centerOf(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error('見えない');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * 名前の編集欄を開いて返す。遅いときは、図を描き直している間のダブルクリックが届かないことがある。
 * また拡張機能は、図を開いた最後にカーソルをコードへ戻すので、それが遅れると、開いた欄がすぐ閉じる。
 * 開いて入力を受け付けるまで、ダブルクリックをやり直す
 */
async function openField(vscode: Workbench, id: string) {
  const field = node(vscode, id).locator('textarea');
  await expect(async () => {
    if (!(await field.isVisible())) await node(vscode, id).dblclick();
    await expect(field).toBeFocused({ timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
  return field;
}

/**
 * 名前を変える。カーソルが途中でコードへ移っても文字がコードに入らないよう、今カーソルのある所ではなく、
 * 編集欄そのものに入れて確定する。欄が途中で閉じたときは、開き直す
 */
async function rename(vscode: Workbench, id: string, label: string, display = node(vscode, id)) {
  await expect(async () => {
    const field = await openField(vscode, id);
    await field.fill(label, { timeout: 2_000 });
    await field.press('Enter', { timeout: 2_000 });
    await expect(display).toHaveText(label, { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
}

/**
 * 図のボタンを押す。図の画面は入れ子の枠の中にあり、クリックがどこにも届かなくても、Playwright は成功とみなす。
 * 届かなかったときだけ押し直す。届いたのに何も起きないのは不具合なので、押し直さない
 */
async function press(button: Locator) {
  const clicks = await button.evaluateHandle((target) => {
    const seen = { count: 0 };
    const onClick = (event: Event) => {
      if (event.target instanceof Node && target.contains(event.target)) seen.count++;
    };
    window.addEventListener('click', onClick, { capture: true });
    return seen;
  });
  await expect(async () => {
    await button.click();
    expect(await clicks.evaluate(({ count }) => count), 'クリックが届いた回数').toBeGreaterThan(0);
  }).toPass({ timeout: 10_000 });
}

async function expectSaved(vscode: Workbench, content: string) {
  await expect(async () => {
    await vscode.page.keyboard.press('Control+S');
    await vscode.page.waitForTimeout(200);
    expect(vscode.saved()).toBe(content);
  }).toPass({ timeout: 10_000 });
}

/** コードのカーソルの所にあるとして、図で強調しているもの */
const pointed = ({ diagram }: Workbench) => diagram.locator('.pointed');

/** `text` のあるコードの行 */
const codeLine = ({ page }: Workbench, text: string) =>
  page.locator('.monaco-editor .view-line', { hasText: text }).first();

/** コードの側で強調している所の、行の文字。`alpha` は、テーマごとの色の濃さ */
const highlighted = ({ page }: Workbench, alpha = 0.4) =>
  page.evaluate((color) => {
    const editor = document.querySelector('.monaco-editor');
    const lines = [...(editor?.querySelectorAll('.view-line') ?? [])];
    return [...(editor?.querySelectorAll('.view-overlays .cdr') ?? [])]
      .filter((mark) => getComputedStyle(mark).backgroundColor === color)
      .map((mark) => {
        const { top, height } = mark.getBoundingClientRect();
        const line = lines.find((l) => {
          const box = l.getBoundingClientRect();
          return box.top <= top + height / 2 && top + height / 2 < box.bottom;
        });
        return (line?.textContent ?? '').replaceAll('\u00a0', ' ').trim();
      });
  }, `rgba(224, 122, 31, ${alpha})`);

// @verifies SPEC-VSC-013
test('ST-VSCODE-21 図のタブは、図エディタだと分かる名前になる', async ({ vscode }) => {
  await vscode.waitForDiagram();
  await expect(vscode.page.locator('.tab')).toHaveText([
    'sample.mmd',
    'Diagram Editor: sample.mmd',
  ]);
});

// @verifies SPEC-VIEW-018 SPEC-VIEW-019 SPEC-VIEW-020
test('ST-VSCODE-33 図の中の文字を Ctrl+F で探し、閉じてもファイルは変わらない', async ({
  vscode,
}) => {
  const { diagram, page, saved } = vscode;
  await vscode.waitForDiagram();
  const before = saved();
  const field = diagram.getByRole('searchbox', { name: 'Find in diagram' });
  // 拡張機能が、図を開いた最後にカーソルをコードへ戻すことがある
  await expect(async () => {
    await node(vscode, 'A').click();
    await page.keyboard.press('Control+F');
    await expect(field).toBeFocused({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  // VS Code にもキーが届くと、コードの検索欄が開いて、カーソルを奪う
  await page.waitForTimeout(500);
  await expect(page.locator('.find-widget.visible')).toHaveCount(0);
  await expect(field).toBeFocused();
  await field.fill('乙');
  await expect(diagram.locator('.find-count')).toHaveText('1 / 1');
  await expect(node(vscode, 'B')).toHaveClass(/found-current/);
  await field.press('Escape');
  await expect(diagram.locator('.found')).toHaveCount(0);
  // 保存していない印が付かない
  await expect(page.locator('.tab.dirty')).toHaveCount(0);
  expect(saved()).toBe(before);
});

// @verifies SPEC-VSC-001
test('ST-VSCODE-01 .mmd を開くと、コードの右に図が出て、入力の位置はコードに残る', async ({
  vscode,
}) => {
  const { page } = vscode;
  await vscode.waitForDiagram();
  await expect(node(vscode, 'A')).toHaveText('甲');
  await expect(node(vscode, 'B')).toHaveText('乙');
  await expect(page.locator('.editor-group-container')).toHaveCount(2);
  const left = await code(vscode).boundingBox();
  const right = await page.locator('iframe.webview').boundingBox();
  expect(left?.x).toBeLessThan(right?.x ?? 0);

  await page.keyboard.press('Control+End');
  await page.keyboard.insertText('  B --> C');
  await expect(node(vscode, 'C')).toBeVisible();
});

// @verifies SPEC-VSC-004 SPEC-VIEW-011
test('ST-VSCODE-02 コードを変えると図が変わり、誤りがある間は図が残る', async ({ vscode }) => {
  await vscode.waitForDiagram();
  await code(vscode).click();
  await vscode.page.keyboard.press('Control+End');
  await vscode.page.keyboard.insertText('  B --> C[丙]');
  await expect(node(vscode, 'C')).toHaveText('丙');
  await vscode.page.keyboard.insertText('\n  C --> [');
  await expect(vscode.diagram.getByRole('status')).toContainText('Line ');
  await expect(node(vscode, 'A')).toBeVisible();
});

// @verifies SPEC-VSC-005
test('ST-VSCODE-03 図で変えて Ctrl+S を押すと、そこだけが変わって保存される', async ({
  vscode,
}) => {
  await vscode.waitForDiagram();
  await rename(vscode, 'A', '開始');
  await expectSaved(vscode, 'flowchart TD\n  %% メモ\n  A[開始] --> B[乙]\n');
});

// @verifies SPEC-VSC-006
test('ST-VSCODE-04 図の操作を、図からも 1 回ずつ元に戻して、やり直せる', async ({ vscode }) => {
  await vscode.waitForDiagram();
  const original = vscode.saved();
  await rename(vscode, 'A', '一');
  await rename(vscode, 'B', '二');
  await vscode.page.keyboard.press('Control+Z');
  await expect(node(vscode, 'B')).toHaveText('乙');
  await expect(node(vscode, 'A')).toHaveText('一');
  await vscode.page.keyboard.press('Control+Z');
  await expect(node(vscode, 'A')).toHaveText('甲');
  await expectSaved(vscode, original);
  await vscode.page.keyboard.press('Control+Y');
  await expect(node(vscode, 'A')).toHaveText('一');
  await expect(node(vscode, 'B')).toHaveText('乙');
});

// @verifies SPEC-VSC-006
test('ST-VSCODE-52 キーが図に届いていれば、コードの列が使用中のままでも元に戻してやり直せる', async ({
  vscode,
}) => {
  const { page } = vscode;
  await vscode.waitForDiagram();
  const original = vscode.saved();
  await rename(vscode, 'A', '一');
  const groups = page.locator('.editor-group-container');
  /** まれに起きる、キーは図に届くのに、コードの列が使用中になっている状態にする */
  const activateCode = () =>
    expect(async () => {
      await node(vscode, 'A').click();
      await expect(groups.nth(1)).toHaveClass(/(^| )active( |$)/, { timeout: 1_000 });
      // 入力先がコードに移ってすぐ図に戻ると、VS Code は図に戻ったことに気付かない
      await page.evaluate(async () => {
        const wait = () => new Promise((resolve) => setTimeout(resolve, 1));
        const bar = document.querySelector('.editor-group-container > .title');
        bar?.dispatchEvent(new MouseEvent('mousedown', { button: 0 }));
        for (let n = 0; n < 100 && document.activeElement?.tagName === 'IFRAME'; n++) await wait();
        document.querySelector<HTMLIFrameElement>('iframe.webview')?.focus();
      });
      await page.waitForTimeout(500);
      await expect(groups.first()).toHaveClass(/(^| )active( |$)/, { timeout: 100 });
      expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('IFRAME');
    }).toPass({ timeout: 15_000 });
  await activateCode();
  await page.keyboard.press('Control+Z');
  await expect(node(vscode, 'A')).toHaveText('甲');
  await activateCode();
  await page.keyboard.press('Control+Y');
  await expect(node(vscode, 'A')).toHaveText('一');
  await activateCode();
  await page.keyboard.press('Control+Z');
  await expect(node(vscode, 'A')).toHaveText('甲');
  await expectSaved(vscode, original);
});

// @verifies SPEC-EDIT-025 SPEC-VSC-005
test('ST-VSCODE-64 ノードの上の端から引いてもつながり、コードに反映される', async ({ vscode }) => {
  const { page, diagram } = vscode;
  await vscode.waitForDiagram();
  await node(vscode, 'B').hover();
  const from = await centerOf(node(vscode, 'B').locator('.react-flow__handle-top.source'));
  const to = await centerOf(node(vscode, 'A'));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
  await expect(diagram.locator('.react-flow__edge')).toHaveCount(2);
  await expect(async () => {
    await page.keyboard.press('Control+S');
    await page.waitForTimeout(200);
    expect(vscode.saved()).toContain('\n  B --> A');
  }).toPass({ timeout: 10_000 });
});

// @verifies SPEC-VSC-005 SPEC-MOVE-001 SPEC-EDIT-010
test('ST-VSCODE-05 足す・つなぐ・動かす・消す操作が、コードに反映される', async ({ vscode }) => {
  const { page, diagram } = vscode;
  await vscode.waitForDiagram();
  await diagram.getByRole('button', { name: 'Add a rectangle node' }).click();
  await page.keyboard.insertText('丙');
  await page.keyboard.press('Enter');
  await expect(node(vscode, 'N1')).toHaveText('丙');

  await node(vscode, 'B').hover();
  const from = await centerOf(node(vscode, 'B').locator('.react-flow__handle-bottom.source'));
  const to = await centerOf(node(vscode, 'N1'));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
  await expect(diagram.locator('.react-flow__edge')).toHaveCount(2);

  const grip = await centerOf(node(vscode, 'N1'));
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  await page.mouse.move(grip.x + 40, grip.y + 30, { steps: 5 });
  await page.mouse.up();
  await expect(diagram.getByRole('button', { name: 'Reset layout' })).toBeVisible();

  await node(vscode, 'A').click();
  await page.keyboard.press('Delete');
  await expect(node(vscode, 'A')).toHaveCount(0);
  await expect(async () => {
    await page.keyboard.press('Control+S');
    await page.waitForTimeout(200);
    expect(vscode.saved()).toMatch(
      /^flowchart TD\n {2}%% メモ\n {2}B\[乙\]\n {2}N1\[丙\]\n {2}B --> N1\n {2}N1@\{ x: \d+, y: \d+ \}\n$/,
    );
  }).toPass({ timeout: 10_000 });
});

// @verifies SPEC-VSC-007
test('ST-VSCODE-06 文字を入れている途中の Ctrl+S で、その文字も保存される', async ({ vscode }) => {
  await vscode.waitForDiagram();
  // 欄が途中で閉じたときは、開き直してやり直す（rename と同じ理由）
  await expect(async () => {
    const field = await openField(vscode, 'A');
    await field.fill('途中', { timeout: 2_000 });
    await field.press('Control+S', { timeout: 2_000 });
    await expect
      .poll(vscode.saved, { timeout: 3_000 })
      .toBe('flowchart TD\n  %% メモ\n  A[途中] --> B[乙]\n');
  }).toPass({ timeout: 30_000 });
});

// @verifies SPEC-VSC-003
test('ST-VSCODE-07 図を閉じても勝手には開かず、ボタンで開き直すと今の本文の図が出る', async ({
  vscode,
}) => {
  const { page, diagram } = vscode;
  await vscode.waitForDiagram();
  await rename(vscode, 'A', '一');
  await page.keyboard.press('Control+S');
  await expect.poll(vscode.saved).toContain('A[一]');
  await page.getByRole('button', { name: 'Open Code to the Side' }).click();
  await expect(page.locator('.monaco-editor.focused')).toContainText('一');
  await expect(page.locator('.editor-group-container')).toHaveCount(2);

  await page
    .getByRole('tab', { name: /sample\.mmd/ })
    .last()
    .click({ button: 'middle' });
  await expect(page.locator('iframe.webview')).toHaveCount(0);
  await code(vscode).click();
  await page.getByRole('button', { name: 'Open Diagram Editor to the Side' }).click();
  await expect(node(vscode, 'A')).toHaveText('一');
  await expect(diagram.locator('.react-flow__node')).toHaveCount(2);
});

// @verifies SPEC-VSC-002
test('ST-VSCODE-09 図を操作した後に別のファイルを選んでも、左にコード、右にその図が出る', async ({
  vscode,
}) => {
  const { page } = vscode;
  await vscode.waitForDiagram();
  await node(vscode, 'A').click();
  await page.getByRole('treeitem', { name: 'other.mmd' }).click();
  await expect(code(vscode)).toContainText('Z');
  await expect(page.locator('.editor-group-container')).toHaveCount(2);
  // 隠れた図の画面も、しばらく残る
  const shown = page.locator('iframe.webview:visible').contentFrame().locator('iframe');
  await expect(shown.contentFrame().locator('.react-flow__node[data-id="Z"]')).toHaveText('別の図');
});

/** 左の列と右の列の、前に出ているタブ。 */
const fronts = ({ page }: Workbench) => page.locator('.editor-group-container .tab.active');
const codeTab = ({ page }: Workbench, name: string) =>
  page.locator('.editor-group-container').first().locator(`.tab[data-resource-name="${name}"]`);

// @verifies SPEC-VSC-002 SPEC-VSC-003
test('ST-VSCODE-22 コードのタブを切り替えると、図も付いてきて、閉じた図は開き直す', async ({
  vscode,
}) => {
  const { page } = vscode;
  await vscode.waitForDiagram();
  await page.getByRole('treeitem', { name: 'other.mmd' }).dblclick();
  await expect(fronts(vscode)).toHaveText(['other.mmd', 'Diagram Editor: other.mmd']);
  await codeTab(vscode, 'sample.mmd').click();
  await expect(fronts(vscode)).toHaveText(['sample.mmd', 'Diagram Editor: sample.mmd']);

  const diagrams = page.locator('.tab', { hasText: 'Diagram Editor' });
  await diagrams.last().click({ button: 'middle' });
  await expect(diagrams).toHaveCount(1);
  await diagrams.last().click({ button: 'middle' });
  // 閉じた直後は、勝手に開き直さない
  await page.waitForTimeout(1000);
  await expect(fronts(vscode)).toHaveText(['sample.mmd']);

  await codeTab(vscode, 'other.mmd').click();
  await expect(fronts(vscode)).toHaveText(['other.mmd', 'Diagram Editor: other.mmd']);
  await expect(page.locator('.editor-group-container').first()).toHaveClass(/(^| )active( |$)/);
});

// @verifies SPEC-VSC-002
test('ST-VSCODE-23 コードと図を同じ列に置いても、コードを見られる', async ({ vscode }) => {
  const { page } = vscode;
  await vscode.waitForDiagram();
  await code(vscode).click();
  await page.keyboard.press('F1');
  const input = page.locator('.quick-input-widget input[type="text"]');
  await input.fill('>Join All Editor Groups');
  await page.locator('.quick-input-widget .monaco-list-row').first().click();
  await expect(page.locator('.editor-group-container')).toHaveCount(1);
  await page.locator('.tab', { hasText: 'Diagram Editor' }).click();
  await page.locator('.tab', { hasText: /^sample/ }).click();
  await page.waitForTimeout(1000);
  await expect(fronts(vscode)).toHaveText(['sample.mmd']);
});

/**
 * 保存先を選ぶ画面の、名前の欄。画面を閉じても、欄は前の名前が入ったまま隠れて残る。
 * それを見て次の画面の準備ができたとみなすと、開く途中で書き換えることになり、1 つ上のフォルダに保存される
 */
const saveField = ({ page }: Workbench) =>
  page.locator('.quick-input-widget input[type="text"]:visible');

/** 保存先を選ぶ画面で、はじめに入っている名前のまま保存する。 */
async function saveImage(vscode: Workbench, button: string, name: string) {
  const { diagram, read } = vscode;
  await diagram.getByRole('button', { name: button }).click();
  const input = saveField(vscode);
  await expect(input).toHaveValue(new RegExp(`[\\\\/]work[\\\\/]${name}$`));
  expect(read(name)).toBeNull();
  await input.press('Enter');
  await expect.poll(() => read(name)?.length ?? 0).toBeGreaterThan(0);
  return read(name) ?? Buffer.alloc(0);
}

// @verifies SPEC-VSC-009
test('ST-VSCODE-11 入力した直後の図を、見えている配置のまま、選んだ場所に保存する', async ({
  vscode,
}) => {
  await vscode.waitForDiagram();
  const original = vscode.saved();
  await code(vscode).click();
  await vscode.page.keyboard.press('Control+End');
  await vscode.page.keyboard.insertText('  B --> C[丙]\n  C@{ x: 900, y: 700 }');
  await expect(node(vscode, 'C')).toHaveText('丙');
  const svg = (await saveImage(vscode, 'Export SVG', 'sample.svg')).toString('utf8');
  expect(svg).toContain('丙');
  const [, width = 0, height = 0] = (svg.match(/width="(\d+)" height="(\d+)"/) ?? []).map(Number);
  // 自動配置なら、3 つは縦に並んで幅はずっと狭い
  expect(svg).toContain('x="901" y="701"');
  expect(width).toBeGreaterThan(400);

  const png = await saveImage(vscode, 'Export PNG', 'sample.png');
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([width * 2, height * 2]);
  // 画像にしても、本文は保存しない
  expect(vscode.saved()).toBe(original);
});

// @verifies SPEC-EXPORT-009
test('ST-VSCODE-62 図の画像をコピーし、ファイルも本文も変えない', async ({ vscode }) => {
  await vscode.waitForDiagram();
  const original = vscode.saved();
  // 手元では、動かす人がコピーした物を消さないように、渡す直前で受け取る。CI では本物に入れる
  const isReal = Boolean(process.env.CI);
  const body = vscode.diagram.locator('body');
  if (!isReal)
    await body.evaluate(() => {
      Clipboard.prototype.write = async ([item]) => {
        const blob = await item?.getType('image/png');
        const image = blob && (await createImageBitmap(blob));
        document.body.dataset.copied = `${image?.width}x${image?.height}`;
      };
    });
  await vscode.diagram.getByRole('button', { name: 'Copy image' }).click();
  await expect(vscode.diagram.getByRole('status')).toContainText('Copied the image');
  const size = isReal
    ? await vscode.clipboardImageSize()
    : await body.evaluate(() => document.body.dataset.copied);

  const png = await saveImage(vscode, 'Export PNG', 'sample.png');
  expect(size).toBe(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`);
  expect(vscode.saved()).toBe(original);
});

// @verifies SPEC-VSC-009
test('ST-VSCODE-12 保存先を選ばずにやめると何も保存せず、その後も編集できる', async ({
  vscode,
}) => {
  await vscode.waitForDiagram();
  await vscode.diagram.getByRole('button', { name: 'Export SVG' }).click();
  const input = vscode.page.locator('.quick-input-widget input[type="text"]');
  await expect(input).toHaveValue(/sample\.svg$/);
  await input.press('Escape');
  await expect(input).toBeHidden();
  await rename(vscode, 'A', '開始');
  await expect(code(vscode)).toContainText('開始');
  expect(vscode.read('sample.svg')).toBeNull();
});

// @verifies SPEC-VSC-010 SPEC-EXPORT-008
test('ST-VSCODE-13 本物の Mermaid で描いた図を見て、SVG と PNG で保存する', async ({ vscode }) => {
  const { page, diagram } = vscode;
  await vscode.waitForDiagram();
  await rename(vscode, 'A', '開始');
  await diagram.getByRole('button', { name: 'Preview in Mermaid' }).click();
  const dialog = diagram.getByRole('dialog', { name: 'How Mermaid draws it' });
  const picture = dialog.getByRole('img');
  await expect(picture).toBeVisible();
  await expect
    .poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(50);

  // 開いている間は、後ろの図を元に戻さない
  await page.keyboard.press('Control+Z');
  const svg = await saveImage(vscode, 'Export Mermaid SVG', 'sample-mermaid.svg');
  expect(svg.toString('utf8')).toContain('開始');
  const png = await saveImage(vscode, 'Export Mermaid PNG', 'sample-mermaid.png');
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(node(vscode, 'A')).toHaveText('開始');
  await expect(code(vscode)).toContainText('開始');
});

// @verifies SPEC-EXPORT-003 SPEC-EXPORT-007
test('ST-VSCODE-14 本文に誤りがあれば、書き出しも確認もせずに理由を出す', async ({ vscode }) => {
  const { page, diagram } = vscode;
  await vscode.waitForDiagram();
  await code(vscode).click();
  await page.keyboard.press('Control+End');
  await page.keyboard.insertText('  C --> [');
  for (const name of ['Export SVG', 'Preview in Mermaid']) {
    await diagram.getByRole('button', { name }).click();
    await expect(diagram.getByRole('status')).toContainText('Fix the errors in the code');
  }
  await expect(page.locator('.quick-input-widget input[type="text"]')).toBeHidden();
  await expect(diagram.getByRole('dialog')).toHaveCount(0);
});

test.describe('自動で開かない設定', () => {
  test.use({ settings: { 'canvextMermaid.openAutomatically': false } });

  // @verifies SPEC-VSC-003
  test('ST-VSCODE-10 コードだけが開き、ボタンで右に図を開ける', async ({ vscode }) => {
    const { page } = vscode;
    const button = page.getByRole('button', { name: 'Open Diagram Editor to the Side' });
    await expect(button).toBeVisible();
    await expect(code(vscode)).toContainText('flowchart');
    await expect(page.locator('iframe.webview')).toHaveCount(0);
    await button.click();
    await expect(node(vscode, 'A')).toHaveText('甲');
  });
});

test.describe('分岐を角に揃える設定', () => {
  test.use({
    content: 'flowchart TD\n  A[甲] --> B{乙}\n  B --> C\n  B --> D\n',
    settings: { 'canvextMermaid.alignDecisions': true },
  });

  /** 分岐の B と行き先の C が、縦に並んでいるか */
  const isStraight = async (vscode: Workbench) => {
    const [b, c] = [await node(vscode, 'B').boundingBox(), await node(vscode, 'C').boundingBox()];
    return !!b && !!c && Math.abs(b.x + b.width / 2 - c.x - c.width / 2) <= 2;
  };
  const align = (vscode: Workbench) =>
    vscode.diagram.getByRole('button', { name: 'Align decisions' });

  // @verifies SPEC-VSC-022
  test('ST-VSCODE-73 設定をオンにすると、行き先が真下に来る', async ({ vscode }) => {
    await vscode.waitForDiagram();
    await expect(align(vscode)).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => isStraight(vscode)).toBe(true);
  });

  // @verifies SPEC-VSC-022 SPEC-VSC-023
  test('ST-VSCODE-74 図のボタンで設定が変わり、設定を書き換えると、開いている図も変わる', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram();
    await expect.poll(() => isStraight(vscode)).toBe(true);
    await align(vscode).click();
    await expect(align(vscode)).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(() => isStraight(vscode)).toBe(false);
    await expect
      .poll(() => vscode.userSettings())
      .toContain('"canvextMermaid.alignDecisions": false');
    expect(vscode.saved()).toBe('flowchart TD\n  A[甲] --> B{乙}\n  B --> C\n  B --> D\n');

    vscode.userSettings((now) =>
      now.replace(
        '"canvextMermaid.alignDecisions": false',
        '"canvextMermaid.alignDecisions": true',
      ),
    );
    await expect(align(vscode)).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => isStraight(vscode)).toBe(true);
  });

  // @verifies SPEC-VSC-024
  test('ST-VSCODE-75 流れに揃えるボタンは、分岐の設定を変えずに、自分の設定だけを変える', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram();
    const flow = vscode.diagram.getByRole('button', { name: 'Align to flow' });
    await expect(flow).toHaveAttribute('aria-pressed', 'false');
    await flow.click();
    await expect(flow).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => vscode.userSettings()).toContain('"canvextMermaid.alignToFlow": true');
    expect(vscode.userSettings()).toContain('"canvextMermaid.alignDecisions": true');
    await expect(align(vscode)).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('線のジャンプの設定', () => {
  test.use({ content: 'flowchart TD\n  A[甲] --> B\n  A --> C\n' });

  // @verifies SPEC-VSC-026
  test('ST-VSCODE-78 線のジャンプのボタンで、設定が変わる', async ({ vscode }) => {
    await vscode.waitForDiagram();
    const jumps = vscode.diagram.getByRole('button', { name: 'Line jumps' });
    await expect(jumps).toHaveAttribute('aria-pressed', 'false');
    await jumps.click();
    await expect(jumps).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => vscode.userSettings()).toContain('"canvextMermaid.lineJumps": true');
  });
});

test.describe('状態遷移図', () => {
  test.use({ content: 'stateDiagram-v2\n  [*] --> A\n  A --> B : 開始\n' });

  // @verifies SPEC-STATE-001 SPEC-STATE-003
  test('ST-VSCODE-15 状態遷移図も右に開き、図で変えるとコードに反映される', async ({ vscode }) => {
    await vscode.waitForDiagram('Add a state');
    await expect(node(vscode, 'root_start')).toBeVisible();
    await rename(vscode, 'A', '待機中');
    await expectSaved(vscode, 'stateDiagram-v2\n  [*] --> A\n  A : 待機中\n  A --> B : 開始\n');
  });
});

test.describe('シーケンス図', () => {
  test.use({ content: 'sequenceDiagram\n  A->>B: 開始\n' });

  // @verifies SPEC-SEQ-001 SPEC-SEQ-003
  test('ST-VSCODE-16 シーケンス図も右に開き、図で変えるとコードに反映される', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Add a participant');
    await rename(vscode, 'A', '画面');
    await expectSaved(vscode, 'sequenceDiagram\n  A->>B: 開始\n  participant A as 画面\n');
  });
});

test.describe('タイムライン', () => {
  const content =
    'timeline\r\n  title Plan\r\n  section First\r\n  %% keep\r\n  2026  :  Design : Test\r\n';
  test.use({ content });
  // @verifies SPEC-TIMELINE-001 SPEC-TIMELINE-004 SPEC-TIMELINE-006 SPEC-VSC-005
  test('ST-VSCODE-32 タイムラインの出来事を変え、他の出来事・コメント・改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Add period');
    await rename(vscode, 'ev:1.1', 'Build');
    await expectSaved(vscode, content.replace('Design', 'Build'));
  });
});

test.describe('シーケンス図の配色', () => {
  test.use({
    content:
      'sequenceDiagram\r\n  actor U\r\n  participant S\r\n  U->>+S: Hello\r\n  S-->>-U: Hi\r\n',
  });

  // @verifies SPEC-SEQ-014 SPEC-VSC-005
  test('ST-VSCODE-31 人・箱・活性の帯を、同じ標準の色にする', async ({ vscode }) => {
    await vscode.waitForDiagram('Add a participant');
    await expect(node(vscode, 'U').locator('.shape-actor path')).toHaveCSS(
      'fill',
      'rgb(240, 241, 254)',
    );
    await expect(node(vscode, 'S').locator('.shape')).toHaveCSS(
      'background-color',
      'rgb(240, 241, 254)',
    );
    await expect(vscode.diagram.locator('.lifelines > rect')).toHaveCSS(
      'fill',
      'rgb(240, 241, 254)',
    );
  });
});

test.describe('ER 図', () => {
  const content =
    'erDiagram\r\n  CUSTOMER {\r\n    int id PK "key"\r\n    %% keep\r\n    string name\r\n  }\r\n  CUSTOMER ||--o{ ITEM : buys\r\n';
  test.use({ content });
  // @verifies SPEC-ER-006 SPEC-ER-009 SPEC-VSC-005
  test('ST-VSCODE-30 ER 図の属性を変え、関係・コメント・改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Add an entity');
    const customer = node(vscode, 'CUSTOMER');
    const value = 'string name UK "unique"';
    const changed = customer.getByRole('button', { name: value, exact: true });
    await expect(async () => {
      // 遅れて変わったときは、前の名前がもうないので、やり直さない
      if (await changed.isVisible()) return;
      await customer
        .getByRole('button', { name: 'string name', exact: true })
        .dblclick({ timeout: 2000 });
      const field = customer.locator('textarea');
      await field.fill(value, { timeout: 2000 });
      await field.press('Enter', { timeout: 2000 });
      await expect(changed).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 30000 });
    await expectSaved(vscode, content.replace('string name', value));
  });
});

test.describe('C4 コンテナ図', () => {
  const content =
    'C4Container\r\n  System_Boundary(s, "Shop") {\r\n    %% keep\r\n    Container(web, "Shop", $techn="TS", $descr="Order")\r\n  }\r\n';
  test.use({ content });
  // @verifies SPEC-C4-004 SPEC-C4-006 SPEC-VSC-005
  test('ST-VSCODE-29 C4 の技術を変更し、名前付き引数・コメント・改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Add container');
    await expect(async () => {
      const web = node(vscode, 'web');
      await web.click();
      await vscode.diagram
        .getByRole('button', { name: 'Technology', exact: true })
        .click({ timeout: 2000 });
      const field = web.locator('textarea');
      await field.fill('Go', { timeout: 2000 });
      await field.press('Enter', { timeout: 2000 });
      await expect(web).toContainText('Go', { timeout: 2000 });
    }).toPass({ timeout: 30000 });
    await expectSaved(vscode, content.replace('TS', 'Go'));
  });

  // @verifies SPEC-C4-006 SPEC-C4-009 SPEC-VSC-005
  test('ST-VSCODE-49 C4 の境界の中を囲み、外側の名前と種類を変え、コメントと改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Add container');
    const { diagram } = vscode;
    const field = diagram.getByRole('textbox', { name: 'Label', exact: true });
    await node(vscode, 'web').click();
    await diagram.getByRole('button', { name: 'Wrap in a frame', exact: true }).click();
    await field.fill('中');
    await field.press('Enter');
    const outer = diagram.locator('.caption').first();
    await outer.dblclick();
    await field.fill('店');
    await field.press('Enter');
    await outer.click();
    const kind = diagram.getByRole('combobox', { name: 'Boundary kind', exact: true });
    await kind.selectOption('Enterprise_Boundary');
    await expect(kind).toHaveValue('Enterprise_Boundary');
    await expectSaved(
      vscode,
      content
        .replace('System_Boundary(s, "Shop")', 'Enterprise_Boundary(s, "店")')
        .replace(/ {4}(Container.*)/, '    System_Boundary(N1, "中") {\r\n      $1\r\n    }'),
    );
  });
});

test.describe('ユーザージャーニー', () => {
  const content =
    'journey\r\n  title Day\r\n  section AM\r\n    %% keep\r\n    Wake : 2 : Me, Cat\r\n';
  test.use({ content });

  // @verifies SPEC-JOURNEY-003 SPEC-JOURNEY-004 SPEC-JOURNEY-006 SPEC-VSC-005
  test('ST-VSCODE-28 ユーザージャーニーで名前と点数を変え、改行とコメントを保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Add task');
    await rename(vscode, 't:1', 'Wake up', node(vscode, 't:1').locator('text').first());
    await node(vscode, 't:1').click();
    await vscode.diagram.getByRole('button', { name: 'Score 4', exact: true }).click();
    await expectSaved(vscode, content.replace('Wake : 2', 'Wake up : 4'));
  });
});

test.describe('ブロック図', () => {
  const content = 'block\r\n  columns 3\r\n  %% メモ\r\n  A["開始"]:2 B\r\n  A --> B\r\n';
  test.use({ content });

  // @verifies SPEC-BLOCK-001 SPEC-BLOCK-003 SPEC-BLOCK-004 SPEC-BLOCK-006 SPEC-VSC-005
  test('ST-VSCODE-27 ブロック図で文字と幅を変えて保存し、コメントと改行を保つ', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Fewer columns');
    await rename(vscode, 'A', '受付');
    await node(vscode, 'A').click();
    await vscode.diagram.getByRole('button', { name: 'Decrease width' }).click();
    await expectSaved(vscode, content.replace('開始"]:2', '受付"]:1'));
  });
});

test.describe('CRLF のファイル', () => {
  test.use({ content: 'flowchart TD\r\n  %% メモ\r\n  A[甲] --> B[乙]\r\n  B --> C\r\n' });

  // @verifies SPEC-VSC-005
  test('ST-VSCODE-08 後ろの行を変えても、位置も改行コードもずれない', async ({ vscode }) => {
    await vscode.waitForDiagram();
    await rename(vscode, 'C', '丙');
    await expectSaved(
      vscode,
      'flowchart TD\r\n  %% メモ\r\n  A[甲] --> B[乙]\r\n  B --> C[丙]\r\n',
    );
  });
});

test.describe('表示言語が日本語', () => {
  test.use({ displayLanguage: 'ja' });

  // @verifies SPEC-LANG-001 SPEC-VSC-013
  test('ST-VSCODE-17 コマンドも図の画面も、日本語で出る', async ({ vscode }) => {
    const { page, diagram } = vscode;
    await vscode.waitForDiagram('四角のノードを足す');
    await expect(diagram.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.getByRole('button', { name: '図エディタを横に開く' })).toBeVisible();
    await expect(page.locator('.tab').last()).toHaveText('図エディタ: sample.mmd');
  });

  // @verifies SPEC-LANG-001 SPEC-VSC-020
  test('ST-VSCODE-71 空の面を開くコマンドの名前も、日本語で出る', async ({ vscode }) => {
    const { page } = vscode;
    await vscode.waitForDiagram('四角のノードを足す');
    await runCommand(vscode, 'ブレスト', 'Canvext for Mermaid: 新しいブレストの面');
    await expect(page.getByRole('tab', { name: '図エディタ: Untitled-1' })).toBeVisible();
  });
});

// @verifies SPEC-ARCH-004
test('ST-VSCODE-18 配るファイルに、同梱したライブラリのライセンスの文が入っている', () => {
  const licenses = readFileSync('extension/dist/licenses.md', 'utf8');
  const { dependencies } = JSON.parse(readFileSync('package.json', 'utf8'));
  // コードの編集欄は、ブラウザ版だけが使う
  const names = Object.keys(dependencies).filter((name) => !name.startsWith('@codemirror/'));
  for (const name of [...names, 'd3-zoom', 'scheduler']) expect(licenses).toContain(name);
  expect(licenses).toContain('Permission is hereby granted');
});

test.describe('コードだけを開き、誤りがあるとき', () => {
  test.use({
    content: 'flowchart TD\n  A --> B\n  B --> [\n',
    settings: { 'canvextMermaid.openAutomatically': false },
  });

  // @verifies SPEC-VSC-011
  test('ST-VSCODE-19 コードに波線が、「問題」に理由が出て、直すと消える', async ({ vscode }) => {
    const { page } = vscode;
    const wave = page.locator('.monaco-editor .squiggly-error');
    const list = page.locator('.markers-panel');
    await expect(wave).toHaveCount(1, { timeout: 30_000 });
    await page.keyboard.press('Control+Shift+M');
    await expect(list).toContainText('Expected a node id');
    await expect(list).toContainText('Ln 3, Col 9');

    await code(vscode).click();
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    await page.keyboard.insertText('C');
    await expect(wave).toHaveCount(0);
    await expect(list).not.toContainText('Expected a node id');
  });

  // @verifies SPEC-VSC-011
  test('ST-VSCODE-20 ファイルを閉じると、「問題」からも消える', async ({ vscode }) => {
    const { page } = vscode;
    const list = page.locator('.markers-panel');
    await expect(page.locator('.monaco-editor .squiggly-error')).toHaveCount(1, {
      timeout: 30_000,
    });
    await page.keyboard.press('Control+Shift+M');
    await expect(list).toContainText('Expected a node id');
    await code(vscode).click();
    await page.keyboard.press('Control+W');
    await expect(page.locator('.tab[data-resource-name="sample.mmd"]')).toHaveCount(0);
    await expect(list).not.toContainText('Expected a node id');
  });
});

test.describe('Markdown の中の mermaid', () => {
  const MARKDOWN = [
    '# 設計',
    '',
    '```mermaid',
    'flowchart TD',
    '  A[甲] --> B[乙]',
    '```',
    '',
    '- 流れ:',
    '  ```mermaid',
    '  flowchart LR',
    '    P[一] --> Q[二]',
    '  ```',
    '',
    '終わり',
    '',
  ].join('\n');
  test.use({ fileName: 'design.md', content: MARKDOWN });

  const lens = ({ page }: Workbench) => page.locator('.codelens-decoration a');
  /** 拡張機能が動き始めて、ブロックの上に出るまで待つ */
  const waitForLenses = (vscode: Workbench) =>
    expect(lens(vscode)).toHaveText(['Open in Diagram Editor', 'Open in Diagram Editor'], {
      timeout: 30_000,
    });

  // @verifies SPEC-VSC-014 SPEC-VSC-015 SPEC-VSC-017
  test('ST-VSCODE-24 ブロックの上の「図エディタで開く」で右に図が開き、図で変えるとそのブロックだけが変わる', async ({
    vscode,
  }) => {
    const { page } = vscode;
    await waitForLenses(vscode);
    // 開いただけでは、図は開かない
    await expect(page.locator('iframe.webview')).toHaveCount(0);
    await lens(vscode).nth(1).click();
    await expect(node(vscode, 'P')).toHaveText('一');
    await expect(node(vscode, 'A')).toHaveCount(0);
    await rename(vscode, 'P', '始め');
    await expectSaved(vscode, MARKDOWN.replace('P[一]', 'P[始め]'));
    // 図から足した行にも、字下げが付く
    await vscode.diagram.getByRole('button', { name: 'Add a rectangle node' }).click();
    await page.keyboard.insertText('三');
    await page.keyboard.press('Enter');
    await expect(vscode.diagram.getByText('三')).toBeVisible();
    await page.keyboard.press('Control+S');
    await expect(() => {
      const [, inner = ''] = vscode.saved().split('  ```mermaid\n');
      const lines = inner.split('\n  ```\n')[0]?.split('\n') ?? [];
      expect(lines.at(-1)).toMatch(/^ {4}\S.*\[三\]$/);
      expect(vscode.saved().startsWith(MARKDOWN.slice(0, MARKDOWN.indexOf('- 流れ')))).toBe(true);
      expect(vscode.saved().endsWith('  ```\n\n終わり\n')).toBe(true);
    }).toPass({ timeout: 10_000 });
  });

  // @verifies SPEC-VSC-016 SPEC-VSC-017
  test('ST-VSCODE-25 前に行が増えても同じブロックを追い、元に戻すと Markdown の文書が戻る', async ({
    vscode,
  }) => {
    const { page } = vscode;
    await waitForLenses(vscode);
    await lens(vscode).nth(1).click();
    await expect(node(vscode, 'P')).toHaveText('一');
    // コードの先頭に行を足す
    await code(vscode).click();
    await page.keyboard.press('Control+Home');
    await page.keyboard.insertText('前書き\n\n');
    await rename(vscode, 'Q', '終');
    await expectSaved(vscode, `前書き\n\n${MARKDOWN.replace('Q[二]', 'Q[終]')}`);
    await node(vscode, 'Q').click();
    await page.keyboard.press('Control+Z');
    await expect(node(vscode, 'Q')).toHaveText('二');
    await expectSaved(vscode, `前書き\n\n${MARKDOWN}`);
  });

  // @verifies SPEC-VSC-016
  test('ST-VSCODE-26 ブロックを消すと、図から変えても書き換えずに理由を出す', async ({
    vscode,
  }) => {
    const { page } = vscode;
    await waitForLenses(vscode);
    await lens(vscode).first().click();
    await expect(node(vscode, 'A')).toHaveText('甲');
    // 1 つめのブロックを、まるごと消す
    await code(vscode).click();
    await page.keyboard.press('Control+Home');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    for (let i = 0; i < 4; i++) await page.keyboard.press('Control+Shift+K');
    await expect(code(vscode)).not.toContainText('甲');
    const field = await openField(vscode, 'A');
    await field.fill('X');
    await field.press('Enter');
    await expect(page.locator('.notifications-toasts')).toContainText(
      'The mermaid block was not found, so nothing was changed',
    );
    await expect(code(vscode)).not.toContainText('X');
  });

  // @verifies SPEC-VSC-018
  test('ST-VSCODE-35 Markdown では、選んだブロックの中だけを強調する', async ({ vscode }) => {
    await waitForLenses(vscode);
    await lens(vscode).nth(1).click();
    await node(vscode, 'Q').click();
    await expect.poll(() => highlighted(vscode)).toEqual(['P[一] --> Q[二]']);
    // ほかのファイルで隠れたコードをもう一度出しても、強調が付いている
    await codeLine(vscode, 'P[一]').click();
    await expect.poll(() => highlighted(vscode)).toEqual(['P[一] --> Q[二]']);
    await vscode.page.keyboard.press('Control+N');
    await expect(vscode.page.locator('.tab', { hasText: 'Untitled-1' })).toBeVisible();
    await expect.poll(() => highlighted(vscode)).toEqual([]);
    await vscode.page.locator('.tab', { hasText: 'design.md' }).first().click();
    await expect.poll(() => highlighted(vscode)).toEqual(['P[一] --> Q[二]']);
    await lens(vscode).first().click();
    await expect(node(vscode, 'A')).toHaveText('甲');
    await expect.poll(() => highlighted(vscode)).toEqual([]);
    await node(vscode, 'A').click();
    await expect.poll(() => highlighted(vscode)).toEqual(['A[甲] --> B[乙]']);
  });

  // @verifies SPEC-VSC-019
  test('ST-VSCODE-38 Markdown では、開いているブロックの中にカーソルがあるときだけ、図で強調する', async ({
    vscode,
  }) => {
    await waitForLenses(vscode);
    await lens(vscode).nth(1).click();
    await expect(node(vscode, 'P')).toBeVisible();
    await codeLine(vscode, 'P[一]').click();
    await expect(pointed(vscode)).toHaveCount(1);
    await expect.poll(() => highlighted(vscode)).toEqual(['P[一] --> Q[二]']);
    // ほかのブロックでは、図にも、コードにも付けない
    await codeLine(vscode, 'A[甲]').click();
    await expect(pointed(vscode)).toHaveCount(0);
    await expect.poll(() => highlighted(vscode)).toEqual([]);
  });
});

test.describe('長いコード', () => {
  const content = `flowchart TD\r\n  A[甲] --> B\r\n${'  %% 間\r\n'.repeat(120)}  B[乙]\r\n`;
  test.use({ content });

  // @verifies SPEC-VSC-018 SPEC-VIEW-021 SPEC-VIEW-022 SPEC-VIEW-023
  test('ST-VSCODE-34 図で選ぶと、コードのその行まで動いて強調し、カーソルとファイルは変わらない', async ({
    vscode,
  }) => {
    const { page } = vscode;
    await vscode.waitForDiagram();
    await expect(page.locator('.statusbar')).toContainText('Ln 1, Col 1');
    // 遠くの行なので、はじめは見えていない
    await expect(code(vscode)).not.toContainText('B[乙]');
    await node(vscode, 'B').click();
    await expect.poll(() => highlighted(vscode)).toEqual(['B[乙]']);
    // コードに戻ると、カーソルは元の行にある。図の画面が、少し遅れてフォーカスを取ることがある
    await expect(async () => {
      await page.keyboard.press('Control+1');
      await expect(page.locator('.statusbar')).toContainText('Ln 1, Col 1', { timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    await node(vscode, 'A').click();
    await expect.poll(() => highlighted(vscode)).toEqual(['A[甲] --> B']);
    // 図で名前を変えた後も、同じ所に付いている
    await rename(vscode, 'A', '新しい');
    await expect.poll(() => highlighted(vscode)).toEqual(['A[新しい] --> B']);
    await vscode.diagram.locator('.react-flow__pane').click({ position: { x: 5, y: 300 } });
    await expect.poll(() => highlighted(vscode)).toEqual([]);
    await expectSaved(vscode, content.replace('甲', '新しい'));
  });

  // @verifies SPEC-VSC-019 SPEC-VIEW-025
  test('ST-VSCODE-40 図が選ばれたと VS Code が伝える前に図で書き換えても、動いたカーソルを数えない', async ({
    vscode,
  }) => {
    const { page } = vscode;
    await vscode.waitForDiagram();
    await codeLine(vscode, 'A[甲]').click();
    await page.keyboard.press('End');
    await expect(node(vscode, 'B')).toHaveClass(/pointed/);
    // フォーカスをコードに残したまま図を操作し、知らせが遅れたときと同じ状態にする
    const press = (target: Locator) => target.dispatchEvent('click');
    await press(vscode.diagram.locator('.react-flow__edge'));
    await expect(pointed(vscode)).toHaveCount(0);
    await press(vscode.diagram.getByRole('button', { name: 'Delete', exact: true }));
    await expect(vscode.diagram.locator('.react-flow__edge')).toHaveCount(0);
    await expect(code(vscode)).not.toContainText('-->');
    // 書き換えで動いたカーソルの知らせが届くのを待つ
    await page.waitForTimeout(1_000);
    await expect(pointed(vscode)).toHaveCount(0);
    // その後に利用者が動かしたカーソルは、数える
    await page.keyboard.press('Home');
    await expect(node(vscode, 'A')).toHaveClass(/pointed/);
  });

  // @verifies SPEC-VSC-019 SPEC-VIEW-024 SPEC-VIEW-025
  test('ST-VSCODE-37 コードのカーソルの所の要素を図で強調し、図を操作すると消える', async ({
    vscode,
  }) => {
    const { page } = vscode;
    await vscode.waitForDiagram();
    await codeLine(vscode, 'A[甲]').click();
    await page.keyboard.press('Home');
    await expect(node(vscode, 'A')).toHaveClass(/pointed/);
    await expect(node(vscode, 'A')).toHaveCSS('outline-color', 'rgb(224, 122, 31)');
    await expect.poll(() => highlighted(vscode)).toEqual(['A[甲] --> B']);
    await page.keyboard.press('End');
    await expect(node(vscode, 'B')).toHaveClass(/pointed/);
    await expect(pointed(vscode)).toHaveCount(1);
    // 打っている間も付いている
    await page.keyboard.insertText('2');
    await expect(node(vscode, 'B2')).toHaveClass(/pointed/);
    await page.keyboard.press('Backspace');
    await expect(node(vscode, 'B2')).toHaveCount(0);
    await expect(node(vscode, 'B')).toHaveClass(/pointed/);
    await page.keyboard.press('ArrowDown');
    await expect(pointed(vscode)).toHaveCount(0);
    await expect.poll(() => highlighted(vscode)).toEqual([]);
    await page.keyboard.press('ArrowUp');
    await expect(pointed(vscode)).toHaveCount(1);
    // 図で選んで書き換えても、カーソルの所の強調に戻らない
    await rename(vscode, 'A', '新しい');
    await expect.poll(() => highlighted(vscode)).toEqual(['A[新しい] --> B']);
    await expect(pointed(vscode)).toHaveCount(0);
    await expect(node(vscode, 'A').locator('.shape')).toHaveClass(/selected/);
    await expectSaved(vscode, content.replace('甲', '新しい'));
  });
});

test.describe('明るいテーマ', () => {
  test.use({ settings: { 'workbench.colorTheme': 'Default Light Modern' } });

  // @verifies SPEC-VIEW-022
  test('ST-VSCODE-36 明るいテーマでも、図と同じ色でコードを強調する', async ({ vscode }) => {
    await vscode.waitForDiagram();
    await node(vscode, 'A').click();
    await expect(node(vscode, 'A').locator('.shape')).toHaveCSS(
      'outline-color',
      'rgb(224, 122, 31)',
    );
    await expect.poll(() => highlighted(vscode, 0.3)).toEqual(['A[甲] --> B[乙]']);
  });
});

test.describe('ユースケース図', () => {
  const content =
    'usecase\r\n  actor User("客")\r\n  systemBoundary shop["店"]\r\n    %% keep\r\n    Buy("買う")\r\n  end\r\n  User --> Buy\r\n  Buy ..> : include Login\r\n';
  test.use({ content });

  // @verifies SPEC-USECASE-001 SPEC-USECASE-003 SPEC-USECASE-004 SPEC-USECASE-005 SPEC-USECASE-006 SPEC-VSC-005
  test('ST-VSCODE-39 ユースケースを改名して境界に入れ、線の種類を変え、コメントと改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Add a use case');
    const choice = (name: string) => vscode.diagram.getByRole('combobox', { name, exact: true });
    await rename(vscode, 'Login', '入る');
    await node(vscode, 'Login').click();
    await choice('Boundary').selectOption({ label: '店' });
    await expect(choice('Boundary')).toHaveValue('shop');
    await vscode.diagram.locator('.edge-label').click();
    await choice('Line').selectOption('extend');
    await expect(choice('Line')).toHaveValue('extend');
    await expectSaved(
      vscode,
      content
        .replace('買う")', '買う")\r\n    Login("入る")')
        .replace(': include Login', ': extend Login("入る")'),
    );
  });
});

test.describe('スイムレーン図', () => {
  const content = [
    'swimlane LR',
    '  subgraph sales[営業]',
    '    A[受注] --> B[確認]',
    '  end',
    '  %% 倉庫のメモ',
    '  subgraph store[倉庫]',
    '    C[出荷]',
    '  end',
    '  B -->|あり| C',
    '',
  ].join('\r\n');
  test.use({ content });

  // @verifies SPEC-SWIMLANE-004 SPEC-SWIMLANE-005 SPEC-SWIMLANE-007
  test('ST-VSCODE-41 ノードを別のレーンへ移してレーンを並べ替え、コメントと改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram();
    const button = (name: string) => vscode.diagram.getByRole('button', { name, exact: true });
    const lane = vscode.diagram.getByRole('combobox', { name: 'Lane', exact: true });
    await rename(vscode, 'C', '発送');
    await node(vscode, 'B').click();
    await lane.selectOption({ label: '倉庫' });
    await expect(lane).toHaveValue('store');
    await vscode.diagram.locator('.react-flow__node[data-id$="store"] .caption').click();
    await button('Move lane earlier').click();
    await expect(button('Move lane earlier')).toBeDisabled();
    await expectSaved(
      vscode,
      [
        'swimlane LR',
        '  subgraph store[倉庫]',
        '    C[発送]',
        '    B',
        '  end',
        '  A[受注] --> B[確認]',
        '  %% 倉庫のメモ',
        '  subgraph sales[営業]',
        '    A',
        '  end',
        '  B -->|あり| C',
        '',
      ].join('\r\n'),
    );
  });
});

test.describe('矢印の端の付け替え', () => {
  const content =
    'flowchart LR\r\n  A[甲] -->|はい| B[乙]\r\n  %% メモ\r\n  C[丙]\r\n  linkStyle 0 stroke:red\r\n';
  test.use({ content });

  // @verifies SPEC-EDIT-014 SPEC-EDIT-015
  test('ST-VSCODE-42 矢印の先を引いて付け替え、コメントと改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram();
    await vscode.diagram.locator('.edge-label').click();
    await vscode.diagram.locator('.edge-end[data-side="to"]').hover();
    const target = await node(vscode, 'C').boundingBox();
    if (!target) throw new Error('C が見えない');
    const { mouse } = vscode.page;
    await mouse.down();
    await mouse.move(target.x + target.width / 2 - 8, target.y + target.height / 2, { steps: 6 });
    await mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 3 });
    await mouse.up();
    await expectSaved(vscode, content.replace('B[乙]', 'C\r\n  B[乙]'));
  });
});

test.describe('矢印の種類', () => {
  const content =
    'flowchart LR\r\n  A[甲] --> B[乙] -- はい --> C[丙]\r\n  %% メモ\r\n  linkStyle 1 stroke:red\r\n';
  test.use({ content });

  // @verifies SPEC-EDIT-018 SPEC-EDIT-019 SPEC-VIEW-032 SPEC-VIEW-034
  test('ST-VSCODE-43 つながった矢印の 1 本を太線にし、コメントと改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram();
    await vscode.diagram.locator('.edge-label').click();
    const thick = vscode.diagram
      .getByRole('toolbar', { name: 'Actions for the selection' })
      .getByRole('button', { name: 'Thick arrow', exact: true });
    await press(thick);
    // 書き換えが断られたときは、その理由が失敗の記録に残るようにする
    await expect
      .poll(async () =>
        (await thick.getAttribute('aria-pressed')) === 'true'
          ? '太線'
          : `変わらない: ${await vscode.diagram.getByRole('status').innerText()}`,
      )
      .toBe('太線');
    await expectSaved(vscode, content.replace('-- はい -->', '== はい ==>'));
  });
});

test.describe('ノードの形', () => {
  const content =
    'flowchart LR\r\n  A --> B["在庫 (東)<br>あり?"] --> C\r\n  %% メモ\r\n  C --> B\r\n  style B fill:#ff9\r\n';
  test.use({ content });

  // @verifies SPEC-EDIT-020 SPEC-EDIT-021 SPEC-VIEW-032 SPEC-VIEW-034
  test('ST-VSCODE-44 記号と改行のあるノードをひし形にし、コメントと改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram();
    await node(vscode, 'B').click();
    const diamond = vscode.diagram
      .getByRole('toolbar', { name: 'Actions for the selection' })
      .getByRole('button', { name: 'Diamond', exact: true });
    await diamond.click();
    await expect(diamond).toHaveAttribute('aria-pressed', 'true');
    await expectSaved(vscode, content.replace(/B\[(.*)\]/, 'B{$1}'));
  });
});

test.describe('メッセージの矢印の種類', () => {
  const content = 'sequenceDiagram\r\n  A->>+B: 頼む\r\n  %% メモ\r\n  B-->>-A: 返す\r\n';
  test.use({ content });

  // @verifies SPEC-SEQ-016
  test('ST-VSCODE-45 メッセージの矢印を変え、活性・コメント・改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Add a participant');
    await vscode.diagram.locator('.edge-label', { hasText: '頼む' }).click();
    const kind = vscode.diagram.getByRole('combobox', { name: 'Arrow', exact: true });
    await kind.selectOption('open');
    await expect(kind).toHaveValue('open');
    await expectSaved(vscode, content.replace('->>+', '-)+'));
  });
});

test.describe('ライフラインから引くメッセージ', () => {
  const content = 'sequenceDiagram\r\n  A->>B: 頼む\r\n  %% メモ\r\n  B-->>A: 返す\r\n';
  test.use({ content });

  // @verifies SPEC-SEQ-021 SPEC-SEQ-022
  test('ST-VSCODE-61 縦の線から引いて途中にメッセージを足し、コメントと改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Add a participant');
    const { page, diagram } = vscode;
    const [a, b] = [await centerOf(node(vscode, 'A')), await centerOf(node(vscode, 'B'))];
    const first = await diagram.locator('.edge-label', { hasText: '頼む' }).boundingBox();
    const second = await diagram.locator('.edge-label', { hasText: '返す' }).boundingBox();
    if (!first || !second) throw new Error('見えない');
    const y = (first.y + first.height + second.y + second.height) / 2;
    await page.mouse.move(b.x, y);
    await page.mouse.down();
    await page.mouse.move(a.x, y, { steps: 10 });
    await page.mouse.up();
    await expect(diagram.locator('.react-flow__edge')).toHaveCount(3);
    await expectSaved(vscode, content.replace('頼む\r\n', '頼む\r\n  B->>A: New message\r\n'));
  });
});

test.describe('自分のライフラインの上を引く', () => {
  const content = 'sequenceDiagram\r\n  A->>+B: 頼む\r\n  %% メモ\r\n  B-->>-A: 返す\r\n';
  test.use({ content });

  // @verifies SPEC-SEQ-024
  test('ST-VSCODE-72 自分の縦の線を引いて重なる活性を足し、外側の活性だけを外して、コメントと改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Add a participant');
    const { page, diagram } = vscode;
    const { x } = await centerOf(node(vscode, 'B'));
    const first = await diagram.locator('.edge-label', { hasText: '頼む' }).boundingBox();
    const second = await diagram.locator('.edge-label', { hasText: '返す' }).boundingBox();
    if (!first || !second) throw new Error('見えない');
    const [top, bottom] = [first.y + first.height + 12, second.y + second.height - 4];
    await page.mouse.move(x, top);
    await page.mouse.down();
    await page.mouse.move(x, bottom, { steps: 10 });
    await expect(diagram.locator('.pulled-activation')).toHaveCount(1);
    await page.mouse.up();
    await expect(diagram.locator('.react-flow__edge')).toHaveCount(3);
    await expectSaved(
      vscode,
      content.replace('頼む\r\n', '頼む\r\n  B->>+B: New message\r\n  deactivate B\r\n'),
    );
    await page.keyboard.press('Escape');
    await diagram.locator('.edge-label', { hasText: '頼む' }).click();
    await diagram.getByRole('button', { name: 'Remove activation', exact: true }).click();
    await expectSaved(
      vscode,
      content
        .replace('+B: 頼む\r\n', 'B: 頼む\r\n  B->>+B: New message\r\n  deactivate B\r\n')
        .replace('-->>-A', '-->>A'),
    );
  });
});

test.describe('参加者の囲みと題', () => {
  const content =
    'sequenceDiagram\r\n  A->>+B: 頼む\r\n  %% メモ\r\n  B->>C: 調べる\r\n  B-->>-A: 返す\r\n';
  test.use({ content });

  // @verifies SPEC-SEQ-018 SPEC-SEQ-019
  test('ST-VSCODE-46 宣言のない参加者を box で囲んで題を付け、コメントと改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Add a participant');
    const { diagram } = vscode;
    const field = diagram.getByRole('textbox', { name: 'Label', exact: true });
    await node(vscode, 'B').click();
    await node(vscode, 'C').click({ modifiers: ['Shift'] });
    await diagram.getByRole('button', { name: 'Wrap in box', exact: true }).click();
    await field.fill('社内');
    await field.press('Enter');
    await expect(diagram.locator('.sequence-box')).toHaveCount(1);
    await diagram.locator('.react-flow__pane').click({ position: { x: 5, y: 200 } });
    await diagram.getByRole('button', { name: 'Add a title', exact: true }).click();
    await field.fill('注文');
    await field.press('Enter');
    const head =
      '  title 注文\r\n  participant A\r\n  box 社内\r\n    participant B\r\n    participant C\r\n  end\r\n';
    await expectSaved(vscode, content.replace('  A->>', `${head}  A->>`));
  });
});

test.describe('シーケンス図の囲みへの出し入れ', () => {
  const content =
    'sequenceDiagram\r\n  box Aqua Shop\r\n    participant A\r\n    %% メモ\r\n    participant B\r\n  end\r\n  participant C\r\n  A->>C: x\r\n';
  test.use({ content });

  // @verifies SPEC-SEQ-023 SPEC-VSC-005
  test('ST-VSCODE-63 参加者をドラッグして囲みから出し、コメントと改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Add a participant');
    const { page } = vscode;
    const from = await node(vscode, 'B').boundingBox();
    const to = await node(vscode, 'C').boundingBox();
    if (!from || !to) throw new Error('見えない');
    const y = from.y + from.height / 2;
    await page.mouse.move(from.x + from.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2 + 20, y, { steps: 10 });
    await page.mouse.up();
    await expectSaved(
      vscode,
      content
        .replace('    participant B\r\n', '')
        .replace('  participant C\r\n', '  participant C\r\n  participant B\r\n'),
    );
  });
});

test.describe('クラス図の namespace', () => {
  const content =
    'classDiagram\r\n  namespace P {\r\n    class A {\r\n      +x int\r\n    }\r\n    class B\r\n  }\r\n  %% メモ\r\n  class C\r\n  A --> C\r\n';
  test.use({ content });

  // @verifies SPEC-CLASS-012 SPEC-CLASS-013
  test('ST-VSCODE-47 クラスを namespace で囲み、移し、コメントと改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Add a class');
    const { diagram } = vscode;
    await node(vscode, 'C').click();
    await diagram.getByRole('button', { name: 'Wrap in a frame', exact: true }).click();
    const field = diagram.getByRole('textbox', { name: 'Label', exact: true });
    await field.fill('倉庫');
    await field.press('Enter');
    await node(vscode, 'B').click();
    const space = diagram.getByRole('combobox', { name: 'Namespace', exact: true });
    await space.selectOption({ label: '倉庫' });
    await expect(space.locator('option:checked')).toHaveText('倉庫');
    // 名前は自動で付くので、保存した本文から読む
    await vscode.page.keyboard.press('Control+S');
    await expect.poll(vscode.saved).toMatch(/namespace \w+\["倉庫"\]/);
    const name = /namespace (\w+)\["倉庫"\]/.exec(vscode.saved())?.[1];
    await expectSaved(
      vscode,
      content
        .replace('    class B\r\n', '')
        .replace(
          '  class C\r\n',
          `  namespace ${name}["倉庫"] {\r\n    class C\r\n    class B\r\n  }\r\n`,
        ),
    );
  });
});

test.describe('要求図', () => {
  const content =
    'requirementDiagram\r\n  requirement login {\r\n    id: 1\r\n  }\r\n  %% メモ\r\n  element auth {\r\n    type: design\r\n  }\r\n  element check {\r\n  }\r\n  auth - satisfies -> login\r\n  check - traces -> login\r\n';
  test.use({ content });

  // @verifies SPEC-REQUIREMENT-003 SPEC-REQUIREMENT-004 SPEC-REQUIREMENT-005 SPEC-REQUIREMENT-006
  test('ST-VSCODE-48 要求の名前と本文、関係の種類を変え、コメントと改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Add a requirement');
    const { diagram } = vscode;
    const field = diagram.getByRole('textbox', { name: 'Label', exact: true });
    await node(vscode, 'login').dblclick({ position: { x: 6, y: 6 } });
    await field.fill('ログイン');
    await field.press('Enter');
    await node(vscode, 'ログイン').click({ position: { x: 6, y: 6 } });
    await diagram.getByRole('button', { name: 'Text', exact: true }).click();
    await field.fill('入れる');
    await field.press('Enter');
    await expect(node(vscode, 'ログイン')).toContainText('Text: 入れる');
    await diagram.locator('.edge-label').last().click();
    const relation = diagram.getByRole('combobox', { name: 'Relation', exact: true });
    await relation.selectOption('verifies');
    await expect(diagram.locator('.edge-label')).toHaveText(['«satisfies»', '«verifies»']);
    await expectSaved(
      vscode,
      content
        .replaceAll('login', '"ログイン"')
        .replace('id: 1\r\n', 'id: 1\r\n    text: "入れる"\r\n')
        .replace('traces', 'verifies'),
    );
  });
});

test.describe('ガントチャート', () => {
  const content =
    'gantt\r\n  dateFormat YYYY-MM-DD\r\n  %% メモ\r\n  A :active, a1, 2024-01-01, 3d\r\n  B : after a1, 2d\r\n';
  test.use({ content });

  // @verifies SPEC-GANTT-010 SPEC-VSC-005
  test('ST-VSCODE-50 タスクの状態を付け外しし、ID・日付・コメント・改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('+ Task');
    const state = (name: string) => vscode.diagram.getByRole('button', { name, exact: true });
    await node(vscode, 't:a1').click();
    await state('Active').click();
    await expect(state('Active')).toHaveAttribute('aria-pressed', 'false');
    await state('Done').click();
    await expect(state('Done')).toHaveAttribute('aria-pressed', 'true');
    await node(vscode, 't:task1').click();
    await state('Critical').click();
    await expect(state('Critical')).toHaveAttribute('aria-pressed', 'true');
    await expectSaved(
      vscode,
      content.replace(':active, a1', ':done, a1').replace(': after', ': crit, after'),
    );
  });
});

test.describe('サブグラフ同士の矢印', () => {
  const content =
    'flowchart LR\r\n  subgraph S[受付]\r\n    A\r\n  end\r\n  %% メモ\r\n  subgraph 倉庫 東\r\n    B\r\n  end\r\n';
  test.use({ content });

  // @verifies SPEC-GROUP-006 SPEC-VSC-005
  test('ST-VSCODE-51 サブグラフの枠を引いてつなぎ、コメントと改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram();
    const { page } = vscode;
    const from = await centerOf(node(vscode, 'S').locator('.react-flow__handle-right.source'));
    const to = await node(vscode, 'subGraph1').boundingBox();
    if (!to) throw new Error('見えない');
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x + 5, to.y + to.height - 5, { steps: 8 });
    await page.mouse.up();
    await expect(vscode.diagram.locator('.react-flow__edge')).toHaveCount(1);
    await expectSaved(vscode, `${content.replace('倉庫 東', 'N1[倉庫 東]')}  S --> N1\r\n`);
  });
});

test.describe('付箋', () => {
  const content = 'flowchart TD\r\n  subgraph S[不満]\r\n    A[甲]\r\n  end\r\n  %% メモ\r\n';
  test.use({ content });

  // @verifies SPEC-EDIT-026 SPEC-EDIT-027 SPEC-EDIT-028 SPEC-VSC-005
  test('ST-VSCODE-65 枠の中をダブルクリックして付箋を書き、コメントと改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram();
    const { diagram, page, saved } = vscode;
    const field = diagram.locator('.draft-note textarea');
    // 図を開いた最後にカーソルがコードへ戻ると、欄が閉じる（openField と同じ理由）
    await expect(async () => {
      const frame = await node(vscode, 'S').boundingBox();
      if (!frame) throw new Error('見えない');
      if (!(await field.isVisible()))
        await page.mouse.dblclick(frame.x + 8, frame.y + frame.height - 6);
      await field.fill('検索が遅い', { timeout: 2_000 });
      await field.press('Enter', { timeout: 2_000 });
      await expect(node(vscode, 'N1')).toHaveText('検索が遅い', { timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
    await expect(async () => {
      await page.keyboard.press('Control+S');
      await page.waitForTimeout(200);
      expect(saved().replace(/x: \d+, y: \d+/, 'x: 1, y: 2')).toBe(
        content
          .replace('A[甲]\r\n', 'A[甲]\r\n    N1[検索が遅い]\r\n')
          .replace('  end\r\n', '  end\r\n  N1@{ x: 1, y: 2 }\r\n'),
      );
    }).toPass({ timeout: 10_000 });
  });
});

test.describe('フローチャートの枠', () => {
  const content =
    'flowchart LR\r\n  subgraph S[甲]\r\n    A[付箋]\r\n    B\r\n  end\r\n  %% メモ\r\n  subgraph T[乙]\r\n    C\r\n  end\r\n  A --> C\r\n';
  test.use({ content });

  // @verifies SPEC-GROUP-012 SPEC-GROUP-013 SPEC-VSC-005
  test('ST-VSCODE-67 ノードを別の枠へ引いて移し、コメントと改行を保って保存し、元に戻す', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram();
    const { diagram, page } = vscode;
    const from = await centerOf(node(vscode, 'A'));
    const to = await node(vscode, 'T').boundingBox();
    if (!to) throw new Error('見えない');
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x + 5, to.y + to.height - 5, { steps: 8 });
    await expect(diagram.locator('.react-flow__node-frame.landing')).toHaveCount(1);
    await page.mouse.up();
    await expectSaved(
      vscode,
      content.replace('    A[付箋]\r\n', '').replace('    C\r\n', '    C\r\n    A[付箋]\r\n'),
    );
    await page.keyboard.press('Control+Z');
    await expectSaved(vscode, content);
  });
});

test.describe('範囲の選択', () => {
  const content = 'flowchart TD\r\n  A --> B[乙]\r\n  A --> C[丙]\r\n  %% メモ\r\n';
  test.use({ content });

  /** B と C を、範囲を引いて選ぶ */
  async function pullRange(vscode: Workbench) {
    const { page } = vscode;
    await expect(async () => {
      const b = await node(vscode, 'B').boundingBox();
      const c = await node(vscode, 'C').boundingBox();
      if (!b || !c) throw new Error('見えない');
      await page.keyboard.down('Shift');
      await page.mouse.move(b.x - 10, b.y + b.height + 25);
      await page.mouse.down();
      await page.mouse.move(c.x + 12, c.y + c.height - 8, { steps: 6 });
      await page.mouse.up();
      await page.keyboard.up('Shift');
      await expect(node(vscode, 'B').locator('.selected')).toBeVisible({ timeout: 1_000 });
      await expect(node(vscode, 'C').locator('.selected')).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 20_000 });
  }

  // @verifies SPEC-VIEW-036 SPEC-GROUP-002 SPEC-VSC-005
  test('ST-VSCODE-66 範囲を引いて選んだノードを枠で囲み、コメントと改行を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram();
    const { diagram } = vscode;
    const wrap = diagram.getByRole('button', { name: 'Wrap in a frame', exact: true });
    await pullRange(vscode);
    await wrap.click();
    await diagram.locator('.react-flow textarea').press('Enter');
    await expectSaved(
      vscode,
      content.replace(
        '  %% メモ',
        '  subgraph N1[New group]\r\n    B\r\n    C\r\n  end\r\n  %% メモ',
      ),
    );
  });

  // @verifies SPEC-VSC-025 SPEC-VIEW-043
  test('ST-VSCODE-76 範囲で選ぶと案内が消え、図を開き直しても出ない', async ({ vscode }) => {
    await vscode.waitForDiagram();
    const { diagram, page } = vscode;
    const hint = diagram.getByText('Hold Shift and drag to select several at once');
    const wrap = diagram.getByRole('button', { name: 'Wrap in a frame', exact: true });
    await node(vscode, 'A').click();
    await expect(hint).toBeVisible();
    await page.keyboard.press('Escape');
    await pullRange(vscode);
    await page.keyboard.press('Escape');
    await node(vscode, 'A').click();
    await expect(wrap).toBeVisible();
    await expect(hint).toHaveCount(0);

    await runCommand(vscode, 'Developer: Reload Webviews', 'Developer: Reload Webviews');
    // 読み込み直すと、何も選んでいない図に戻る
    await expect(wrap).toHaveCount(0);
    await expect(node(vscode, 'A')).toBeVisible();
    await node(vscode, 'A').click();
    await expect(wrap).toBeVisible();
    await expect(hint).toHaveCount(0);
    expect(vscode.saved()).toBe(content);
  });
});

test.describe('ノードの色', () => {
  const content =
    'flowchart LR\r\n  A[甲]:::hot --> B{乙}\r\n  %% メモ\r\n  classDef hot fill:#123456,stroke-width:4px\r\n  style B stroke:#ff0000\r\n';
  test.use({ content });

  // @verifies SPEC-VIEW-026 SPEC-VIEW-027 SPEC-VSC-005
  test('ST-VSCODE-53 指定した色が図に出て、名前を変えても色の指定とコメントと改行を保つ', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram();
    const css = (selector: string, name: string) =>
      vscode.diagram
        .locator(selector)
        .evaluate((e, property) => getComputedStyle(e).getPropertyValue(property), name);
    const a = '.react-flow__node[data-id="A"] .shape';
    expect(await css(a, 'background-color')).toBe('rgb(18, 52, 86)');
    expect(await css(`${a} span`, 'color')).toBe('rgb(255, 255, 255)');
    expect(await css('.react-flow__node[data-id="B"] polygon', 'stroke')).toBe('rgb(255, 0, 0)');
    await expect(vscode.diagram.getByText(/not shown: stroke-width$/)).toBeVisible();
    await node(vscode, 'A').dblclick();
    const field = node(vscode, 'A').getByRole('textbox');
    await field.fill('東');
    await field.press('Enter');
    await expect(node(vscode, 'A')).toHaveText('東');
    expect(await css(a, 'background-color')).toBe('rgb(18, 52, 86)');
    await expectSaved(vscode, content.replace('甲', '東'));
  });
});

test.describe('ミニマップ', () => {
  const content = `flowchart LR\r\n${Array.from({ length: 20 }, (_, i) => `  N${i} --> N${i + 1}\r\n`).join('')}  %% メモ\r\n`;
  test.use({ content });

  // @verifies SPEC-VIEW-028 SPEC-VIEW-029 SPEC-VSC-005
  test('ST-VSCODE-54 ミニマップを開いて押した所へ移り、本文は変わらない', async ({ vscode }) => {
    await vscode.waitForDiagram();
    const { diagram } = vscode;
    const button = diagram.getByRole('button', { name: 'Minimap', exact: true });
    const map = diagram.getByRole('img', { name: 'Minimap' });
    await button.click();
    await expect(map.locator('[data-id]')).toHaveCount(21);
    for (let i = 0; i < 6; i++) await diagram.getByRole('button', { name: 'Zoom In' }).click();
    const { x, y } = await centerOf(map.locator('[data-id="N20"]'));
    await vscode.page.mouse.click(x, y);
    await expect(node(vscode, 'N20')).toBeInViewport({ ratio: 0.99 });
    await expect(node(vscode, 'N0')).not.toBeInViewport();
    await button.click();
    await expect(map).toHaveCount(0);
    await expect(vscode.page.locator('.tab.dirty')).toHaveCount(0);
    await expectSaved(vscode, content);
  });
});

test.describe('プレゼンモード', () => {
  const content = 'flowchart TD\r\n  A[甲] --> B[乙]\r\n';
  test.use({ content });

  // @verifies SPEC-VIEW-044 SPEC-VIEW-045 SPEC-VIEW-047
  test('ST-VSCODE-77 押したものだけを強調し、図からは変えられず、Escape で編集に戻る', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram();
    const { diagram, page } = vscode;
    const add = diagram.getByRole('button', { name: 'Add a rectangle node' });
    await press(diagram.getByRole('button', { name: 'Present', exact: true }));
    await expect(add).toHaveCount(0);
    await node(vscode, 'A').click();
    await expect(node(vscode, 'A').locator('.shape')).toHaveClass(/selected/);
    await expect(diagram.locator('.selection-bar')).toHaveCount(0);
    await page.keyboard.press('Delete');
    await node(vscode, 'A').dblclick();
    await expect(diagram.locator('.react-flow textarea')).toHaveCount(0);

    // コードの変更は届き、図からの Ctrl+Z では戻らない
    await codeLine(vscode, '乙').click();
    await page.keyboard.press('Control+End');
    await page.keyboard.insertText('  B --> C[丙]');
    await expect(node(vscode, 'C')).toHaveText('丙');
    await node(vscode, 'A').click();
    await page.keyboard.press('Control+Z');
    await page.waitForTimeout(500);
    await expect(node(vscode, 'C')).toHaveText('丙');

    await page.keyboard.press('Escape');
    await expect(add).toBeVisible();
    await expectSaved(vscode, `${content}  B --> C[丙]`);
    await rename(vscode, 'A', '新');
    await expectSaved(vscode, `${content.replace('甲', '新')}  B --> C[丙]`);
  });
});

test.describe('図の向き', () => {
  const content =
    '%% LR\r\ngraph TD\r\n  A[LR] --> B\r\n  subgraph S\r\n    direction TB\r\n    C\r\n  end\r\n  B@{ x: 200, y: 300 }\r\n';
  test.use({ content });

  // @verifies SPEC-EDIT-022 SPEC-EDIT-023 SPEC-EDIT-024 SPEC-VSC-005
  test('ST-VSCODE-55 向きを変えると知らせが残り、元に戻せて、ほかの所を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram();
    const { diagram, page } = vscode;
    const direction = diagram.getByRole('combobox', { name: 'Direction', exact: true });
    await expect(direction).toHaveValue('TD');
    await direction.selectOption('LR');
    await expect(direction).toHaveValue('LR');
    const kept = diagram.getByText(/^Nodes you placed by hand stay where they are/);
    await expect(kept).toBeVisible();
    // 書き換えた本文がエディタから戻ってきても、知らせは消えない
    await page.waitForTimeout(1_000);
    await expect(kept).toBeVisible();
    await expectSaved(vscode, content.replace('graph TD', 'graph LR'));
    await page.keyboard.press('Control+Z');
    await expect(direction).toHaveValue('TD');
    await expect(kept).toHaveCount(0);
    await expectSaved(vscode, content);
  });
});

test.describe('マインドマップの枝', () => {
  const content = 'mindmap\r\n  root((中心))\r\n    A[四角]\r\n      B\r\n    %% メモ\r\n    C\r\n';
  test.use({ content });

  // @verifies SPEC-MIND-009 SPEC-VSC-005
  test('ST-VSCODE-56 枝から引いて新しい枝を生やし、名前を付け、ほかの所を保って保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Export SVG');
    const { diagram, page } = vscode;
    await node(vscode, 'n:A').hover();
    const from = await centerOf(node(vscode, 'n:A').locator('.react-flow__handle-bottom.source'));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 10, from.y + 120, { steps: 8 });
    await expect(diagram.locator('.sprout')).toHaveText('+ Child');
    await page.mouse.up();
    const field = diagram.getByRole('textbox');
    await expect(field).toBeFocused();
    await field.fill('東');
    await field.press('Enter');
    await expect(node(vscode, 'n:東')).toHaveText('東');
    await expectSaved(vscode, content.replace('      B\r\n', '      B\r\n      東\r\n'));
  });

  // @verifies SPEC-MIND-011 SPEC-VSC-005
  test('ST-VSCODE-57 親子の枝を入れ替え、下の枝とコメントと改行を保って保存し、元に戻す', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Export SVG');
    await node(vscode, 'n:A').click();
    await node(vscode, 'n:B').click({ modifiers: ['Shift'] });
    await vscode.diagram.getByRole('button', { name: 'Swap', exact: true }).click();
    await expectSaved(
      vscode,
      content.replace('    A[四角]\r\n      B\r\n', '    B\r\n      A[四角]\r\n'),
    );
    await vscode.page.keyboard.press('Control+Z');
    await expectSaved(vscode, content);
  });

  // @verifies SPEC-MIND-012 SPEC-MIND-013 SPEC-VSC-005
  test('ST-VSCODE-60 枝を閉じても本文は変わらず、閉じた枝を移すと、隠れた枝も一緒に保存する', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Export SVG');
    const { diagram } = vscode;
    await diagram.getByRole('button', { name: 'Collapse', exact: true }).last().click();
    await expect(node(vscode, 'n:B')).toHaveCount(0);
    await expect(
      diagram.getByRole('button', { name: 'Expand (hidden branches: 1)', exact: true }),
    ).toBeVisible();
    await expectSaved(vscode, content);
    await diagram.getByRole('button', { name: 'Re-center', exact: true }).click();
    await expect(diagram.getByRole('button', { name: 'Re-center', exact: true })).toHaveCount(0);
    await expectSaved(vscode, content);

    const from = await centerOf(node(vscode, 'n:A'));
    const to = await centerOf(node(vscode, 'n:C'));
    await vscode.page.mouse.move(from.x, from.y);
    await vscode.page.mouse.down();
    await vscode.page.mouse.move(to.x, to.y, { steps: 10 });
    await vscode.page.mouse.up();
    await expectSaved(
      vscode,
      'mindmap\r\n  root((中心))\r\n    %% メモ\r\n    C\r\n      A[四角]\r\n        B\r\n',
    );
    await expect(node(vscode, 'n:B')).toHaveCount(0);
  });
});

test.describe('状態遷移図の枠', () => {
  const content =
    'stateDiagram-v2\r\n  state "既存の枠" as G {\r\n    A\r\n  }\r\n  %% メモ\r\n  s1 : 新しい状態\r\n  s1 --> A\r\n';
  test.use({ content });

  // @verifies SPEC-GROUP-009 SPEC-VSC-005
  test('ST-VSCODE-58 状態を今ある枠へ引いて入れ、コメントと改行を保って保存し、元に戻す', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Export SVG');
    const { diagram, page } = vscode;
    const from = await centerOf(node(vscode, 's1'));
    const to = await node(vscode, 'G').boundingBox();
    if (!to) throw new Error('見えない');
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x + 5, to.y + to.height - 5, { steps: 8 });
    await expect(diagram.locator('.react-flow__node-frame.landing')).toHaveCount(1);
    await page.mouse.up();
    await expectSaved(
      vscode,
      content
        .replace('  s1 : 新しい状態\r\n', '')
        .replace('    A\r\n', '    A\r\n    s1 : 新しい状態\r\n'),
    );
    await page.keyboard.press('Control+Z');
    await expectSaved(vscode, content);
  });
});

test.describe('状態遷移図の枠の移動', () => {
  const content =
    'stateDiagram-v2\r\n  state "先" as T {\r\n    C\r\n  }\r\n  %% メモ\r\n  state "動かす" as F {\r\n    %% 中\r\n    A --> B\r\n  }\r\n  F --> C\r\n';
  test.use({ content });

  // @verifies SPEC-GROUP-011 SPEC-VSC-005
  test('ST-VSCODE-59 枠を別の枠へ引いて入れ、コメントと改行を保って保存し、元に戻す', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Export SVG');
    const { diagram, page } = vscode;
    const from = await centerOf(diagram.locator('.react-flow__node-caption[data-id$="F"]'));
    const to = await node(vscode, 'T').boundingBox();
    if (!to) throw new Error('見えない');
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x + 5, to.y + to.height - 5, { steps: 8 });
    await expect(diagram.locator('.react-flow__node-frame.landing')).toHaveCount(1);
    await page.mouse.up();
    await expectSaved(
      vscode,
      'stateDiagram-v2\r\n  state "先" as T {\r\n    C\r\n    state "動かす" as F {\r\n      %% 中\r\n      A --> B\r\n    }\r\n  }\r\n  %% メモ\r\n  F --> C\r\n',
    );
    await page.keyboard.press('Control+Z');
    await expectSaved(vscode, content);
  });
});

test.describe('ノードの複製', () => {
  const content = 'flowchart TD\r\n  A{判断}\r\n  A@{ x: 100, y: 100 }\r\n  %% メモ\r\n';
  test.use({ content });

  // @verifies SPEC-EDIT-030 SPEC-VSC-005
  test('ST-VSCODE-80 ノードをコピーして貼り付け、保存して一度で取り消す', async ({ vscode }) => {
    await vscode.waitForDiagram('Export SVG');
    await node(vscode, 'A').click();
    const button = (name: string) => vscode.diagram.getByRole('button', { name, exact: true });
    await button('Copy').click();
    await button('Paste').click();
    await expectSaved(
      vscode,
      content.replace('  %%', '  N1{判断}\r\n  N1@{ x: 132, y: 132 }\r\n  %%'),
    );
    await vscode.page.keyboard.press('Control+Z');
    await expectSaved(vscode, content);
  });
});

/** コマンドパレットで `query` を探し、`title` のコマンドを動かす */
async function runCommand({ page }: Workbench, query: string, title: string) {
  const input = page.locator('.quick-input-widget input[type="text"]');
  const row = page.locator('.quick-input-widget .monaco-list-row', { hasText: title }).first();
  // 起動した直後は、開いた欄が閉じたり、拡張機能のコマンドがまだ載っていなかったりするので、開き直す
  await expect(async () => {
    if (await input.isVisible()) await page.keyboard.press('Escape');
    await page.keyboard.press('F1');
    await input.fill(`>${query}`, { timeout: 2_000 });
    await row.click({ trial: true, timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  // 画面が重いと、クリックが届いた後に時間切れになることがある。やり直すと 2 回動くので、押すのは 1 度だけにする
  await row.click();
}

/** 列ごとの、タブの名前。名前のない文書のタブには本文の 1 行目が見えるので、読み上げ用の名前を使う */
const columns = ({ page }: Workbench) =>
  page
    .locator('.editor-group-container')
    .evaluateAll((all) =>
      all.map((g) =>
        [...g.querySelectorAll('.tab')].map((t) =>
          (t.getAttribute('aria-label') ?? '').replace(/, [^,]*\d+$/, ''),
        ),
      ),
    );

/**
 * 面が開き終わるまで待つ。開いている途中は、カーソルが図に入ったり外れたりする。その間に押したキーは効かず、
 * 出かけたコマンドの欄が閉じて、その後もキーが効かなくなることがある
 */
async function boardOpened({ page }: Workbench) {
  // 本文が書かれた後に、カーソルが図に移る
  await expect(page.getByRole('tab', { name: /^Explorer.* unsaved file/ })).toBeVisible({
    timeout: 30_000,
  });
  // 図の中のカーソルは、ほかの窓が前に出ても外れるので、外側の枠で見分ける
  const isOpened = () =>
    page.evaluate(() => !!document.activeElement?.matches('iframe.webview.ready'));
  await expect(async () => {
    for (let i = 0; i < 10; i++) {
      expect(await isOpened()).toBe(true);
      await page.waitForTimeout(100);
    }
  }).toPass({ timeout: 30_000 });
}

/** コマンドで空の面を開く */
async function openBoard(vscode: Workbench) {
  await runCommand(vscode, 'brainstorm', 'Canvext for Mermaid: New Brainstorming Board');
  await expect(vscode.page.getByRole('tab', { name: 'Diagram Editor: Untitled-1' })).toBeVisible({
    timeout: 30_000,
  });
  await boardOpened(vscode);
}

/** 図の何もない所に、付箋を書く */
async function writeNote({ diagram }: Workbench, label: string) {
  const field = diagram.locator('.draft-note textarea');
  await expect(async () => {
    if (!(await field.isVisible()))
      await diagram.locator('.react-flow__pane').dblclick({ position: { x: 200, y: 300 } });
    await expect(field).toBeFocused({ timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
  await field.fill(label);
  await field.press('Enter');
  await expect(diagram.locator('.react-flow__node')).toHaveText(label);
}

/** 保存先を選ぶ画面で、名前を `name` に変えて保存する */
async function saveAs(vscode: Workbench, name: string) {
  const { read } = vscode;
  const input = saveField(vscode);
  await expect(input).toHaveValue(/[\\/]work[\\/][^\\/]+\.mmd$/);
  await input.fill((await input.inputValue()).replace(/[^\\/]*$/, name));
  await input.press('Enter');
  await expect.poll(() => read(name)?.toString('utf8') ?? '').not.toBe('');
}

test.describe('新しいブレストの面', () => {
  test.use({ settings: { 'canvextMermaid.openAutomatically': false } });

  // @verifies SPEC-VSC-020 SPEC-VSC-021 SPEC-VSC-006 SPEC-EDIT-029
  test('ST-VSCODE-68 コマンドで空の面を開き、付箋を書いて、保存先を選んで .mmd にする', async ({
    vscode,
  }) => {
    const { page, diagram, read } = vscode;
    await openBoard(vscode);
    // 裏でコードのタブが開くなら、少し遅れて開く
    await page.waitForTimeout(1500);
    expect(await columns(vscode)).toEqual([['sample.mmd', 'Diagram Editor: Untitled-1']]);
    await writeNote(vscode, '思いつき');
    await page.keyboard.press('Control+Z');
    await expect(diagram.locator('.react-flow__node')).toHaveCount(0);
    // 戻しすぎても、見出しは消えず、やり直せる
    await page.keyboard.press('Control+Z');
    await page.waitForTimeout(500);
    await page.keyboard.press('Control+Y');
    await expect(diagram.locator('.react-flow__node')).toHaveText('思いつき');

    // 保存先を選ばずにやめても、書いたものは残る
    const input = page.locator('.quick-input-widget input[type="text"]');
    await page.keyboard.press('Control+S');
    await expect(input).toHaveValue(/\.mmd$/);
    await page.keyboard.press('Escape');
    await expect(input).toBeHidden();
    await expect(diagram.locator('.react-flow__node')).toHaveText('思いつき');

    await diagram.locator('.react-flow__node').click();
    await page.keyboard.press('Control+S');
    await saveAs(vscode, 'ideas.mmd');
    expect(read('ideas.mmd')?.toString('utf8')).toMatch(
      /^flowchart TD\r?\n {2}N1\[思いつき\]\r?\n {2}N1@\{ x: \d+, y: \d+ \}\r?\n$/,
    );
    // 図は消えず、コードの隣に出て、そのまま続けられる
    await expect
      .poll(() => columns(vscode))
      .toEqual([['sample.mmd', 'ideas.mmd'], ['Diagram Editor: ideas.mmd']]);
    await expect(diagram.locator('.react-flow__node')).toHaveText('思いつき');
    await diagram.locator('.react-flow__node').click();
    await page.keyboard.press('Delete');
    await page.keyboard.press('Control+S');
    await expect.poll(() => read('ideas.mmd')?.toString('utf8').trim()).toBe('flowchart TD');
  });
});

// @verifies SPEC-VSC-020 SPEC-VSC-021
test('ST-VSCODE-69 図を自動で開く設定でも、保存した後の列は 2 つのままにする', async ({
  vscode,
}) => {
  const { page } = vscode;
  await vscode.waitForDiagram();
  await openBoard(vscode);
  await runCommand(vscode, 'File: Save', 'File: Save');
  await saveAs(vscode, 'ideas.mmd');
  const expected = [
    ['sample.mmd', 'ideas.mmd'],
    ['Diagram Editor: sample.mmd', 'Diagram Editor: ideas.mmd'],
  ];
  await expect.poll(() => columns(vscode)).toEqual(expected);
  // 遅れて列が増えない
  await page.waitForTimeout(1500);
  expect(await columns(vscode)).toEqual(expected);
});

// @verifies SPEC-VSC-021
test('ST-VSCODE-70 面のコードを横に開いて書き、コードから保存しても、古い図を残さない', async ({
  vscode,
}) => {
  const { page, read } = vscode;
  await vscode.waitForDiagram();
  await openBoard(vscode);
  await runCommand(vscode, 'Open Code to the Side', 'Canvext for Mermaid: Open Code to the Side');
  const line = page.locator('.monaco-editor .view-line', { hasText: 'flowchart TD' }).last();
  await expect(line).toBeVisible();
  await line.click();
  await page.keyboard.press('Control+End');
  await page.keyboard.insertText('  Q[字]');
  await page.keyboard.press('Control+S');
  await saveAs(vscode, 'ideas.mmd');
  expect(read('ideas.mmd')?.toString('utf8')).toContain('  Q[字]');
  await expect
    .poll(async () => (await columns(vscode)).flat().sort())
    .toEqual([
      'Diagram Editor: ideas.mmd',
      'Diagram Editor: sample.mmd',
      'ideas.mmd',
      'sample.mmd',
    ]);
});

test.describe('文字の中の URL を開く', () => {
  const content = 'mindmap\r\n  Root\r\n    ["https://example.com/a?tab=b"]\r\n';
  // 信頼済みのフォルダでは、尋ねずに本物のブラウザで開く。テストで外へつながないように、いつも尋ねさせる
  test.use({
    content,
    settings: { 'workbench.trustedDomains.promptInTrustedWorkspace': true },
  });

  // @verifies SPEC-VIEW-051
  test('ST-VSCODE-79 図の URL の印を押すと、外のブラウザで開くかを VS Code が尋ねる', async ({
    vscode,
  }) => {
    await vscode.waitForDiagram('Export SVG');
    const { diagram, page } = vscode;
    const link = diagram.getByRole('link', { name: 'Open https://example.com/a?tab=b' });
    const dialog = page.getByRole('dialog').filter({ hasText: 'external website' });
    // VS Code は、図の画面にカーソルがないと、リンクのクリックを捨てる。開いた直後は、カーソルがコードに戻る動きと
    // 重なることがあるので、尋ねられるまで押し直す
    await expect(async () => {
      if (!(await dialog.isVisible())) await link.click({ timeout: 2_000 });
      await expect(dialog).toContainText('https://example.com/a?tab=b', { timeout: 3_000 });
    }).toPass({ timeout: 20_000 });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    expect(vscode.saved()).toBe(content);
  });
});
