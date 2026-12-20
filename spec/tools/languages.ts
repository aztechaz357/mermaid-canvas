/** 文書の英語と日本語。片方の書き忘れを見つける。ファイルの読み書きはしない。 */
import type { Language } from '../../src/domain/text.ts';
import type { TestCase } from './trace.ts';

const JAPANESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;

/** 言語の名前としての「日本語」のほかに、日本語があるか。 */
export const hasJapanese = (text: string) => JAPANESE.test(text.replaceAll('日本語', ''));

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isPair = (value: unknown): value is Record<Language, unknown> =>
  isObject(value) && Object.keys(value).sort().join() === 'en,ja';

/** 英語と日本語の組を、すべて片方の言語の文にする。 */
export function localize(value: unknown, language: Language): unknown {
  if (Array.isArray(value)) return value.map((v) => localize(v, language));
  if (isPair(value)) return value[language];
  if (!isObject(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, localize(v, language)]));
}

/** 必ず両方の言語で書く項目。 */
const WORDS = new Set(['title', 'summary', 'text', 'reason', 'description']);

// @trace SPEC-LANG-005
/** 仕様の元データで、英語か日本語が欠けている項目。 */
export function findMissingWords(value: unknown, owner = ''): string[] {
  if (Array.isArray(value)) return value.flatMap((v) => findMissingWords(v, owner));
  if (!isObject(value)) return [];
  const name = String(value.id ?? value.group ?? value.name ?? owner);
  return Object.entries(value).flatMap(([key, v]) => {
    const isComplete = isPair(v) && Boolean(v.en) && Boolean(v.ja) && !hasJapanese(String(v.en));
    const isPlain = !WORDS.has(key) && typeof v !== 'object' && !hasJapanese(String(v));
    if (isComplete || isPlain) return [];
    if (WORDS.has(key) || typeof v !== 'object' || isPair(v)) {
      return [`${name}: ${key} に、英語と日本語の両方がない`];
    }
    return findMissingWords(v, name);
  });
}

/** 値を変えて繰り返すテストの名前から、値の入る場所の記号を除く。 */
export const nameOf = (detail: string) =>
  /^%\w$/.test(detail) ? '値を変えて繰り返す確認' : detail.replaceAll(/%\w/g, '…');

export const TEST_NAMES = 'spec/test-names.en.yaml';

// @trace SPEC-LANG-005
/** テストの名前は、コードには日本語で書く。`names` はその英訳。 */
export function translateTests(
  tests: readonly TestCase[],
  names: Readonly<Record<string, string>>,
): { tests: TestCase[]; problems: string[] } {
  const unused = new Set(Object.keys(names));
  const missing = new Set<string>();
  const translate = (name: string) => {
    unused.delete(name);
    const found = names[name];
    if (!found) missing.add(name);
    return found || name;
  };
  const translated = tests.map((t) => ({
    ...t,
    title: translate(t.title),
    ...(t.details ? { details: t.details.map((d) => translate(nameOf(d))) } : {}),
  }));
  const problems = [
    ...[...missing].map((name) => `${TEST_NAMES}: 「${name}」の訳がない`),
    ...[...unused].map((name) => `${TEST_NAMES}: 「${name}」は使われていない`),
  ];
  return { tests: translated, problems };
}

/** 見出し・表・箇条書き・囲みの並び。 */
function shapeOf(markdown: string): { kind: string; line: number }[] {
  let isFenced = false;
  return markdown.split(/\r?\n/).flatMap((text, i) => {
    const fence = /^```\w*/.exec(text)?.[0];
    if (fence) isFenced = !isFenced;
    if (isFenced && !fence) return [];
    const kind = fence ?? /^(#+ |\||\s*- |\s*\d+\. )/.exec(text)?.[0];
    return kind ? [{ kind, line: i + 1 }] : [];
  });
}

// @trace SPEC-LANG-005
/** 英語版の作りが日本語版と違い始める行。同じなら `null`。 */
export function findShapeDifference(en: string, ja: string): number | null {
  const [a, b] = [shapeOf(en), shapeOf(ja)];
  const at = [...(a.length > b.length ? a : b)].findIndex((_, i) => a[i]?.kind !== b[i]?.kind);
  return at < 0 ? null : (a[at]?.line ?? en.split(/\r?\n/).length);
}
