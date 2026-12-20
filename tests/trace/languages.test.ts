import { describe, expect, it } from 'vitest';
import {
  findMissingWords,
  findShapeDifference,
  hasJapanese,
  localize,
  nameOf,
  translateTests,
} from '../../spec/tools/languages.ts';

const words = { en: 'Limit', ja: '上限' };
const test = { id: 'UT-A', title: '計算', file: 'a.test.ts', specs: [], details: ['%s は断る'] };

// @verifies SPEC-LANG-005
describe('UT-WORDS 文書の英語と日本語', () => {
  it('組になった文から、片方の言語を選ぶ', () => {
    const raw = { id: 'X', value: 5, specs: [{ text: words }] };
    expect(localize(raw, 'en')).toEqual({ id: 'X', value: 5, specs: [{ text: 'Limit' }] });
    expect(localize(raw, 'ja')).toEqual({ id: 'X', value: 5, specs: [{ text: '上限' }] });
  });

  it.each([
    ['組になっていない文', { id: 'X', text: '上限' }],
    ['日本語のない文', { id: 'X', text: { en: 'Limit' } }],
    ['英語が空の文', { id: 'X', text: { en: '', ja: '上限' } }],
    ['英語の側に日本語のある文', { id: 'X', text: { en: '上限', ja: '上限' } }],
    ['組になっていない単位', { id: 'X', unit: '倍' }],
  ])('%sを見つける', (_name, item) => {
    expect(findMissingWords({ requirements: [item] })).toEqual([
      `X: ${'unit' in item ? 'unit' : 'text'} に、英語と日本語の両方がない`,
    ]);
  });

  it('そろっていれば、何も言わない', () => {
    expect(findMissingWords({ id: 'X', title: words, unit: 'px', value: 5 })).toEqual([]);
  });

  it('テストの名前を英語にし、訳のないものと、使わない訳を見つける', () => {
    const names = { 計算: 'Calculation', '… は断る': 'Rejects …' };
    expect(translateTests([test], names)).toEqual({
      tests: [{ ...test, title: 'Calculation', details: ['Rejects …'] }],
      problems: [],
    });
    expect(translateTests([test], { 計算: 'Calculation', 別: 'Other' }).problems).toEqual([
      'spec/test-names.en.yaml: 「… は断る」の訳がない',
      'spec/test-names.en.yaml: 「別」は使われていない',
    ]);
  });

  it('値の入る場所の記号を、名前から除く', () => {
    expect(nameOf('%s')).toBe('値を変えて繰り返す確認');
    expect(nameOf('%s から %s')).toBe('… から …');
  });

  it('英語版と日本語版で、見出し・表・箇条書き・図の並びが違う場所を見つける', () => {
    const ja = '# 題\n\n- 一\n- 二\n\n```ts\n| x\n```\n\n| a |\n|---|\n';
    expect(findShapeDifference('# T\n\n- 1\n- 2\n\n```ts\n| y\n```\n\n| b |\n|---|\n', ja)).toBe(
      null,
    );
    expect(findShapeDifference('# T\n\n- 1\n\n```ts\n```\n', ja)).toBe(5);
    expect(findShapeDifference('# T\n', ja)).toBe(2);
  });

  it('切り替えの「日本語」は、英語版に残っていてよい', () => {
    expect(hasJapanese('**English** | [日本語](a.ja.md)')).toBe(false);
    expect(hasJapanese('Add 四角')).toBe(true);
  });
});
