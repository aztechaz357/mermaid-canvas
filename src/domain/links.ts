/** URL に使える文字の並び。全角の文字の前で終わるので、文に続けて書いた URL も読める */
const URLS = /(?<![a-z0-9])https?:\/\/[^\s"<>\\^`{|}\u0080-\uffff]+/gi;
const CLOSING = { ')': '(', ']': '[' } as const;
const count = (text: string, letter: string) => text.split(letter).length - 1;

/** 文の終わりの記号と、相手のない閉じ括弧を除く。 */
function trimEnd(url: string): string {
  const last = url.at(-1) ?? '';
  const isOutside =
    last === ')' || last === ']'
      ? count(url, last) > count(url, CLOSING[last])
      : /[.,;:!?'*]/.test(last);
  return isOutside ? trimEnd(url.slice(0, -1)) : url;
}

// @trace SPEC-VIEW-050
/** 文字の中に書かれた Web の URL。同じものは 1 つにする。`http` と `https` のほかは、開かせない。 */
export function linksIn(label: string): readonly string[] {
  const found = (label.match(URLS) ?? []).map(trimEnd).filter((url) => URL.canParse(url));
  return [...new Set(found)];
}
