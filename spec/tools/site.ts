/** 使い方: `just site`。文書・カバレッジ・ブラウザ版を、`dist-site` に 1 つのサイトとしてまとめる。 */
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mermaidRenderer } from '../../src/adapters/mermaid-renderer.ts';
import { SUPPORTED_DIAGRAMS } from '../../src/domain/supported-diagrams.ts';
import { LANGUAGES, type Language, say, type Text, text } from '../../src/domain/text.ts';
import {
  COVERAGE,
  type Facts,
  layout,
  type Page,
  pathFrom,
  readResults,
  renderPage,
} from './pages.ts';
import { read, readImplementations, root } from './sources.ts';

const out = join(root, 'dist-site');

/** 拡張子を除いた元の文書、サイトでの名前、題、説明。 */
const documents: readonly (readonly [string, string, Text, Text])[] = [
  [
    'spec/generated/requirements-spec',
    'requirements-spec',
    text('Requirements', '要求仕様書'),
    text(
      'What you can do and why. Written as requirement → reason → specifications (USDM).',
      '何のために、何ができるのか。要求 → 理由 → 仕様の順に書く（USDM）。',
    ),
  ],
  [
    'spec/generated/specification',
    'specification',
    text('Specification', '仕様書'),
    text(
      'Constants, the kind of each specification, and how it is verified.',
      '仕様ごとの定数・種別・検証の方法。',
    ),
  ],
  [
    'docs/design/architecture-design',
    'architecture-design',
    text('Architecture', 'アーキテクチャ設計書'),
    text('The structure, and why it was chosen.', '構造と、そう決めた理由。'),
  ],
  [
    'docs/design/test-design',
    'test-design',
    text('Test design', 'テスト設計書'),
    text(
      'What is checked where and how, and what cannot be checked automatically.',
      'どこで何をどう確かめるか。自動で確かめられないことも書く。',
    ),
  ],
  [
    'spec/generated/test-spec',
    'test-spec',
    text('Test cases', 'テスト仕様書'),
    text(
      'Every test, and the specifications it checks.',
      'テストの一覧と、それぞれが確かめる仕様。',
    ),
  ],
  [
    'spec/generated/traceability-matrix',
    'traceability-matrix',
    text('Traceability matrix', 'トレーサビリティマトリクス'),
    text(
      'Links from requirements to specifications, code and tests. Shows what a code change affects.',
      '要求から仕様、実装、テストまでのつながり。コードを変えるときの影響も調べられる。',
    ),
  ],
  [
    'docs/release',
    'release',
    text('Releasing', '公開のしかた'),
    text('How to publish the extension on the Marketplace.', '拡張機能を Marketplace に出す手順。'),
  ],
  [
    'docs/branch-protection',
    'branch-protection',
    text('Protecting main', 'main の保護と鍵の管理'),
    text(
      'How main is protected, where keys are kept, and how to recover.',
      'main を守る設定と、鍵の置き場所、困ったときの戻し方。',
    ),
  ],
  [
    'GLOSSARY',
    'glossary',
    text('Glossary', '用語集'),
    text('The terms used in the documents.', '文書で使う用語の意味。'),
  ],
];

/** サイトの中の、その言語の場所。英語はいちばん上に置く。 */
const placeOf = (file: string, language: Language) => (language === 'en' ? file : `ja/${file}`);
const pages = LANGUAGES.flatMap((language) =>
  documents.map(
    ([source, name, title, summary]): Page => ({
      source: `${source}${language === 'en' ? '' : '.ja'}.md`,
      path: placeOf(`${name}.html`, language),
      title: title[language],
      summary: summary[language],
    }),
  ),
);

const write = (file: string, content: string) => writeFileSync(join(out, file), content);

type Ratio = { readonly covered: number; readonly total: number; readonly pct: number };
const { total }: { total: { lines: Ratio; branches: Ratio } } = JSON.parse(
  read('coverage/coverage-summary.json'),
);

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'ja'), { recursive: true });
cpSync(join(root, 'coverage'), join(out, 'coverage'), { recursive: true });
cpSync(join(root, 'dist'), join(out, 'app'), { recursive: true });
cpSync(join(root, 'site/style.css'), join(out, 'style.css'));

const facts: Facts = {
  lines: new Map(readImplementations().map((c) => [`${c.file} ${c.symbol}`, c.line])),
  results: readResults(JSON.parse(read('test-results/vitest.json'))),
};

let count = 0;
const draw = async (source: string) => {
  const { svg } = await mermaidRenderer.render(source);
  // 1 つのページに並べるので、図ごとに ID を変える
  return svg.replaceAll('mermaid-diagram', `diagram-${++count}`);
};
for (const page of pages) {
  write(page.path, await renderPage(read(page.source), page, pages, draw, facts));
}

const entry = (href: string, title: string, summary: string) =>
  `<div><dt><a href="${href}">${title}</a></dt><dd>${summary}</dd></div>`;
const { lines, branches } = total;
const REPOSITORY = 'https://github.com/aztechaz357/mermaid-canvas';
const MARKETPLACE =
  'https://marketplace.visualstudio.com/items?itemName=aztechaz357.mermaid-canvas';

for (const language of LANGUAGES) {
  const t = (en: string, ja: string) => say(text(en, ja), language);
  const kinds = say(SUPPORTED_DIAGRAMS, language);
  const index = placeOf('index.html', language);
  const to = (path: string) => pathFrom(index, path);
  const coverage = t(
    `How much of the code the tests without a screen run through: ${lines.pct}% of lines and ${branches.pct}% of branches. The screen (ui) is tested in the browser and in VS Code and is not counted here.`,
    `画面を使わないテストが通ったコードの割合。行 ${lines.pct}%、分岐 ${branches.pct}%。画面の部分（ui）はブラウザと VS Code で確かめていて、この数字には入らない。`,
  );
  const body = `<h1>mermaid-canvas</h1>
<p>${t(
    `An editor for Mermaid ${kinds} that lets you work in the code and in the diagram. It runs in the browser and as a VS Code extension.`,
    `Mermaid の${kinds}を、コードと図の両方から編集するエディタ。ブラウザ版と VS Code の拡張機能がある。`,
  )}</p>
<p class="actions"><a class="primary" href="${to('app/index.html')}">${t('Open in the browser', 'ブラウザ版を開く')}</a><a href="${MARKETPLACE}">${t('Get the VS Code extension', 'VS Code の拡張機能を入れる')}</a><a href="${REPOSITORY}">GitHub</a><a href="${REPOSITORY}/issues">${t('Issues', 'Issue')}</a></p>
<h2>${t('Documents', '文書')}</h2>
<dl>
${pages
  .filter((p) => p.path.startsWith('ja/') === (language === 'ja'))
  .map((p) => entry(to(p.path), p.title, p.summary))
  .join('\n')}
${entry(to(COVERAGE.path), COVERAGE.title[language], coverage)}
</dl>`;
  write(index, layout('mermaid-canvas', body, pages, index));
}
console.log(`${out} に ${pages.length} 件の文書をまとめた`);
