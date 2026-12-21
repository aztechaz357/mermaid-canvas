import { describe, expect, it } from 'vitest';
import type { Text } from '../domain/text.ts';
import { applyEdits, type TextEdit } from '../domain/text-edit.ts';
import type { HostDocument } from './document-link.ts';
import { blockDocument } from './markdown-link.ts';

const md = (...lines: string[]) => `${lines.join('\n')}\n`;
const at = (start: number, end: number, insert: string): TextEdit => ({
  range: { start, end },
  insert,
});

function outer(text: string) {
  const log = { text, done: [] as string[], warned: [] as Text[] };
  const document: HostDocument = {
    getText: () => log.text,
    replace: async (edits) => {
      log.text = applyEdits(log.text, edits);
      return true;
    },
    save: async () => {
      log.done.push('save');
    },
    saveImage: async () => {
      log.done.push('image');
    },
    undo: async () => {
      log.done.push('undo');
    },
    redo: async () => {
      log.done.push('redo');
    },
  };
  return { log, document };
}

const SOURCE = md(
  '# 図',
  '```mermaid',
  'flowchart TD',
  '  A',
  '```',
  '',
  '```mermaid',
  'graph LR',
  '  X',
  '```',
);

// @verifies SPEC-VSC-015 SPEC-VSC-016 SPEC-VSC-017
describe('UT-MDLINK 図の画面を、Markdown の 1 つのブロックにつなぐ', () => {
  it('選んだブロックの中だけを見せ、書き換える。ほかは変わらない', async () => {
    const { log, document } = outer(SOURCE);
    const block = blockDocument(document, 7, (reason) => log.warned.push(reason));
    expect(block.document.getText()).toBe('graph LR\n  X\n');
    expect(await block.document.replace([at(9, 13, '  Y\n')])).toBe(true);
    expect(log.text).toBe(SOURCE.replace('  X\n```\n', '  Y\n```\n'));
    expect(log.text.startsWith(md('# 図', '```mermaid', 'flowchart TD', '  A', '```'))).toBe(true);
  });

  it('前に行が増えても、同じブロックを追いかける', () => {
    const { log, document } = outer(SOURCE);
    const block = blockDocument(document, 1, (reason) => log.warned.push(reason));
    log.text = `前書き\n\n${log.text}`;
    block.changed([{ startLine: 0, endLine: 0, lines: 2 }]);
    expect(block.document.getText()).toBe('flowchart TD\n  A\n');
  });

  it('ブロックが消えたら、書き換えずに理由を出す。図は前のまま', async () => {
    const { log, document } = outer(SOURCE);
    const block = blockDocument(document, 6, (reason) => log.warned.push(reason));
    log.text = md('# 図', '```mermaid', 'flowchart TD', '  A', '```');
    block.changed([{ startLine: 5, endLine: 10, lines: 0 }]);
    expect(block.document.getText()).toBe('graph LR\n  X\n');
    expect(await block.document.replace([at(0, 0, '%% x\n')])).toBe(false);
    expect(log.text).toBe(md('# 図', '```mermaid', 'flowchart TD', '  A', '```'));
    expect(log.warned.map((r) => r.ja)).toEqual([
      'mermaid のブロックが見つからないので、書き換えませんでした',
    ]);
  });

  it('別のブロックに切り替えられる', () => {
    const { log, document } = outer(SOURCE);
    const block = blockDocument(document, 1, (reason) => log.warned.push(reason));
    block.show(8);
    expect(block.document.getText()).toBe('graph LR\n  X\n');
  });

  it('保存・元に戻す・やり直し・画像は、Markdown の文書のものを使う', async () => {
    const { log, document } = outer(SOURCE);
    const { document: inner } = blockDocument(document, 1, () => {});
    await inner.save();
    await inner.undo();
    await inner.redo();
    await inner.saveImage({ drawnBy: 'canvas', format: 'svg', data: new Uint8Array() });
    expect(log.done).toEqual(['save', 'undo', 'redo', 'image']);
  });
});
