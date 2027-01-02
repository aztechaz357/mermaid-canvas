/** サイトの入口になる、概要のページ。ファイルの読み書きはしない。 */
import { SUPPORTED_DIAGRAMS } from '../../src/domain/supported-diagrams.ts';
import { type Language, say, text } from '../../src/domain/text.ts';
import { COVERAGE, layout, type Page, pathFrom, REPOSITORY } from './pages.ts';

const MARKETPLACE =
  'https://marketplace.visualstudio.com/items?itemName=aztechaz357.canvext-for-mermaid';

/** 概要のページで使う画像。`docs/images` から、サイトの `images` に写す。 */
export const OVERVIEW_IMAGES = [
  'guide.gif',
  'guide.ja.gif',
  'brainstorm.gif',
  'brainstorm.ja.gif',
  'markdown.gif',
  'markdown.ja.gif',
  'vscode.png',
  'vscode.ja.png',
] as const;

const FEATURES = [
  {
    title: text('Only the part you changed is rewritten', '変えたところだけが書き換わる'),
    body: text(
      'Editing the diagram changes only the matching part of the code. Comments and style lines stay as they are.',
      '図を変えると、コードの該当箇所だけが変わります。コメントや style の行は、そのまま残ります。',
    ),
  },
  {
    title: text('Export what you see', '見えている配置のまま書き出す'),
    body: text(
      'Save the diagram as SVG or PNG, or copy it as an image. You can also check how Mermaid itself draws it.',
      'SVG と PNG に保存でき、画像としてコピーもできます。本物の Mermaid で描いた見え方も確かめられます。',
    ),
  },
  {
    title: text('Your diagrams stay with you', '図の内容を外に送らない'),
    body: text(
      'The contents of your diagrams are never sent anywhere, in the browser or in VS Code.',
      'ブラウザ版でも VS Code でも、図の内容を外部に送りません。',
    ),
  },
];

// @trace SPEC-ARCH-010
/** `coverage` は、行と分岐を通った割合（%）。 */
export function overview(
  language: Language,
  pages: readonly Page[],
  coverage: { readonly lines: number; readonly branches: number },
): string {
  const t = (en: string, ja: string) => say(text(en, ja), language);
  const suffix = language === 'ja' ? '.ja' : '';
  const path = language === 'ja' ? 'ja/index.html' : 'index.html';
  const to = (target: string) => pathFrom(path, target);
  const still = to(`images/vscode${suffix}.png`);
  // 動きを減らす設定の人には、止まった画面を見せる
  const movie = (name: string, alt: string) =>
    `<picture class="screen"><source media="(prefers-reduced-motion: reduce)" srcset="${still}" /><img src="${to(`images/${name}${suffix}.gif`)}" width="960" height="565" alt="${alt}" /></picture>`;
  const entry = (href: string, title: string, summary: string) =>
    `<div><dt><a href="${href}">${title}</a></dt><dd>${summary}</dd></div>`;
  const kinds = say(SUPPORTED_DIAGRAMS, language);

  const body = `<div class="overview">
<h1>${t('Edit Mermaid diagrams as code and as a picture', 'Mermaid の図を、コードと図の両方から編集する')}</h1>
<p class="lead">${t(
    'Change the code and the diagram follows. Change the diagram and the code follows. Use it in VS Code or in the browser.',
    'コードを変えると図が変わり、図を変えるとコードが変わります。VS Code でも、ブラウザでも使えます。',
  )}</p>
<p class="actions"><a class="primary" href="${MARKETPLACE}">${t('Get the VS Code extension', 'VS Code の拡張機能を入れる')}</a><a href="${to('app/index.html')}">${t('Try it in the browser', 'ブラウザで試す')}</a><a href="${REPOSITORY}">GitHub</a></p>
${movie('guide', t('Typing a line of code adds a box to the diagram, and renaming a box or drawing a line in the diagram changes the code', 'コードを1行書くと図に箱が増え、図で文字を変えたり線を引いたりするとコードが変わる様子'))}
<ul class="features">
${FEATURES.map(({ title, body }) => `<li><h2>${say(title, language)}</h2><p>${say(body, language)}</p></li>`).join('\n')}
</ul>
<h2>${t('Brainstorm, and end up with structured text', 'ブレストが、そのまま構造のあるテキストになる')}</h2>
<p>${t(
    'In VS Code, scatter notes on a blank board and sort them into frames. What you save is a plain Mermaid file with the groups in it, ready for Git, Markdown or an AI.',
    'VS Code で空の面を開き、付箋を書き散らして枠で分けます。保存すると、グループ分けの入った Mermaid のテキストファイルになり、Git での管理にも、Markdown への貼り付けにも、AI に渡すのにも、そのまま使えます。',
  )} <a href="${REPOSITORY}/blob/main/README${suffix}.md#${t('brainstorming', 'ブレストに使う')}">${t('How to brainstorm, step by step', 'ブレストの手順')}</a></p>
${movie('brainstorm', t('Writing notes on a blank board, sorting them into two frames and saving, which leaves the groups in the code as subgraphs', '空の面に付箋を書き、2 つの枠に分けて保存すると、グループ分けが subgraph としてコードに残る様子'))}
<h2>${t('Diagrams inside Markdown too', 'Markdown の中の図も編集できる')}</h2>
<p>${t(
    'In VS Code, open a mermaid block straight from the Markdown file. Only that block changes.',
    'VS Code では、Markdown の中の mermaid ブロックを、そのまま図エディタで開けます。変わるのは、そのブロックだけです。',
  )}</p>
${movie('markdown', t('Opening a mermaid block of a Markdown file in the diagram editor and editing it', 'Markdown の mermaid ブロックを図エディタで開き、編集する様子'))}
<h2>${t('Supported diagrams', '対応している図')}</h2>
<p>${t(`You can edit ${kinds}.`, `${kinds}を編集できます。`)} <a href="${REPOSITORY}/blob/main/README${suffix}.md">${t('How to write each one, and what you can edit', 'それぞれの書き方と、図から編集できること')}</a></p>
<h2>${t('Documents', '文書')}</h2>
<dl>
${pages
  .filter((p) => p.path.startsWith('ja/') === (language === 'ja'))
  .map((p) => entry(to(p.path), p.title, p.summary))
  .join('\n')}
${entry(
  to(COVERAGE.path),
  COVERAGE.title[language],
  t(
    `How much of the code the tests without a screen run through: ${coverage.lines}% of lines and ${coverage.branches}% of branches. The screen (ui) is tested in the browser and in VS Code and is not counted here.`,
    `画面を使わないテストが通ったコードの割合。行 ${coverage.lines}%、分岐 ${coverage.branches}%。画面の部分（ui）はブラウザと VS Code で確かめていて、この数字には入らない。`,
  ),
)}
</dl>
</div>`;
  return layout('Canvext for Mermaid', body, pages, path);
}
