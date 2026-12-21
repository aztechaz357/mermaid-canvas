import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyEdits, type TextEdit } from '../domain/text-edit.ts';
import { blockAt, blockText, mermaidBlocks, outerEdits, trackLine } from './markdown-block.ts';

const md = (...lines: string[]) => `${lines.join('\n')}\n`;
const at = (start: number, end: number, insert: string): TextEdit => ({
  range: { start, end },
  insert,
});

// @verifies SPEC-VSC-014
describe('UT-MDBLOCK Markdown の中の mermaid のブロックを探す', () => {
  it('mermaid のブロックだけを、開く行と一緒に返す。ほかの言語や、コードの中の ``` は数えない', () => {
    const text = md(
      '# 設計',
      '```mermaid',
      'flowchart TD',
      '  A --> B',
      '```',
      '',
      '````md',
      '```mermaid',
      'graph LR',
      '```',
      '````',
      '~~~ mermaid',
      'sequenceDiagram',
      '~~~',
      '```js',
      'x',
      '```',
    );
    const blocks = mermaidBlocks(text);
    expect(blocks.map((b) => [b.openLine, b.closeLine])).toEqual([
      [1, 4],
      [11, 13],
    ]);
    expect(blocks.map((b) => blockText(text, b))).toEqual([
      'flowchart TD\n  A --> B\n',
      'sequenceDiagram\n',
    ]);
  });

  it('字下げしたブロックと、箇条書きの中のブロックは、字下げを外して読む', () => {
    const text = md(
      '- 図:',
      '  ```mermaid',
      '  flowchart TD',
      '',
      '    A --> B',
      '  ```',
      '1. ```mermaid',
      '   graph LR',
      '   ```',
    );
    const blocks = mermaidBlocks(text);
    expect(blocks.map((b) => blockText(text, b))).toEqual([
      'flowchart TD\n\n  A --> B\n',
      'graph LR\n',
    ]);
  });

  it('閉じていないブロックは、文書の終わりまで', () => {
    const text = md('```mermaid', 'flowchart TD', '  A');
    const [block] = mermaidBlocks(text);
    expect(blockText(text, block ?? { openLine: 0, closeLine: 0, indent: 0 })).toBe(
      'flowchart TD\n  A\n',
    );
  });

  it('行を指すと、その行を含むブロックを返す。外なら null', () => {
    const text = md('前', '```mermaid', 'flowchart TD', '```', '後');
    expect(blockAt(text, 1)?.openLine).toBe(1);
    expect(blockAt(text, 3)?.openLine).toBe(1);
    expect(blockAt(text, 0)).toBeNull();
    expect(blockAt(text, 4)).toBeNull();
  });
});

// @verifies SPEC-VSC-015
describe('UT-MDEDIT 図からの書き換えを、Markdown のブロックの中に戻す', () => {
  const text = md(
    '前の文',
    '- 箇条',
    '  ```mermaid',
    '  flowchart TD',
    '    A --> B',
    '  ```',
    '後の文',
  );
  const [block] = mermaidBlocks(text);
  if (!block) throw new Error('ブロックがない');
  const inner = blockText(text, block);

  it.each([
    ['行の中を変える', [at(19, 20, 'C')]],
    ['最後に行を足す', [at(inner.length, inner.length, '  C --> D\n')]],
    ['行の頭に行を足す', [at(13, 13, '  C\n')]],
    ['行を消す', [at(13, 23, '')]],
    ['すべてを書き換える', [at(0, inner.length, 'graph LR\n  X\n')]],
  ])('%s', (_, edits) => {
    const after = applyEdits(text, outerEdits(text, block, edits));
    const [moved] = mermaidBlocks(after);
    expect(moved && blockText(after, moved)).toBe(applyEdits(inner, edits));
    expect(after.startsWith('前の文\n- 箇条\n  ```mermaid\n')).toBe(true);
    expect(after.endsWith('  ```\n後の文\n')).toBe(true);
  });

  it('最後の改行まで消しても、閉じる行は別の行に残る', () => {
    const after = applyEdits(text, outerEdits(text, block, [at(1, inner.length, '')]));
    expect(after).toBe(md('前の文', '- 箇条', '  ```mermaid', '  f', '  ```', '後の文'));
  });

  it('どう書き換えても、ブロックの外は変わらず、中は書き換えたとおりになる', async () => {
    const line = fc.stringMatching(/^[a-z >-]{0,6}$/);
    const edit = fc
      .tuple(fc.nat(inner.length), fc.nat(inner.length), fc.array(line, { maxLength: 3 }))
      .map(([a, b, lines]) =>
        at(Math.min(a, b), Math.max(a, b), lines.map((l) => `${l}\n`).join('')),
      );
    await fc.assert(
      fc.property(edit, (e) => {
        const after = applyEdits(text, outerEdits(text, block, [e]));
        const [moved] = mermaidBlocks(after);
        const expected = applyEdits(inner, [e]).replace(/[^\n]$/, '$&\n');
        expect(moved && blockText(after, moved)).toBe(expected);
        expect(after.slice(0, 21)).toBe(text.slice(0, 21));
        expect(after.endsWith('  ```\n後の文\n')).toBe(true);
      }),
      { numRuns: 500 },
    );
  });
});

// @verifies SPEC-VSC-016
describe('UT-MDTRACK 本文が変わっても、同じブロックを追いかける', () => {
  it.each([
    ['前に 2 行足す', 10, [{ startLine: 0, endLine: 0, lines: 2 }], 12],
    ['前の 3 行を消す', 10, [{ startLine: 2, endLine: 5, lines: 0 }], 7],
    ['後ろを変える', 10, [{ startLine: 20, endLine: 22, lines: 5 }], 10],
    ['同じ行の中を変える', 10, [{ startLine: 10, endLine: 10, lines: 0 }], 10],
    ['開く行ごと消す', 10, [{ startLine: 8, endLine: 12, lines: 1 }], 8],
    [
      '後ろから順に 2 か所',
      10,
      [
        { startLine: 15, endLine: 15, lines: 1 },
        { startLine: 1, endLine: 1, lines: 1 },
      ],
      11,
    ],
  ])('%s', (_, line, changes, expected) => {
    expect(trackLine(line, changes)).toBe(expected);
  });
});
