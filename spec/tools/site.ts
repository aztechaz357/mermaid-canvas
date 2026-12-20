/** 使い方: `just site`。文書・カバレッジ・ブラウザ版を、`dist-site` に 1 つのサイトとしてまとめる。 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { mermaidRenderer } from '../../src/adapters/mermaid-renderer.ts';
import { layout, type Page, renderPage } from './pages.ts';

const root = resolve(import.meta.dirname, '../..');
const out = join(root, 'dist-site');

const pages: readonly Page[] = [
  {
    source: 'spec/generated/requirements-spec.md',
    path: 'requirements-spec.html',
    title: '要求仕様書',
    summary: '何のために、何ができるのか。要求 → 理由 → 仕様の順に書く（USDM）。',
  },
  {
    source: 'spec/generated/specification.md',
    path: 'specification.html',
    title: '仕様書',
    summary: '仕様ごとの定数・種別・検証の方法。',
  },
  {
    source: 'docs/design/architecture-design.md',
    path: 'architecture-design.html',
    title: 'アーキテクチャ設計書',
    summary: '構造と、そう決めた理由。',
  },
  {
    source: 'docs/design/test-design.md',
    path: 'test-design.html',
    title: 'テスト設計書',
    summary: 'どこで何をどう確かめるか。自動で確かめられないことも書く。',
  },
  {
    source: 'spec/generated/test-spec.md',
    path: 'test-spec.html',
    title: 'テスト仕様書',
    summary: 'テストの一覧と、それぞれが確かめる仕様。',
  },
  {
    source: 'spec/generated/traceability-matrix.md',
    path: 'traceability-matrix.html',
    title: 'トレーサビリティマトリクス',
    summary: '要求から仕様、実装、テストまでのつながり。コードを変えるときの影響も調べられる。',
  },
  {
    source: 'GLOSSARY.md',
    path: 'glossary.html',
    title: '用語集',
    summary: '文書で使う用語の意味。',
  },
];

const read = (file: string) => readFileSync(join(root, file), 'utf8');
const write = (file: string, content: string) => writeFileSync(join(out, file), content);

type Ratio = { readonly covered: number; readonly total: number; readonly pct: number };
const { total }: { total: { lines: Ratio; branches: Ratio } } = JSON.parse(
  read('coverage/coverage-summary.json'),
);

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
cpSync(join(root, 'coverage'), join(out, 'coverage'), { recursive: true });
cpSync(join(root, 'dist'), join(out, 'app'), { recursive: true });
cpSync(join(root, 'site/style.css'), join(out, 'style.css'));

let count = 0;
const draw = async (source: string) => {
  const { svg } = await mermaidRenderer.render(source);
  // 1 つのページに並べるので、図ごとに ID を変える
  return svg.replaceAll('mermaid-diagram', `diagram-${++count}`);
};
for (const page of pages) {
  write(page.path, await renderPage(read(page.source), page, pages, draw));
}

const entry = (href: string, title: string, summary: string) =>
  `<div><dt><a href="${href}">${title}</a></dt><dd>${summary}</dd></div>`;
const coverage = `画面を使わないテストが通ったコードの割合。行 ${total.lines.pct}%、分岐 ${total.branches.pct}%。画面の部分（ui）はブラウザと VS Code で確かめていて、この数字には入らない。`;
write(
  'index.html',
  layout(
    'mermaid-canvas',
    `<h1>mermaid-canvas</h1>
<p>Mermaid のフローチャートを、コードと図の両方から編集するエディタ。ブラウザ版と VS Code の拡張機能がある。</p>
<p class="actions"><a class="primary" href="app/index.html">ブラウザ版を開く</a><a href="https://github.com/aztechaz357/mermaid-canvas">GitHub</a><a href="https://github.com/aztechaz357/mermaid-canvas/issues">Issue</a></p>
<h2>文書</h2>
<dl>
${pages.map((p) => entry(p.path, p.title, p.summary)).join('\n')}
${entry('coverage/index.html', 'カバレッジ', coverage)}
</dl>`,
    pages,
    'index.html',
  ),
);
console.log(`${out} に ${pages.length} 件の文書をまとめた`);
