import { expect, type Locator, type Page } from '@playwright/test';

export const editor = (page: Page) => page.getByRole('textbox', { name: 'Mermaid の本文' });
export const node = (page: Page, id: string) => page.locator(`.react-flow__node[data-id="${id}"]`);
export const edges = (page: Page) => page.locator('.react-flow__edge');

export async function write(page: Page, source: string) {
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText(source);
}

/** `target` の位置が落ち着くまで待つ。新しく出たものは、出た直後に、図の全体を収め直す動きでずれる */
export async function settled(target: Locator) {
  let last = '';
  await expect(async () => {
    const before = last;
    last = JSON.stringify(await target.boundingBox());
    expect(last).toBe(before);
  }).toPass({ intervals: [50] });
}

/**
 * はじめの見本の図が消えるまで待つ。見本にも A・B・C があるので、書き換えた直後に待たずに押すと、
 * 古い図を押し、途中で図が入れ替わる。見本にしかない D で見分けるので、D のある図には使えない
 */
export const sampleGone = (page: Page) => expect(node(page, 'D')).toHaveCount(0);

/** 編集欄の本文。 */
export async function source(page: Page): Promise<string> {
  return (await page.locator('.cm-line').allTextContents()).join('\n');
}

/** 絵を並べて 1 つを選ぶ欄で、`name` を選ぶ。 */
export const pick = (set: Locator, name: string) =>
  set.getByRole('button', { name, exact: true }).click();
/** 絵を並べて 1 つを選ぶ欄の、今のもの。 */
export const picked = (set: Locator) => set.locator('[aria-pressed="true"]');
/** 続けて押せるように、中のボタンを押した欄は、ポインターが出るまで動かない。欄の外へ出す */
export const leaveBar = (page: Page) => page.mouse.move(0, 0);
