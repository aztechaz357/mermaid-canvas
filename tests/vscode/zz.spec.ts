import { expect, test } from './fixtures.ts';

test.use({ content: 'classDiagram\r\n  class B\r\n  class C\r\n  B --> C\r\n' });
for (let i = 0; i < 24; i++)
  test(`zz ${i}`, async ({ vscode }) => {
    const { diagram, page } = vscode;
    await vscode.waitForDiagram('Add a class');
    await diagram.locator('.react-flow__node[data-id="C"]').click();
    await diagram.getByRole('button', { name: 'Wrap in a frame', exact: true }).click();
    const field = diagram.locator('textarea');
    await expect(field).toBeFocused();
    // 隣の VS Code が起動し終わるまで、編集欄を開いたままにする
    await page.waitForTimeout(2000 + (i % 3) * 1500);
    expect(await field.count()).toBe(1);
  });
