/** Markdown の文書を、サイトのページにする。ファイルの読み書きはしない。 */
import { posix } from 'node:path';
import { Marked, type Tokens } from 'marked';
import { type Language, type Text, text } from '../../src/domain/text.ts';
import { MATRIX_MARK } from './documents.ts';

export type Page = {
  readonly source: string;
  /** サイトの中の置き場所。英語はいちばん上、日本語は同じ名前で `ja/` に置く */
  readonly path: string;
  readonly title: string;
  readonly summary: string;
};

export const REPOSITORY = 'https://github.com/aztechaz357/canvext-for-mermaid';
const BLOB = `${REPOSITORY}/blob/main`;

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
  const home = { path: ja ? `${JA}index.html` : 'index.html', title: ja ? '概要' : 'Overview' };
  const coverage = { path: COVERAGE.path, title: COVERAGE.title[ja ? 'ja' : 'en'] };
  const links = [home, ...pages.filter((p) => isJapanese(p.path) === ja), coverage].map(
    (p) =>
      `<a href="${pathFrom(path, p.path)}"${p.path === path ? ' aria-current="page"' : ''}>${escapeHtml(p.title)}</a>`,
  );
  const other = ja ? 'en' : 'ja';
  const toOther = pathFrom(path, otherLanguage(path));
  const change = `<a lang="${other}" hreflang="${other}" href="${toOther}">${ja ? 'English' : '日本語'}</a>`;
  const now = `<span aria-current="true">${ja ? '日本語' : 'English'}</span>`;
  return `<!doctype html>
<html lang="${ja ? 'ja' : 'en'}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <link rel="stylesheet" href="${pathFrom(path, 'style.css')}" />
  </head>
  <body>
    <header>
      <a class="brand" href="${pathFrom(path, home.path)}">Canvext for Mermaid</a>
      <nav aria-label="${ja ? '文書' : 'Documents'}">${links.join('\n')}</nav>
      <div class="language">${ja ? change + now : now + change}</div>
    </header>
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

type Result = 'passed' | 'failed' | 'skipped';
const RESULTS: Record<Result, Text> = {
  passed: text('Passed', '合格'),
  failed: text('Failed', '不合格'),
  skipped: text('Skipped', '飛ばした'),
};

/** コードを変えるたびに変わるので、リポジトリの文書には書かず、サイトにだけ出すもの。 */
export type Facts = {
  /** `ファイル 宣言の名前` から、宣言の行 */
  readonly lines: ReadonlyMap<string, number>;
  /** テストの ID から、結果 */
  readonly results: ReadonlyMap<string, Result>;
};
const NO_FACTS: Facts = { lines: new Map(), results: new Map() };

/** Vitest の `json` の出力のうち、使う部分。 */
export type VitestReport = {
  readonly testResults: readonly {
    readonly assertionResults: readonly {
      readonly ancestorTitles: readonly string[];
      readonly status: string;
    }[];
  }[];
};

/** テストの ID ごとの結果。1 つでも失敗か未実行があれば、合格にしない。 */
export function readResults({ testResults }: VitestReport): Map<string, Result> {
  const results = new Map<string, Result>();
  for (const { ancestorTitles, status } of testResults.flatMap((f) => f.assertionResults)) {
    const id = ancestorTitles[0]?.split(' ')[0] ?? '';
    const before = results.get(id);
    if (status === 'failed' || before === 'failed') results.set(id, 'failed');
    else if (status !== 'passed' || before === 'skipped') results.set(id, 'skipped');
    else results.set(id, 'passed');
  }
  return results;
}

/** テストの行の印か、そこへのリンクの後ろに、結果を付ける。 */
const withResults = (html: string, results: Facts['results'], language: Language) =>
  html.replaceAll(
    /<a id="[^"]+"><\/a>([A-Z0-9-]+)|<a href="[^"#]*#[^"]+">([A-Z0-9-]+)<\/a>/g,
    (found, row?: string, link?: string) => {
      const result = results.get(row ?? link ?? '');
      return result
        ? `${found} <span class="result ${result}">${RESULTS[result][language]}</span>`
        : found;
    },
  );

// @trace SPEC-ARCH-003 SPEC-ARCH-009
/** `draw` は、Mermaid の本文を SVG にする。 */
export async function renderPage(
  markdown: string,
  page: Page,
  pages: readonly Page[],
  draw: (source: string) => Promise<string>,
  { lines, results }: Facts = NO_FACTS,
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
      link({ href, tokens, text }: Tokens.Link) {
        const target = siteLink(href, page, pages);
        const line = lines.get(`${target.replace(`${BLOB}/`, '')} ${text}`);
        const url = line ? `${target}#L${line}` : target;
        return `<a href="${escapeHtml(url)}">${this.parser.parseInline(tokens)}</a>`;
      },
    },
  });
  const html = (await marked.parse(markdown.replace(SWITCH, '')))
    .replaceAll('<table>', '<div class="table"><table>')
    .replaceAll('</table>', '</table></div>')
    .replaceAll(
      new RegExp(`${MATRIX_MARK}\\s*<div class="table">`, 'g'),
      '<div class="table matrix">',
    );
  const body = withResults(html, results, isJapanese(page.path) ? 'ja' : 'en');
  return layout(`${page.title} — Canvext for Mermaid`, body, pages, page.path, headings);
}
