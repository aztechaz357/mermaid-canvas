import type { Page } from '@playwright/test';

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
