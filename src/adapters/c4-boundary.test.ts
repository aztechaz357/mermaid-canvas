import { describe, expect, it } from 'vitest';
import { isExpectedEdit } from '../application/edit-check.ts';
import { C4_BOUNDARIES } from '../domain/c4-boundary-edit.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';
import { mermaidRenderer } from './mermaid-renderer.ts';

const CODE = `C4Container
  title 店
  Person(u, "客")
  %% 前
  Container(web, "注文", "TS") %% 横
  %% 間
  ContainerDb(db, "在庫")

  System_Ext(pay, "決済")
  Rel(u, web, "使う")
  Rel(web, db, "読む")
`;
const parse = (source: string) => {
  const { graph, problems } = mermaidParser.parse(source);
  expect(problems.filter((p) => p.severity === 'error')).toEqual([]);
  return graph;
};
function edit(source: string, op: GraphOperation): string {
  const graph = parse(source);
  const plan = planEdit(source, graph, op);
  if (!plan.ok) return `断る: ${plan.reason.ja}`;
  const after = applyEdits(source, plan.edits);
  expect(isExpectedEdit(graph, parse(after), op), after).toBe(true);
  return after;
}
const wrap = (nodeIds: string[], frameId = 'N1', title = '販売') =>
  ({ kind: 'wrapNodes', nodeIds, frameId, title }) as const;
const unwrap = (frameId = 'N1') => ({ kind: 'removeFrame', frameId }) as const;
const rename = (label: string, frameId = 'N1') =>
  ({ kind: 'relabelFrame', frameId, label }) as const;
const setKind = (macro: (typeof C4_BOUNDARIES)[number], frameId = 'N1') =>
  ({ kind: 'setC4Boundary', frameId, macro }) as const;

const WRAPPED = `C4Container
  title 店
  Person(u, "客")
  %% 前
  System_Boundary(N1, "販売") {
    Container(web, "注文", "TS") %% 横
    %% 間
    ContainerDb(db, "在庫")
  }

  System_Ext(pay, "決済")
  Rel(u, web, "使う")
  Rel(web, db, "読む")
`;

// @verifies SPEC-C4-006 SPEC-C4-009 SPEC-C4-010
describe('IT-CONTAINERWRAP C4 の要素を境界で囲む', () => {
  it('続けて書いた要素を、間のコメントごとその場で囲む', () => {
    expect(edit(CODE, wrap(['db', 'web']))).toBe(WRAPPED);
  });
  it('離れた要素は、行末のコメントごとはじめの要素の所に集める', () => {
    expect(edit(CODE, wrap(['u', 'pay', 'web']))).toBe(`C4Container
  title 店
  System_Boundary(N1, "販売") {
    Person(u, "客")
    Container(web, "注文", "TS") %% 横
    System_Ext(pay, "決済")
  }
  %% 前
  %% 間
  ContainerDb(db, "在庫")

  Rel(u, web, "使う")
  Rel(web, db, "読む")
`);
  });
  it('境界の中の要素を囲むと、入れ子になる', () => {
    const nested = edit(WRAPPED, wrap(['web'], 'N2', '中'));
    expect(nested).toContain(
      '    System_Boundary(N2, "中") {\n      Container(web, "注文", "TS") %% 横\n    }\n    %% 間\n',
    );
    expect(parse(nested).frames.map((f) => [f.id, f.parent])).toEqual([
      ['N1', null],
      ['N2', 'N1'],
    ]);
  });
  it('別の境界にある要素は、一緒に囲めない', () => {
    expect(edit(WRAPPED, wrap(['u', 'web'], 'N2'))).toMatch(/断る: .*同じ境界/);
  });
  it('使われている別名と空の名前、重複した定義の要素は断る', () => {
    expect(edit(CODE, wrap(['web'], 'db'))).toMatch(/断る: .*db/);
    expect(edit(WRAPPED, wrap(['web'], 'N1'))).toMatch(/断る: .*N1/);
    expect(edit(`${CODE}  UpdateElementStyle(N1, $bgColor="red")\n`, wrap(['web']))).toMatch(
      /断る: .*N1/,
    );
    expect(edit(CODE, wrap(['web'], 'N1', ' '))).toMatch(/断る: .*名前/);
    expect(edit(`${CODE}  Container(web, "別")\n`, wrap(['web']))).toMatch(/断る: .*重複/);
  });
});

// @verifies SPEC-C4-006 SPEC-C4-009
describe('IT-CONTAINERNAME C4 の境界の名前と種類を変える', () => {
  it('名前の所だけを変え、別名とほかの引数を残す', () => {
    const tagged = WRAPPED.replace('"販売")', '"販売", $tags="x")');
    expect(edit(tagged, rename('売り場 "A"'))).toBe(tagged.replace('販売', '売り場 #quot;A#quot;'));
    const named = WRAPPED.replace('"販売"', '$label = "販売"');
    expect(edit(named, rename('店'))).toBe(named.replace('販売', '店'));
    expect(edit(WRAPPED, rename(''))).toMatch(/断る: .*名前/);
  });
  it('名前のない境界には、名前を足す', () => {
    const bare = WRAPPED.replace('N1, "販売"', 'N1');
    expect(edit(bare, rename('店'))).toBe(WRAPPED.replace('販売', '店'));
  });
  it.each(C4_BOUNDARIES)('種類の言葉だけを %s に変える', (macro) => {
    expect(edit(WRAPPED, setKind(macro))).toBe(WRAPPED.replace('System_Boundary', macro));
  });
  it('配置ノードの種類は変えないが、名前は変えられる', () => {
    const node = WRAPPED.replace(
      'System_Boundary(N1, "販売")',
      'Deployment_Node(N1, "販売", "AWS")',
    );
    expect(edit(node, setKind('Boundary'))).toMatch(/断る: .*Deployment_Node/);
    expect(edit(node, rename('雲'))).toBe(node.replace('販売', '雲'));
  });
  it('Markdown の名前と、2 か所に書いた境界は断る', () => {
    expect(edit(WRAPPED.replace('"販売"', '"`**販売**`"'), rename('店'))).toMatch(/断る: .*コード/);
    const twice = `${WRAPPED}  System_Boundary(N1, "別") {\n    Person(p, "P")\n  }\n`;
    for (const op of [rename('店'), setKind('Boundary'), unwrap()])
      expect(edit(twice, op)).toMatch(/断る: .*2 か所/);
  });
});

