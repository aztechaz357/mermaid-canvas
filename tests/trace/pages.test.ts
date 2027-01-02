import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MATRIX_MARK } from '../../spec/tools/documents.ts';
import { OVERVIEW_IMAGES, overview } from '../../spec/tools/overview.ts';
import { type Page, readResults, renderPage, siteLink } from '../../spec/tools/pages.ts';

const page = (source: string, path: string): Page => ({ source, path, title: path, summary: '' });
const design = page('docs/design/a.md', 'a.html');
const designJa = page('docs/design/a.ja.md', 'ja/a.html');
const pages = [
  design,
  page('GLOSSARY.md', 'glossary.html'),
  designJa,
  page('GLOSSARY.ja.md', 'ja/glossary.html'),
];
const draw = async (source: string) => `<svg>${source.trim()}</svg>`;

// @verifies SPEC-ARCH-003
describe('UT-PAGE 文書をサイトのページにする', () => {
  it.each([
    ['ほかの文書', '../../GLOSSARY.md#x', 'glossary.html#x'],
    [
      'コード',
      '../../src/a.ts',
      'https://github.com/aztechaz357/canvext-for-mermaid/blob/main/src/a.ts',
    ],
    ['同じページ', '#x', '#x'],
    ['外のサイト', 'https://example.com/a.md', 'https://example.com/a.md'],
  ])('%sへのリンクを、サイトで開ける先にする', (_name, href, expected) => {
    expect(siteLink(href, design, pages)).toBe(expected);
  });

  it('図を描き、見出しから目次を作る', async () => {
    const markdown = '# 表題\n\n## 節 <1>\n\n```mermaid\nflowchart TD\n```\n\n```ts\na < b\n```\n';
    const html = await renderPage(markdown, design, pages, draw);
    expect(html).toContain('<div class="diagram"><svg>flowchart TD</svg></div>');
    expect(html).toContain('<a class="depth2" href="#h1">節 &lt;1>');
    expect(html).toContain('a &lt; b');
    expect(html).toContain('<a href="a.html" aria-current="page">');
  });

  it('どのページの上の並びからも、カバレッジを開ける', async () => {
    const en = await renderPage('# T\n', design, pages, draw);
    expect(en).toContain('<a href="coverage/index.html">Code coverage</a>');
    const ja = await renderPage('# 題\n', designJa, pages, draw);
    expect(ja).toContain('<a href="../coverage/index.html">カバレッジ</a>');
  });
});

