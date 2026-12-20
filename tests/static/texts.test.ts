import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const JAPANESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;
const QUOTED = String.raw`('(?:[^'\\]|\\.)*'|\x60(?:[^\x60\\]|\\.)*\x60)`;
/** 英語と日本語を組にした `text('…', '…')`。 */
const PAIR = new RegExp(String.raw`\btext\(\s*${QUOTED},\s*${QUOTED},?\s*\)`, 'g');

const withoutComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');

// @verifies SPEC-LANG-003
describe('SA-TEXT 画面に出す文字は、英語と日本語の両方を書く', () => {
  const files = globSync('src/**/*.{ts,tsx}').filter((f) => !f.includes('.test.'));
  const pairs = files.flatMap((file) =>
    [...withoutComments(readFileSync(file, 'utf8')).matchAll(PAIR)].map(
      ([, en = '', ja = '']) => [file, en, ja] as const,
    ),
  );

  it('組にしていない日本語が、コードにない', () => {
    const found = files.flatMap((file) =>
      withoutComments(readFileSync(file, 'utf8'))
        .replace(PAIR, '')
        .split('\n')
        .filter((line) => JAPANESE.test(line))
        .map((line) => `${file}: ${line.trim()}`),
    );
    expect(found).toEqual([]);
  });

  it('英語の側に日本語がなく、どちらも空でない', () => {
    expect(pairs.length).toBeGreaterThan(50);
    expect(
      pairs.filter(([, en, ja]) => JAPANESE.test(en) || en.length < 3 || ja.length < 3),
    ).toEqual([]);
  });

  it('差し込む値は、両方の言語で同じ', () => {
    const inserted = (s: string) => (s.match(/\$\{[^}]*\}/g) ?? []).sort();
    for (const [, en, ja] of pairs) expect(inserted(en), en).toEqual(inserted(ja));
  });

  it('拡張機能の説明・コマンド・設定も、両方の言語にある', () => {
    const manifest = readFileSync('extension/package.json', 'utf8');
    const read = (file: string): Record<string, string> =>
      JSON.parse(readFileSync(`extension/${file}`, 'utf8'));
    const [en, ja] = [read('package.nls.json'), read('package.nls.ja.json')];
    const used = [...manifest.matchAll(/"%([^%"]+)%"/g)].map(([, key]) => key);
    expect(manifest).not.toMatch(JAPANESE);
    expect(JSON.stringify(en)).not.toMatch(JAPANESE);
    expect(Object.keys(en).sort()).toEqual([...new Set(used)].sort());
    expect(Object.keys(ja).sort()).toEqual(Object.keys(en).sort());
  });
});
