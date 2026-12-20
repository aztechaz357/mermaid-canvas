/** 本文に書く、属性か操作の行。 */
export const normalizeMember = (written: string) => written.trim();

/** 属性と操作の公開範囲。`''` は書かないとき */
export type Visibility = '' | '+' | '-' | '#' | '~';
/** `*` は抽象、`$` は静的。`''` は書かないとき */
export type Classifier = '' | '*' | '$';

const VISIBILITY = /^[+\-#~]/;
/** 末尾か、操作の `)` の直後の記号 */
const CLASSIFIER = /[*$]$|(?<=\))[*$]/;

// @trace SPEC-CLASS-010
/** 書いた行の、公開範囲と、抽象・静的の記号。Mermaid と同じく、先頭の記号は公開範囲とみなす。 */
export function memberMarks(written: string): {
  readonly visibility: Visibility;
  readonly classifier: Classifier;
} {
  return {
    visibility: (VISIBILITY.exec(written)?.[0] ?? '') as Visibility,
    classifier: (CLASSIFIER.exec(written)?.[0] ?? '') as Classifier,
  };
}

// @trace SPEC-CLASS-010
/** 公開範囲を変えた行。 */
export function withVisibility(written: string, visibility: Visibility): string {
  return visibility + written.replace(VISIBILITY, '');
}

// @trace SPEC-CLASS-010
/** 抽象・静的の記号を変えた行。記号は末尾に書く。 */
export function withClassifier(written: string, classifier: Classifier): string {
  return written.replace(CLASSIFIER, '') + classifier;
}
