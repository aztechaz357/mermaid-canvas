import { describe, expect, it } from 'vitest';
import { type Page, renderPage, siteLink } from '../../spec/tools/pages.ts';

const page = (source: string, path: string): Page => ({ source, path, title: path, summary: '' });
const pages = [page('docs/design/a.md', 'a.html'), page('GLOSSARY.md', 'glossary.html')];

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
    expect(siteLink(href, 'docs/design/a.md', pages)).toBe(expected);
  });

  it('図を描き、見出しから目次を作る', async () => {
    const [target] = pages;
    if (!target) throw new Error();
    const markdown = '# 表題\n\n## 節 <1>\n\n```mermaid\nflowchart TD\n```\n\n```ts\na < b\n```\n';
    const html = await renderPage(markdown, target, pages, async (s) => `<svg>${s.trim()}</svg>`);
    expect(html).toContain('<div class="diagram"><svg>flowchart TD</svg></div>');
    expect(html).toContain('<a class="depth2" href="#h1">節 &lt;1>');
    expect(html).toContain('a &lt; b');
    expect(html).toContain('<a href="a.html" aria-current="page">');
  });
});
