import type { Locator, Page } from '@playwright/test';

export const editor = (page: Page) => page.getByRole('textbox', { name: 'Mermaid の本文' });
export const node = (page: Page, id: string) => page.locator(`.react-flow__node[data-id="${id}"]`);
export const edges = (page: Page) => page.locator('.react-flow__edge');

export async function write(page: Page, source: string) {
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText(source);
}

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
