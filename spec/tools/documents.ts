/** 要求仕様書・テスト仕様書・トレーサビリティマトリクスを組み立てる。ファイルの読み書きはしない。 */
import {
  allSpecs,
  type Group,
  type Requirement,
  type Spec,
  type TestCase,
  type TraceData,
} from './trace.ts';

const ISSUES = 'https://github.com/aztechaz357/mermaid-canvas/issues';
const NOTICE =
  '<!-- spec/usdm/*.yaml と、コードの印から `just trace` で生成する。直接編集しない。 -->';

/** 生成した文書の置き場所から、リポジトリの中のファイルへのリンク。 */
const linkTo = (text: string, file: string) => `[${text}](../../${file})`;
const unique = (items: readonly string[]) => [...new Set(items)];
const cell = (text: string) => text.replaceAll('|', '\\|').replaceAll('\n', ' ');
const row = (...cells: string[]) => `| ${cells.map(cell).join(' | ')} |`;
const table = (header: string[], rows: string[][]) => [
  row(...header),
  `|${header.map(() => '---|').join('')}`,
  ...rows.map((r) => row(...r)),
];

const statusOf = ({ status, issue }: Requirement) =>
  status === 'implemented'
    ? '✅ 実装済'
    : `📝 計画${issue ? ` [#${issue}](${ISSUES}/${issue})` : ''}`;

/** 仕様の文の中の定数の名前に、値を添える。 */
function textOf({ text, params }: Spec, { parameters = [] }: Group): string {
  return (params ?? []).reduce((t, name) => {
    const p = parameters.find((one) => one.name === name);
    return p ? t.replace(`${name} `, `\`${name}\`（${p.value} ${p.unit}）`) : t;
  }, text);
}

export function requirementsSpec({ groups }: TraceData): string {
  const count = (g: Group) => allSpecs([g]).length;
  const overview = groups.map((g) => {
    const planned = g.requirements.filter((r) => r.status === 'planned').length;
    return [
      `[${g.group} ${g.title}](#${g.group.toLowerCase()})`,
      String(g.requirements.length),
      String(count(g)),
      planned === 0 ? '実装済' : `一部は計画（${planned} 件の要求）`,
    ];
  });
  const body = groups.flatMap((g) => [
    '',
    `<a id="${g.group.toLowerCase()}"></a>`,
    '',
    `## ${g.group} — ${g.title}`,
    '',
    g.summary,
    ...(g.parameters
      ? [
          '',
          ...table(
            ['定数', '値', '意味'],
            g.parameters.map((p) => [`\`${p.name}\``, `${p.value} ${p.unit}`, p.text]),
          ),
        ]
      : []),
    ...g.requirements.flatMap((r) => {
      const specs = (list: readonly Spec[] = [], indent = '') =>
        list.map((s) => [`${indent}仕様`, s.id, textOf(s, g), s.kind ? '制約' : '']);
      return [
        '',
        `### ${r.id} ${r.text}`,
        '',
        ...table(
          ['区分', 'ID', '内容', '状態'],
          [
            ['**要求**', `**${r.id}**`, `**${r.text}**`, statusOf(r)],
            ['理由', '', r.reason, ''],
            ...(r.description ? [['説明', '', r.description, '']] : []),
            ...specs(r.specs),
            ...(r.children ?? []).flatMap((c) => [
              ['　**下位要求**', `**${c.id}**`, `**${c.text}**`, ''],
              ['　理由', '', c.reason, ''],
              ...(c.description ? [['　説明', '', c.description, '']] : []),
              ...specs(c.specs, '　　'),
            ]),
          ],
        ),
      ];
    }),
  ]);
  return [
    NOTICE,
    '',
    '# 要求仕様書（USDM） — mermaid-canvas',
    '',
    '要求 → 理由 → 説明 → 仕様の階層で書く。要求は「できること」、仕様は実装とテストで確かめられる粒度の振る舞いを表す。',
    '',
    '- 原本: `spec/usdm/*.yaml`',
    '- 関連文書: [トレーサビリティマトリクス](traceability-matrix.md)、[テスト仕様書](test-spec.md)、[アーキテクチャ設計書](../../docs/design/architecture-design.md)',
    '',
    '## 一覧',
    '',
    ...table(['要求グループ', '要求', '仕様', '状態'], overview),
    ...body,
    '',
  ].join('\n');
}

const LEVELS = [
  ['UT', 'コンポーネントテスト', '画面も外部の部品も使わない計算。Vitest で動かす'],
  ['IT', 'コンポーネント統合テスト', '本物の Mermaid・dagre と組み合わせた動き。Vitest で動かす'],
  ['ST', 'システムテスト', '本物の Chrome と VS Code での操作。Playwright で動かす'],
  ['SA', '静的な検査', '層の依存の向き。動かす前のコードを調べる'],
] as const;

const levelOf = (id: string) => id.split('-')[0] ?? '';
const specLinks = (ids: readonly string[]) =>
  ids.map((id) => `[${id}](traceability-matrix.md#${id.toLowerCase()})`).join('<br>');

/** 値を変えて繰り返すテストの名前から、値の入る場所の記号を除く。 */
const nameOf = (detail: string) =>
  /^%\w$/.test(detail) ? '値を変えて繰り返す確認' : detail.replaceAll(/%\w/g, '…');

export function testSpec({ tests }: TraceData): string {
  const of = (level: string) => tests.filter((t) => levelOf(t.id) === level);
  const size = (t: TestCase) => t.details?.length ?? 1;
  const total = (list: readonly TestCase[]) => list.reduce((n, t) => n + size(t), 0);
  return [
    NOTICE,
    '',
    '# テスト仕様書 — mermaid-canvas',
    '',
    '失敗するテストを先に書き、それを通す形で実装する。テストの名前が、確かめる条件と期待する結果を表す。手順はリンク先のテストコードにある。',
    '',
    '- 関連文書: [要求仕様書](requirements-spec.md)、[トレーサビリティマトリクス](traceability-matrix.md)',
    '',
    '## テストレベル',
    '',
    ...table(
      ['ID の頭', 'レベル', '確かめること', '件数'],
      LEVELS.map(([level, name, text]) => [`\`${level}-\``, name, text, String(total(of(level)))]),
    ),
    '',
    '同じテストを値を変えて繰り返すものは、1 件と数える。乱数で多数の本文や操作を作って、いつも成り立つ性質を確かめるテストもある。',
    '',
    '## 自動では確かめていないこと',
    '',
    '- Windows のファイル選択画面を通した「開く」「保存」。テストでは、選択画面の代わりになる部品を使う',
    '- Chrome 以外のブラウザと、Mac での動き',
    '',
    '## 合格の基準',
    '',
    '`just all` と `just e2e-vscode` がすべて通ること。CI でも同じものを動かす。',
    ...LEVELS.flatMap(([level, name]) => [
      '',
      `## ${name}（${level}）`,
      '',
      ...table(
        ['ID', '確かめること', '検証する仕様', 'テストコード'],
        of(level).map((t) => [
          t.id,
          t.details
            ? [`**${t.title}**`, ...unique(t.details.map((d) => `・${nameOf(d)}`))].join('<br>')
            : t.title,
          specLinks(t.specs),
          linkTo(t.file.split('/').at(-1) ?? '', t.file),
        ]),
      ),
    ]),
    '',
  ].join('\n');
}

export function traceabilityMatrix(data: TraceData): string {
  const { groups, tests, code } = data;
  const placed = allSpecs(groups);
  const done = placed.filter((p) => p.requirement.status === 'implemented');
  const needsCode = done.filter((p) => p.spec.kind !== 'constraint');
  const verifying = (id: string) => tests.filter((t) => t.specs.includes(id));
  const implementing = (id: string) => code.filter((c) => c.specs.includes(id));
  const levels = LEVELS.map(([level]) => level);
  const files = unique(code.map((c) => c.file)).sort();
  return [
    NOTICE,
    '',
    '# トレーサビリティマトリクス — mermaid-canvas',
    '',
    '要求から仕様、実装、テストまでのつながりを示す。抜けや食い違いがあると CI が失敗する。',
    '',
    '- つながりの原本: `spec/usdm/*.yaml` と、コードの `// @trace`（実装）・`// @verifies`（検証）の印',
    '- 関連文書: [要求仕様書](requirements-spec.md)、[テスト仕様書](test-spec.md)',
    '',
    '## 1. 網羅の状況',
    '',
    ...table(
      ['対象', '件数', 'つながりあり'],
      [
        [
          '実装済みの仕様 → テスト',
          String(done.length),
          String(done.filter((p) => verifying(p.spec.id).length > 0).length),
        ],
        [
          '実装済みの仕様 → 実装（制約を除く）',
          String(needsCode.length),
          String(needsCode.filter((p) => implementing(p.spec.id).length > 0).length),
        ],
        [
          'テスト → 仕様',
          String(tests.length),
          String(tests.filter((t) => t.specs.length > 0).length),
        ],
        ['計画中の仕様', String(placed.length - done.length), '—'],
      ],
    ),
    '',
    '## 2. 要求 → 仕様 → 実装 → テスト',
    ...groups.flatMap((g) => [
      '',
      `### ${g.group} — ${g.title}`,
      '',
      ...table(
        ['要求', '仕様', '実装', 'テスト', '状態'],
        placed
          .filter((p) => p.group === g)
          .map(({ spec, requirement, parentId }) => [
            `[${parentId}](requirements-spec.md#${g.group.toLowerCase()})`,
            `<a id="${spec.id.toLowerCase()}"></a>**${spec.id}** ${textOf(spec, g)}`,
            implementing(spec.id)
              .map((c) => linkTo(c.symbol, c.file))
              .join('<br>') || '—',
            unique(verifying(spec.id).map((t) => linkTo(t.id, t.file))).join('<br>') || '—',
            requirement.status === 'implemented' ? '✅' : statusOf(requirement),
          ]),
      ),
    ]),
    '',
    '## 3. 仕様 × テストレベル',
    '',
    '数字は、その仕様を検証するテストの ID の数。',
    '',
    ...table(
      ['仕様', ...levels],
      done.map(({ spec }) => [
        `[${spec.id}](#${spec.id.toLowerCase()})`,
        ...levels.map((level) => {
          const ids = verifying(spec.id).filter((t) => levelOf(t.id) === level);
          return String(unique(ids.map((t) => t.id)).length || '');
        }),
      ]),
    ),
    '',
    '## 4. 実装 → 仕様',
    '',
    'コードを変えるときに、どの仕様に影響するかを調べるための逆引き。',
    '',
    ...table(
      ['ファイル', '仕様'],
      files.map((file) => [
        linkTo(file, file),
        unique(code.filter((c) => c.file === file).flatMap((c) => c.specs))
          .sort()
          .map((id) => `[${id}](#${id.toLowerCase()})`)
          .join('、'),
      ]),
    ),
    '',
  ].join('\n');
}