// @verifies SPEC-ARCH-010
describe('UT-OVERVIEW サイトの入口になる、概要のページ', () => {
  const coverage = { lines: 98.5, branches: 91 };

  it('動く画面を見せ、拡張機能・ブラウザ版・文書へ、同じ言語で進める', () => {
    const en = overview('en', pages, coverage);
    const ja = overview('ja', pages, coverage);
    expect(en).toContain('src="images/guide.gif"');
    expect(ja).toContain('src="../images/guide.ja.gif"');
    expect(en).toContain('href="app/index.html"');
    expect(ja).toContain('href="../app/index.html"');
    expect(ja).toContain('itemName=aztechaz357.canvext-for-mermaid"');
    expect(ja).toContain('<dt><a href="glossary.html">');
    expect(en).toContain('98.5% of lines and 91% of branches');
    expect(en).toContain('<a href="index.html" aria-current="page">Overview</a>');
    expect(en).toContain('href="ja/index.html">日本語</a>');
  });

  it('ブレストの流れを見せ、手順を書いた README の節へ、同じ言語で進める', () => {
    const en = overview('en', pages, coverage);
    const ja = overview('ja', pages, coverage);
    expect(en).toContain('src="images/brainstorm.gif"');
    expect(en).toContain('/blob/main/README.md#brainstorming"');
    expect(ja).toContain('src="../images/brainstorm.ja.gif"');
    expect(ja).toContain('/blob/main/README.ja.md#ブレストに使う"');
    // 進む先の見出しが、README にある
    expect(readFileSync('README.md', 'utf8')).toContain('\n## Brainstorming\n');
    expect(readFileSync('README.ja.md', 'utf8')).toContain('\n## ブレストに使う\n');
  });

  it('使う画像は、すべてサイトに写す', () => {
    const html = overview('en', pages, coverage) + overview('ja', pages, coverage);
    const used = [...html.matchAll(/images\/([^"]+)/g)].map(([, name]) => name);
    expect(new Set(used)).toEqual(new Set(OVERVIEW_IMAGES));
  });
});

// @verifies SPEC-LANG-004
describe('UT-PAGELANG 文書の言語を切り替える', () => {
  it('英語のページから、同じページの日本語版へ移れる', async () => {
    const html = await renderPage(
      '# T\n\n**English** | [日本語](a.ja.md)\n\ntext\n',
      design,
      pages,
      draw,
    );
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('href="ja/a.html">日本語</a>');
    expect(html).toContain('href="style.css"');
    // 文書の中の切り替えは GitHub で読むためのもの。サイトでは上の並びにある
    expect(html).not.toContain('<strong>English</strong>');
    // 上の並びには、同じ言語の文書だけを出す
    expect(html).not.toContain('ja/glossary.html');
  });

  it('日本語のページからも戻れ、文書の間のリンクは同じ言語の中でつながる', async () => {
    const markdown = '# 題\n\n[English](a.md) | **日本語**\n\n[用語](../../GLOSSARY.ja.md#x)\n';
    const html = await renderPage(markdown, designJa, pages, draw);
    expect(html).toContain('<html lang="ja">');
    expect(html).toContain('href="../a.html">English</a>');
    expect(html).toContain('href="../style.css"');
    expect(html).toContain('<a href="glossary.html#x">用語</a>');
    expect(html).toContain('<a href="a.html" aria-current="page">');
  });
});

// @verifies SPEC-ARCH-009
describe('UT-FACTS サイトにだけ出すもの', () => {
  const facts = {
    lines: new Map([['src/domain/a.ts run', 7]]),
    results: new Map([
      ['UT-A', 'passed'],
      ['UT-B', 'skipped'],
    ] as const),
  };
  const render = (markdown: string, to = design) => renderPage(markdown, to, pages, draw, facts);

  it('実装のリンクを、宣言の行へ向ける', async () => {
    const html = await render('[run](../../src/domain/a.ts) [a.ts](../../src/domain/a.ts)');
    expect(html).toContain('/blob/main/src/domain/a.ts#L7">run</a>');
    expect(html).toContain('/blob/main/src/domain/a.ts">a.ts</a>');
  });

  it('テストの番号の横に、ページの言語で結果を出す。結果のないものには何も付けない', async () => {
    const markdown =
      '| a |\n|---|\n| [UT-A](x.md#ut-a) |\n| <a id="ut-b"></a>UT-B |\n| [UT-C](x.md#ut-c) |\n';
    const ja = await render(markdown, designJa);
    expect(ja).toContain('UT-A</a> <span class="result passed">合格</span>');
    expect(ja).toContain('</a>UT-B <span class="result skipped">飛ばした</span>');
    expect(ja).toContain('UT-C</a></td>');
    const en = await render(markdown);
    expect(en).toContain('UT-A</a> <span class="result passed">Passed</span>');
  });

  it('同じ番号のテストが 1 つでも失敗か未実行なら、合格にしない', () => {
    const resultOf = (...statuses: string[]) => {
      const assertionResults = statuses.map((status) => ({ ancestorTitles: ['UT-A 題'], status }));
      return readResults({ testResults: [{ assertionResults }] }).get('UT-A');
    };
    expect(resultOf('passed', 'passed')).toBe('passed');
    expect(resultOf('passed', 'pending')).toBe('skipped');
    expect(resultOf('failed', 'pending')).toBe('failed');
  });
});

// @verifies SPEC-ARCH-008
describe('UT-MATRIXPAGE サイトの、仕様とファイルの表', () => {
  it('その表だけに、見出しを固定する印を付ける', async () => {
    const markdown = `${MATRIX_MARK}\n\n| a |\n|---|\n| b |\n\n文\n\n| c |\n|---|\n| d |\n`;
    const html = await renderPage(markdown, design, pages, draw);
    expect(html.match(/<div class="[^"]*table[^"]*">/g)).toEqual([
      '<div class="table matrix">',
      '<div class="table">',
    ]);
  });
});
