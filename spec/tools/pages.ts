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

export function layout(title: string, body: string, pages: readonly Page[], path: string): string {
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
    <main>
${body}
    </main>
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
  const headings: { id: string; text: string }[] = [];
  const marked = new Marked({
    async: true,
    async walkTokens(token) {
      if (token.type !== 'code' || token.lang !== 'mermaid') return;
      const svg = await draw(token.text);
      Object.assign(token, { type: 'html', text: `<div class="diagram">${svg}</div>` });
    },
    renderer: {
      heading({ tokens, depth, text }: Tokens.Heading) {
        const id = `h${headings.length + 1}`;
        if (depth === 2) headings.push({ id, text });
        return `<h${depth}${depth === 2 ? ` id="${id}"` : ''}>${this.parser.parseInline(tokens)}</h${depth}>\n`;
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
  const contents = headings.map(
    ({ id, text }) => `<li><a href="#${id}">${escapeHtml(text)}</a></li>`,
  );
  // 表題のすぐ後ろに目次を置く
  const toc = `</h1>\n<ul class="toc">${contents.join('')}</ul>`;
  return layout(`${page.title} — mermaid-canvas`, html.replace('</h1>', toc), pages, page.path);
}
