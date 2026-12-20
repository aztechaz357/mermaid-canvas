const BOM = '\uFEFF';
const ENDING = /\r\n|\r|\n/;

const withoutBom = (content: string) => (content.startsWith(BOM) ? content.slice(1) : content);

// @trace SPEC-FILE-002
/** ファイルの中身を、編集欄で扱う形（改行は `\n`、BOM なし）にする。 */
export function toEditorText(content: string): string {
  return withoutBom(content).split(ENDING).join('\n');
}

function mostCommon(endings: readonly string[]): string {
  const counts = Map.groupBy(endings, (e) => e);
  const [first] = [...counts].sort(([, a], [, b]) => b.length - a.length);
  return first?.[0] ?? '\n';
}

// @trace SPEC-FILE-002
/**
 * 編集後の本文を、元のファイルの改行コードと BOM に合わせる。
 * 先頭と末尾から見て変わっていない行は、元の改行コードのままにする。
 */
export function restoreEndings(original: string, text: string): string {
  const body = withoutBom(original);
  const before = body.split(ENDING);
  const endings = body.match(new RegExp(ENDING, 'g')) ?? [];
  const usual = mostCommon(endings);
  const after = text.split('\n');

  const shorter = Math.min(before.length, after.length);
  let head = 0;
  while (head < shorter && before[head] === after[head]) head++;
  let tail = 0;
  while (tail < shorter - head && before.at(-1 - tail) === after.at(-1 - tail)) tail++;

  const endingOf = (i: number) => {
    if (i === after.length - 1) return '';
    if (i < head) return endings[i] ?? usual;
    const fromEnd = after.length - i;
    return fromEnd <= tail ? (endings[before.length - fromEnd] ?? usual) : usual;
  };
  let result = '';
  after.forEach((line, i) => {
    const ending = endingOf(i);
    // `\r` の直後に空行の `\n` が来ると、1 つの改行になってしまう
    const joins = line === '' && ending === '\n' && result.endsWith('\r');
    result += line + (joins ? '\r\n' : ending);
  });
  return (body === original ? '' : BOM) + result;
}
