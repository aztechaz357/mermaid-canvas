/** Markdown の文書を、サイトのページにする。ファイルの読み書きはしない。 */
import { posix } from 'node:path';
import { Marked, type Tokens } from 'marked';
import { text } from '../../src/domain/text.ts';

export type Page = {
  readonly source: string;
  /** サイトの中の置き場所。英語はいちばん上、日本語は同じ名前で `ja/` に置く */
  readonly path: string;
  readonly title: string;
  readonly summary: string;
};

const BLOB = 'https://github.com/aztechaz357/mermaid-canvas/blob/main';

const JA = 'ja/';
const isJapanese = (path: string) => path.startsWith(JA);
/** もう一方の言語の、同じページ。 */
const otherLanguage = (path: string) => (isJapanese(path) ? path.slice(JA.length) : JA + path);
/** サイトの中のページから見た、ほかのファイルの場所。 */
export const pathFrom = (from: string, to: string) => posix.relative(posix.dirname(from), to);

const escapeHtml = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

/** 文書の中の相対リンクを、サイトの中のページか、GitHub のファイルへ向け直す。 */
export function siteLink(href: string, from: Page, pages: readonly Page[]): string {
  if (/^([a-z]+:|#)/.test(href)) return href;
  const target = new URL(href, `file:///${from.source}`);
  const file = decodeURIComponent(target.pathname.slice(1));
  const page = pages.find((p) => p.source === file);
  return page ? pathFrom(from.path, page.path) + target.hash : `${BLOB}/${file}${target.hash}`;
}

/** テストのカバレッジ。文書ではなく、Vitest が作るページ。 */
export const COVERAGE = {
  path: 'coverage/index.html',
  title: text('Code coverage', 'カバレッジ'),
} as const;

type Heading = { readonly id: string; readonly text: string; readonly depth: number };

const contentsOf = (headings: readonly Heading[], title: string) =>
  headings.length === 0
    ? ''
    : `<details class="toc" open><summary>${title}</summary><nav aria-label="${title}">${headings
        .map(
          ({ id, text, depth }) => `<a class="depth${depth}" href="#${id}">${escapeHtml(text)}</a>`,
        )
        .join('')}</nav></details>`;

// @trace SPEC-LANG-004
export function layout(
  title: string,
  body: string,
  pages: readonly Page[],
  path: string,
  headings: readonly Heading[] = [],
): string {
  const ja = isJapanese(path);
  const home = { path: ja ? `${JA}index.html` : 'index.html', title: 'mermaid-canvas' };
  const coverage = { path: COVERAGE.path, title: COVERAGE.title[ja ? 'ja' : 'en'] };
  const links = [home, ...pages.filter((p) => isJapanese(p.path) === ja), coverage].map(
    (p) =>
      `<a href="${pathFrom(path, p.path)}"${p.path === path ? ' aria-current="page"' : ''}>${escapeHtml(p.title)}</a>`,
  );
  const other = ja ? 'en' : 'ja';
  const toOther = pathFrom(path, otherLanguage(path));
  links.push(
    `<a class="language" lang="${other}" hreflang="${other}" href="${toOther}">${ja ? 'English' : '日本語'}</a>`,
  );
  return `<!doctype html>
<html lang="${ja ? 'ja' : 'en'}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <link rel="stylesheet" href="${pathFrom(path, 'style.css')}" />
  </head>
  <body>
    <header><nav aria-label="${ja ? '文書' : 'Documents'}">${links.join('\n')}</nav></header>
    <div class="${headings.length > 0 ? 'with-toc' : ''}">
${contentsOf(headings, ja ? '目次' : 'Contents')}
<main>
${body}
</main>
    </div>
  </body>
</html>
`;
}

/** GitHub で読むときの言語の切り替え。サイトでは、上の並びにある。 */
const SWITCH = /^(\*\*English\*\* \| \[日本語\].*|\[English\].* \| \*\*日本語\*\*)$/m;

// @trace SPEC-ARCH-003
/** `draw` は、Mermaid の本文を SVG にする。 */
export async function renderPage(
  markdown: string,
  page: Page,
  pages: readonly Page[],
  draw: (source: string) => Promise<string>,
): Promise<string> {
  const headings: Heading[] = [];
  const marked = new Marked({
    async: true,
    async walkTokens(token) {
      if (token.type !== 'code' || token.lang !== 'mermaid') return;
      const svg = await draw(token.text);
      Object.assign(token, { type: 'html', text: `<div class="diagram">${svg}</div>` });
    },
    renderer: {
      heading({ tokens, depth, text }: Tokens.Heading) {
        const isListed = depth === 2 || depth === 3;
        const id = `h${headings.length + 1}`;
        if (isListed) headings.push({ id, text: text.replaceAll('`', ''), depth });
        return `<h${depth}${isListed ? ` id="${id}"` : ''}>${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
      link({ href, tokens }: Tokens.Link) {
        const url = siteLink(href, page, pages);
        return `<a href="${escapeHtml(url)}">${this.parser.parseInline(tokens)}</a>`;
      },
    },
  });
  const html = (await marked.parse(markdown.replace(SWITCH, '')))
    .replaceAll('<table>', '<div class="table"><table>')
    .replaceAll('</table>', '</table></div>');
  return layout(`${page.title} — mermaid-canvas`, html, pages, page.path, headings);
}
