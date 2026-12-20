import { describe, expect, it } from 'vitest';
import { imageFileName } from './image-file.ts';

// @verifies SPEC-EXPORT-001 SPEC-EXPORT-005 SPEC-VSC-009 SPEC-VSC-010
describe('UT-IMAGE 画像のファイル名', () => {
  it.each([
    ['拡張子を替える', 'sample.mmd', 'canvas', 'svg', 'sample.svg'],
    [
      'Mermaid で描いたものは、名前で見分けられる',
      'sample.mmd',
      'mermaid',
      'png',
      'sample-mermaid.png',
    ],
    ['最後の拡張子だけを替える', 'a.b.mermaid', 'canvas', 'png', 'a.b.png'],
    ['名前のない図', null, 'canvas', 'svg', 'diagram.svg'],
    ['拡張子だけの名前', '.mmd', 'canvas', 'svg', 'diagram.svg'],
  ] as const)('%s', (_name, source, drawnBy, format, expected) => {
    expect(imageFileName(source, { drawnBy, format })).toBe(expected);
  });
});