// @verifies SPEC-C4-006 SPEC-C4-010
describe('IT-CONTAINERUNWRAP C4 の境界だけを外す', () => {
  it('囲んで外すと、もとに戻る', () => {
    expect(edit(WRAPPED, unwrap())).toBe(CODE);
  });
  it('入れ子の外側を外すと、内側の境界と関係が残る', () => {
    const source = `C4Container
  Enterprise_Boundary(o, "会社") { %% 頭
    System_Boundary(i, "店") {
      Container(a, "A")
    }
    Person(b, "B")
    Rel(b, a, "x")
  } %% 末
`;
    expect(edit(source, unwrap('o'))).toBe(`C4Container
   %% 頭
  System_Boundary(i, "店") {
    Container(a, "A")
  }
  Person(b, "B")
  Rel(b, a, "x")
   %% 末
`);
    expect(edit(source, unwrap('i'))).toBe(
      source.replace(
        '    System_Boundary(i, "店") {\n      Container(a, "A")\n    }\n',
        '    Container(a, "A")\n',
      ),
    );
  });
  it('別の行に書いた開きかっこも、一緒に消す', () => {
    expect(edit(WRAPPED.replace('") {', '")\n  {'), unwrap())).toBe(CODE);
  });
  it('境界を指す関係や色の指定があれば、行を示して断る', () => {
    for (const line of ['Rel(u, N1, "x")', 'UpdateElementStyle(N1, $bgColor="red")'])
      expect(edit(`${WRAPPED}  ${line}\n`, unwrap())).toMatch(/断る: .*販売.*14 行目/);
  });
  it('同じ別名の要素への関係は、境界への参照とみなさない', () => {
    const source =
      'C4Container\n  System_Boundary(a, "店") {\n    Container(a, "A")\n    Person(b, "B")\n  }\n  Rel(b, a, "x")\n';
    const id = parse(source).frames[0]?.id ?? '';
    expect(edit(source, unwrap(id))).toBe(
      'C4Container\n  Container(a, "A")\n  Person(b, "B")\n  Rel(b, a, "x")\n',
    );
  });
});

const SOURCES = [
  CODE,
  WRAPPED,
  'C4Container\n%% top\nEnterprise_Boundary(o, "O") {\n\tSystem_Boundary(i, "I", $link="x")\n\t{\n\t\tPerson(a, "A") %% a\n\n\t\tContainer(b, $label="B")\n\t}\n\tBoundary(k) {\n\t\tSystem(c, "`C`")\n\t}\n}\nBiRel(a, c, "r")\nRel(a, i, "x")\n%% end',
  'C4Container\n  Node(n, "N", "t", "d") {\n    Container(a, "A")\n    Rel(a, b, "x")\n    Container(b, "B")\n  }\n  UpdateElementStyle(a, $bgColor="red")\n  Person(p, "P")\n',
];
const comments = (s: string) => (s.match(/%%.*/g) ?? []).map((c) => c.trimEnd()).sort();

// @verifies SPEC-C4-006 SPEC-C4-009 SPEC-C4-010
describe('IT-CONTAINERALL C4 の境界に、できる操作をすべてかける', () => {
  it.each(SOURCES.flatMap((s) => [s, s.replaceAll('\n', '\r\n')]))(
    '境界を正しく書き換えるか理由を示して断り、コメントと改行を保つ',
    (source) => {
      const { nodes, frames } = parse(source);
      const ids = nodes.map((n) => n.id);
      const ops: GraphOperation[] = [
        ...ids.flatMap((a, i) => ids.slice(i).map((b) => wrap([...new Set([a, b])], 'Z9'))),
        wrap(ids, 'Z9'),
        ...frames.flatMap((f) => [
          unwrap(f.id),
          rename('新しい\n"名前"', f.id),
          ...C4_BOUNDARIES.map((m) => setKind(m, f.id)),
        ]),
      ];
      let done = 0;
      for (const op of ops) {
        const after = edit(source, op);
        if (after.startsWith('断る')) continue;
        done++;
        expect(comments(after), JSON.stringify(op)).toEqual(comments(source));
        expect(/\r\n/.test(after) && /[^\r]\n/.test(after)).toBe(false);
      }
      expect(done).toBeGreaterThan(ops.length / 3);
    },
  );
  it('図から作った境界を、本物の Mermaid で描く', async () => {
    const nested = edit(edit(CODE, wrap(['web', 'db'])), wrap(['web'], 'N2', '中の枠'));
    const svg = JSON.stringify(await mermaidRenderer.render(nested));
    for (const word of ['販売', '中の枠', '注文']) expect(svg).toContain(word);
  });
});
