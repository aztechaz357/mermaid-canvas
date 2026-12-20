/** 画面に出す言語。 */
export const LANGUAGES = ['en', 'ja'] as const;
export type Language = (typeof LANGUAGES)[number];

/** 利用者に見せる文。出す所で言語を選ぶまで、両方を持つ。 */
export type Text = Readonly<Record<Language, string>>;

// @trace SPEC-LANG-003
export const text = (en: string, ja: string): Text => ({ en, ja });

// @trace SPEC-LANG-001
/** `ja-JP` のような表示言語から、使う言語を選ぶ。日本語のほかは、英語にする。 */
export function languageOf(tag: string): Language {
  return /^ja(?:-|$)/i.test(tag) ? 'ja' : 'en';
}

/** 選んだ言語の文。Mermaid が返す文のように、1 つの言語しかなければ、そのまま出す。 */
export function say(words: Text | string, language: Language): string {
  return typeof words === 'string' ? words : words[language];
}
