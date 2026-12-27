import { describe, expect, it } from 'vitest';
import { type Page, renderPage, siteLink } from '../../spec/tools/pages.ts';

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
      'https://github.com/aztechaz357/mermaid-canvas/blob/main/src/a.ts',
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
