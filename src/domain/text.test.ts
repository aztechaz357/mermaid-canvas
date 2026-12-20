import { describe, expect, it } from 'vitest';
import { languageOf, say, text } from './text.ts';

// @verifies SPEC-LANG-001
describe('UT-LANG 言語を選ぶ', () => {
  it.each([
    ['ja', 'ja'],
    ['ja-JP', 'ja'],
    ['JA', 'ja'],
    ['en-US', 'en'],
    ['fr', 'en'],
    ['jam', 'en'],
    ['', 'en'],
  ] as const)('表示言語 %s なら %s', (tag, language) => {
    expect(languageOf(tag)).toBe(language);
  });

  it('組から選び、Mermaid が返す文は、そのまま出す', () => {
    expect(say(text('Save', '保存'), 'en')).toBe('Save');
    expect(say(text('Save', '保存'), 'ja')).toBe('保存');
    expect(say('Expected a message', 'ja')).toBe('Expected a message');
  });
});
