/** Markdown の文書を、サイトのページにする。ファイルの読み書きはしない。 */
import { Marked, type Tokens } from 'marked';

export type Page = {
  readonly source: string;
  /** サイトの中の置き場所 */
  readonly path: string;
  readonly title: string;
  readonly summary: string;
};

const BLOB = 'https://github.com/aztechaz357/mermaid-canvas/blob/main';

const escapeHtml = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

/** 文書の中の相対リンクを、サイトの中のページか、GitHub のファイルへ向け直す。 */
export function siteLink(href: string, source: string, pages: readonly Page[]): string {
  if (/^([a-z]+:|#)/.test(href)) return href;
  const target = new URL(href, `file:///${source}`);
  const file = decodeURIComponent(target.pathname.slice(1));
  const page = pages.find((p) => p.source === file);
  return page ? page.path + target.hash : `${BLOB}/${file}${target.hash}`;
}

type Heading = { readonly id: string; readonly text: string; readonly depth: number };

const contentsOf = (headings: readonly Heading[]) =>
  headings.length === 0
    ? ''
    : `<details class="toc" open><summary>目次</summary><nav aria-label="目次">${headings
        .map(
          ({ id, text, depth }) => `<a class="depth${depth}" href="#${id}">${escapeHtml(text)}</a>`,
        )
        .join('')}</nav></details>`;

export function layout(
  title: string,
  body: string,
  pages: readonly Page[],
  path: string,
  headings: readonly Heading[] = [],
): string {
  const links = [{ path: 'index.html', title: 'mermaid-canvas' }, ...pages].map(
    (p) =>
      `<a href="${p.path}"${p.path === path ? ' aria-current="page"' : ''}>${escapeHtml(p.title)}</a>`,
  );
  return `<!doctype html>
<html lang="ja">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <link rel="stylesheet" href="style.css" />
  </head>
  <body>
    <header><nav aria-label="文書">${links.join('\n')}</nav></header>
    <div class="${headings.length > 0 ? 'with-toc' : ''}">
${contentsOf(headings)}
<main>
${body}
</main>
    </div>
  </body>
</html>
`;
}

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
        const url = siteLink(href, page.source, pages);
        return `<a href="${escapeHtml(url)}">${this.parser.parseInline(tokens)}</a>`;
      },
    },
  });
  const html = (await marked.parse(markdown))
    .replaceAll('<table>', '<div class="table"><table>')
    .replaceAll('</table>', '</table></div>');
  return layout(`${page.title} — mermaid-canvas`, html, pages, page.path, headings);
}
