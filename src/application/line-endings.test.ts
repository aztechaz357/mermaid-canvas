import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { restoreEndings, toEditorText } from './line-endings.ts';

// @verifies SPEC-FILE-002
describe('UT-EOL 改行コードの維持', () => {
  it('編集欄では \\n にそろえ、BOM を外す', () => {
    expect(toEditorText('\uFEFFa\r\nb\rc\n')).toBe('a\nb\nc\n');
  });

  it.each([
    ['CRLF のファイルでは、足した行も CRLF', 'a\r\nb\r\n', 'a\nx\nb\n', 'a\r\nx\r\nb\r\n'],
    ['BOM を残す', '\uFEFFa\n', 'b\n', '\uFEFFb\n'],
    [
      '混ざっていても、触っていない行は変えない',
      'a\r\nb\nc\r\nd\n',
      'a\nB\nc\nd\n',
      'a\r\nB\r\nc\r\nd\n',
    ],
    ['末尾に足しても、前の行は変えない', 'a\nb\r\nc\r\nd', 'a\nb\nc\nd\ne', 'a\nb\r\nc\r\nd\r\ne'],
    ['改行のないファイルでは \\n', 'a', 'a\nb', 'a\nb'],
    ['新しいファイルでは \\n', '', 'a\nb', 'a\nb'],
    ['空にできる', 'a\r\n', '', ''],
  ])('%s', (_name, original, text, expected) => {
    expect(restoreEndings(original, text)).toBe(expected);
  });

  const document = fc
    .array(fc.tuple(fc.constantFrom('', 'a', 'b', '図'), fc.constantFrom('\n', '\r\n', '\r')), {
      maxLength: 8,
    })
    .chain((lines) =>
      fc.constantFrom('', 'z').map((last) => lines.map(([t, e]) => t + e).join('') + last),
    );

  it('触っていなければ、元と完全に一致する', async () => {
    await fc.assert(
      fc.property(document, fc.boolean(), (body, bom) => {
        const original = (bom ? '\uFEFF' : '') + body;
        expect(restoreEndings(original, toEditorText(original))).toBe(original);
      }),
      { numRuns: 1000 },
    );
  });

  it('何を書いても、本文は変わらない', async () => {
    const text = document.map(toEditorText);
    await fc.assert(
      fc.property(document, text, (original, edited) => {
        expect(toEditorText(restoreEndings(original, edited))).toBe(edited);
      }),
      { numRuns: 1000 },
    );
  });
});
