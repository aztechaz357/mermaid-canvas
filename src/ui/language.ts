import { createContext, useCallback, useContext } from 'react';
import { type Language, say, type Text } from '../domain/text.ts';

/** 画面に出す言語。起動するときに決め、途中では変えない。 */
export const LanguageContext = createContext<Language>('en');

// @trace SPEC-LANG-001 SPEC-LANG-002
/** 画面の言語で文を選ぶ関数。 */
export function useSay(): (words: Text | string) => string {
  const language = useContext(LanguageContext);
  return useCallback((words) => say(words, language), [language]);
}
