import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hasErrors } from '../application/diagram-parser.ts';
import { unsupportedNotes } from '../application/diagram-view.ts';
import { isExpectedErEdit } from '../application/er-edit-check.ts';
import type { Relation } from '../domain/graph.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

const chart = (...lines: string[]) => ['erDiagram', ...lines.map((l) => `  ${l}`), ''].join('\n');
const graphOf = (source: string) => {
  const outcome = mermaidParser.parse(source);
  expect(outcome.problems.filter((p) => p.severity === 'error')).toEqual([]);
  return outcome.graph;
};
/** 書き換えた本文。書き換えた結果が、操作で決まる図と違えば失敗する。 */
function run(source: string, op: GraphOperation) {
  const before = graphOf(source);
  const plan = planEdit(source, before, op);
  if (!plan.ok) return plan;
  const after = applyEdits(source, plan.edits);
  expect(isExpectedErEdit(before, graphOf(after), op)).toBe(true);
  return after;
}
const refused = {
  ok: false,
  reason: { en: expect.stringMatching(/./), ja: expect.stringMatching(/./) },
};
const rename = (nodeId: string, label: string) => ({ kind: 'renameLabel', nodeId, label }) as const;
const connect = (from: string, to: string) => ({ kind: 'connect', from, to }) as const;
const remove = (...nodeIds: string[]) => ({ kind: 'remove', nodeIds, edgeIds: [] }) as const;
const removeEdge = (edgeId: string) =>
  ({ kind: 'remove', nodeIds: [], edgeIds: [edgeId] }) as const;
const relabel = (edgeId: string, label: string) =>
  ({ kind: 'relabelEdge', edgeId, label }) as const;
const setRelation = (edgeId: string, relation: Relation) =>
  ({ kind: 'setRelation', edgeId, relation }) as const;
const add = (nodeId: string, label: string) =>
  ({ kind: 'addNode', nodeId, label, shape: 'entity' }) as const;

// @verifies SPEC-ER-009 SPEC-ER-010 SPEC-ER-006
describe('IT-ERATTR ER 図の属性行を図から編集する', () => {
  const source = chart(
    'A["客"] {',
    '  int id PK, FK "番号"',
    '  %% keep',
    '  string   name UK',
    '}',
    'A ||--o{ B : buys',
    'style A fill:red',
  ).replaceAll('\n', '\r\n');
  const row = (s: string, i: number) => graphOf(s).nodes[0]?.attributeRows?.[i]?.id ?? '';
  const addRow = (nodeId: string) => ({ kind: 'addMember', nodeId, text: 'int qty' }) as const;
  const edit = (s: string, i: number, text: string) =>
    ({ kind: 'editMember', memberId: row(s, i), text }) as const;
  const del = (...memberIds: string[]) => ({ ...remove(), memberIds });
  it('属性の原文と位置を読み、選んだ行だけを変える', () => {
    const rows = graphOf(source).nodes[0]?.attributeRows;
    expect(rows?.map((r) => source.slice(r.range.start, r.range.end))).toEqual([
      'int id PK, FK "番号"',
      'string   name UK',
    ]);
    const text = 'uuid customer_id PK "識別子"';
    expect(run(source, edit(source, 0, text))).toBe(source.replace('int id PK, FK "番号"', text));
  });
  it('既存の表・表示名だけの箱・関係にだけ書いた箱に属性を足す', () => {
    expect(run(source, addRow('A'))).toBe(source.replace('  }', '    int qty\r\n  }'));
    expect(run(chart('A["顧客"]'), addRow('A'))).toBe(chart('A["顧客"] {', '  int qty', '}'));
    expect(run(source, addRow('B'))).toBe(`${source}  B {\r\n    int qty\r\n  }\r\n`);
    expect(run(chart('A {}'), addRow('A'))).toBe(chart('A {', '  int qty', '}'));
  });
  it('行を入れ替えても字下げとコメントを残し、属性だけを複数消せる', () => {
    const moved = run(source, { kind: 'moveMember', memberId: row(source, 1), by: -1 });
    expect(moved).toBe(
      source
        .replace('int id PK, FK "番号"', 'temp')
        .replace('string   name UK', 'int id PK, FK "番号"')
        .replace('temp', 'string   name UK'),
    );
    expect(run(source, del(row(source, 0), row(source, 1)))).toBe(
      source.replace('    int id PK, FK "番号"\r\n', '').replace('    string   name UK\r\n', ''),
    );
  });
  it('分けて書いた同名の属性と一行の表を区別する', () => {
    const compact = chart('A { int id }', 'A { string id int other }');
    expect(run(compact, edit(compact, 1, 'uuid id FK'))).toBe(
      compact.replace('string id', 'uuid id FK'),
    );
    expect(run(compact, del(row(compact, 0)))).toBe(compact.replace('int id', ''));
    expect(run(compact, addRow('A'))).toBe(compact.replace('int other', 'int other int qty'));
  });
  it('説明の波かっこを保ち、複数行にまたがる属性の削除を断る', () => {
    const v = 'int id PK "{user}"';
    expect(run(source, edit(source, 0, v))).toBe(source.replace('int id PK, FK "番号"', v));
    const split = chart('A {', '  int', '  id', '}');
    expect(run(split, del(row(split, 0)))).toEqual(refused);
  });
  it('空欄や複数行を断り、別の属性・関係・色の変化を見逃さない', () => {
    for (const t of ['', 'int x\nint y', 'int x }'])
      expect(run(source, edit(source, 0, t))).toEqual(refused);
    expect(run(source, { kind: 'moveMember', memberId: 'missing', by: 1 })).toEqual(refused);
    const op = edit(source, 1, 'string nick');
    const edited = source.replace('string   name UK', 'string nick');
    for (const s of [
      edited.replace('PK, FK', 'PK'),
      edited.replace('buys', 'sells'),
      edited.replace('red', 'green'),
      edited.replace('string nick', 'string nick int extra'),
    ])
      expect(isExpectedErEdit(graphOf(source), graphOf(s), op)).toBe(false);
  });
});

// @verifies SPEC-ER-001 SPEC-ER-002
describe('IT-ERREAD ER 図を読む', () => {
  it('エンティティの名前と、属性の表を読む', () => {
    const graph = graphOf(
      chart(
        'direction LR',
        'CUSTOMER {',
        '  string name',
        '  string id PK, FK "番号 です"',
        '}',
        'C["顧客 #quot;A#quot;"]',
        '"a b" {',
        '  List~int~ ids UK',
        '}',
      ),
    );
    expect(graph.direction).toBe('LR');
    expect(graph.nodes.map((n) => [n.id, n.label, n.shape])).toEqual([
      ['CUSTOMER', 'CUSTOMER', 'entity'],
      ['C', '顧客 "A"', 'entity'],
      ['a b', 'a b', 'entity'],
    ]);
    expect(graph.nodes.map((n) => n.attributes)).toEqual([
      [
        { type: 'string', name: 'name', keys: '', comment: '' },
        { type: 'string', name: 'id', keys: 'PK, FK', comment: '番号 です' },
      ],
      [],
      [{ type: 'List<int>', name: 'ids', keys: 'UK', comment: '' }],
    ]);
  });

  it.each([
    ['A ||--o{ B : x', 'onlyOne', 'zeroOrMore', 'line'],
    ['A |o..|{ B : x', 'zeroOrOne', 'oneOrMore', 'dottedLine'],
    ['A }|--o| B : x', 'oneOrMore', 'zeroOrOne', 'line'],
    ['A one or more to zero or more B : x', 'oneOrMore', 'zeroOrMore', 'line'],
    ['A only one optionally to one or zero B : x', 'onlyOne', 'zeroOrOne', 'dottedLine'],
  ])('%s の線と、両端の数を読む', (line, start, end, kind) => {
    expect(graphOf(chart(line)).edges).toMatchObject([
      {
        from: 'A',
        to: 'B',
        label: 'x',
        kind,
        relation: { start, end, startText: '', endText: '' },
      },
    ]);
  });

  it('線の文字を読む', () => {
    const { edges } = graphOf(chart('A ||--o{ B : "注文 #quot;する#quot;"', 'A ||--o{ C : ""'));
    expect(edges.map((e) => e.label)).toEqual(['注文 "する"', '']);
  });

  it('subgraph を枠にする', () => {
    const { frames, nodes } = graphOf(
      chart('subgraph Out["外"]', '  subgraph In', '    A', '  end', '  B', 'end', 'C'),
    );
    expect(frames).toMatchObject([
      { kind: 'subgraph', title: '外', parent: null, nodeIds: ['B'] },
      { kind: 'subgraph', title: 'In', parent: frames[0]?.id, nodeIds: ['A'] },
    ]);
    const ids = [...frames, ...nodes].map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

// @verifies SPEC-ER-007
describe('IT-ERHIDE ER 図の、まだ出せないもの', () => {
  it('subgraph につないだ線を知らせる', () => {
    expect(unsupportedNotes(graphOf(chart('A ||--o{ B : x')))).toEqual([]);
    const source = chart('subgraph G', '  A', 'end', 'G ||--o{ B : x');
    expect(graphOf(source).edges).toEqual([]);
    expect(unsupportedNotes(graphOf(source))).toHaveLength(1);
  });
});

const ONE_TO_MANY: Relation = { start: 'onlyOne', end: 'zeroOrMore', dotted: false };

// @verifies SPEC-ER-003 SPEC-ER-004
describe('IT-EREDIT ER 図を、図から足して変える', () => {
  it('エンティティを足し、つなぐ', () => {
    const source = chart('A', '"B c"');
    expect(run(source, add('N1', '新しい "表"'))).toBe(
      chart('A', '"B c"', 'N1["新しい #quot;表#quot;"]'),
    );
    expect(run(source, connect('A', 'B c'))).toBe(chart('A', '"B c"', 'A ||--o{ "B c" : ""'));
    expect(run('erDiagram', add('N1', '表'))).toBe('erDiagram\n  N1["表"]');
  });

  it.each([
    [['A'], ['A["犬"]']],
    [
      ['A {', '  int x', '}'],
      ['A["犬"] {', '  int x', '}'],
    ],
    [['A:::hot'], ['A["犬"]:::hot']],
    [
      ['A["猫"]', 'A["鳥"]'],
      ['A["犬"]', 'A["鳥"]'],
    ],
    [['A[Cat]'], ['A["犬"]']],
    [['A ||--o{ B : x'], ['A ||--o{ B : x', 'A["犬"]']],
  ])('%j のエンティティの表示名を変える', (before, after) => {
    expect(run(chart(...before), rename('A', '犬'))).toBe(chart(...after));
  });

  it('線の文字を変え、消す', () => {
    const source = chart('A ||--o{ B : x', 'A ||--o{ C : "古い"');
    expect(run(source, relabel('e:A>B', 'a:b; "c"'))).toBe(
      chart('A ||--o{ B : "a:b; #quot;c#quot;"', 'A ||--o{ C : "古い"'),
    );
    expect(run(source, relabel('e:A>B', 'places'))).toBe(
      chart('A ||--o{ B : places', 'A ||--o{ C : "古い"'),
    );
    expect(run(source, relabel('e:A>C', ''))).toBe(chart('A ||--o{ B : x', 'A ||--o{ C : ""'));
  });

  it.each([
    [{ start: 'onlyOne', end: 'oneOrMore', dotted: false }, 'A ||--|{ B : x'],
    [{ start: 'zeroOrOne', end: 'zeroOrOne', dotted: true }, 'A |o..o| B : x'],
    [{ start: 'oneOrMore', end: 'onlyOne', dotted: false }, 'A }|--|| B : x'],
    [{ start: 'zeroOrMore', end: 'zeroOrMore', dotted: true }, 'A }o..o{ B : x'],
  ] as const)('両端の数と線を %j に変える', (relation, line) => {
    expect(run(chart('A ||--o{ B : x'), setRelation('e:A>B', relation))).toBe(chart(line));
  });

  it('言葉で書いた線も、記号にして変える', () => {
    const source = chart('A one or more to zero or more B : x');
    expect(run(source, setRelation('e:A>B', ONE_TO_MANY))).toBe(chart('A ||--o{ B : x'));
  });

  it('表示名と線の文字は、記号を含んでいても、そのまま図に出る', async () => {
    const typed = fc
      .array(fc.constantFrom(...'aあ "#&<>`;:%$\\n[]{}()|~*-\n'), { maxLength: 10 })
      .map((c) => c.join('').trim())
      .filter((s) => s !== '');
    await fc.assert(
      fc.property(typed, (label) => {
        run(chart('A', 'A ||--o{ B : x'), rename('A', label));
        run(chart('A', 'A ||--o{ B : x'), relabel('e:A>B', label));
      }),
      { numRuns: 150 },
    );
  });
});

// @verifies SPEC-ER-005
describe('IT-ERREMOVE ER 図から消す', () => {
  it('エンティティを消すと、線と色の指定も消し、つながっていたエンティティは残す', () => {
    const source = chart(
      'A {',
      '  int x',
      '}',
      'A ||--o{ B : 使う',
      'A:::hot',
      'style A fill:#fff',
      'class A,B hot',
      'C',
    );
    expect(run(source, remove('A'))).toBe(chart('B', 'class B hot', 'C'));
  });

  it('線を消しても、両端のエンティティは残す', () => {
    expect(run(chart('A ||--o{ B : x', 'B ||--o{ C : y'), removeEdge('e:A>B'))).toBe(
      chart('A', 'B ||--o{ C : y'),
    );
  });

  it('色の指定より前に現れなくなるエンティティは、名前を残す', () => {
    const source = chart('A ||--o{ B : x', 'class A,B hot', 'B ||--o{ C : y');
    expect(run(source, removeEdge('e:A>B'))).toBe(
      chart('A', 'B', 'class A,B hot', 'B ||--o{ C : y'),
    );
  });

  it('中のエンティティがなくなった subgraph は、一緒に消す', () => {
    const source = chart('subgraph Out', '  subgraph In', '    A', '  end', '  B', 'end', 'C');
    expect(run(source, remove('A'))).toBe(chart('subgraph Out', '  B', 'end', 'C'));
    expect(run(source, remove('A', 'B'))).toBe(chart('C'));
  });
});

// @verifies SPEC-ER-006
describe('IT-ERREFUSE ER 図で、できないこと', () => {
  it.each([
    ['自分自身につなぐ', 'A', connect('A', 'A')],
    ['ないエンティティにつなぐ', 'A', connect('A', 'Z')],
    ['空の名前', 'A', rename('A', ' ')],
    ['Markdown の名前', 'A["`**b**`"]', rename('A', 'x')],
    ['位置を動かす', 'A', { kind: 'moveNode', nodeId: 'A', to: { x: 1, y: 1 } }],
    ['使われている ID', 'A', add('A', 'x')],
    ['ほかの図の形', 'A', { kind: 'addNode', nodeId: 'B', label: 'x', shape: 'circle' }],
    ['Markdown の線の文字', 'A ||--o{ B : "`**x**`"', relabel('e:A>B', 'y')],
  ] as const)('%s は、理由を返す', (_, line, op) => {
    expect(run(chart(line), op)).toMatchObject(refused);
  });

  it('操作したところ以外も変わった図は、見分ける', () => {
    const before = graphOf(chart('A {', '  int x', '}', 'A ||--o{ B : x'));
    const op = rename('A', '犬');
    const check = (...lines: string[]) => isExpectedErEdit(before, graphOf(chart(...lines)), op);
    expect(check('A["犬"] {', '  int x', '}', 'A ||--o{ B : x')).toBe(true);
    expect(check('A["犬"]', 'A ||--o{ B : x')).toBe(false);
    expect(check('A["犬"] {', '  int x', '}', 'A ||..o{ B : x')).toBe(false);
    expect(check('A["犬"] {', '  int x', '}', 'A ||--|{ B : x')).toBe(false);
  });

  it('誤りのある本文を、誤りと判断する', () => {
    expect(hasErrors(mermaidParser.parse(chart('A ||--o{ B')))).toBe(true);
  });
});

// @verifies SPEC-ER-006
describe('IT-ERANY どんな ER 図でも、操作したところだけが変わる', () => {
  const id = fc.constantFrom('A', 'B', 'C', '"D e"');
  const label = fc.oneof(
    fc.string({ unit: 'grapheme', maxLength: 8 }),
    fc.string({ unit: fc.constantFrom(...'a;:#&<>"`%$\\n {}[]()*-|o\n'), maxLength: 10 }),
    fc.constantFrom('||--o{', '%%{', '#quot;', ': x', 'subgraph', 'end', '}', '---'),
  );
  const line = fc.constantFrom('||--o{', '}|..|{', '|o--o|', '||--||', 'one or more to only one');
  const statement = fc.oneof(
    { weight: 4, arbitrary: fc.tuple(id, line, id).map(([a, l, b]) => `${a} ${l} ${b} : x`) },
    { weight: 2, arbitrary: fc.tuple(id, id).map(([a, b]) => `${a} ||--o{ ${b} : "持つ もの"`) },
    id,
    id.map((a) => `${a}["表示 名"] {\n    int x PK "説明"\n    string y\n  }`),
    fc.tuple(id, id).map(([a, b]) => `subgraph Z\n    ${a}\n    ${b}\n  end`),
    fc.constantFrom('%% コメント', '', 'A:::hot', 'style A fill:red', 'class A,B hot'),
  );
  const source = fc
    .tuple(fc.array(statement, { minLength: 1, maxLength: 8 }), fc.constantFrom('\n', '\r\n'))
    .map(([lines, eol]) => chart(...lines).replaceAll('\n', eol));
  const mark = fc.constantFrom('onlyOne', 'zeroOrOne', 'zeroOrMore', 'oneOrMore' as const);
  const relation = fc.record({ start: mark, end: mark, dotted: fc.boolean() });

  it('書き換えた本文を読み直すと、操作で決まる図と一致する', async () => {
    let accepted = 0;
    let refusedCount = 0;
    const runs = fc.record({ text: source, n: fc.nat(), m: fc.nat(), kind: fc.nat(6), label });
    await fc.assert(
      fc.property(runs, relation, ({ text, n, m, kind, label: written }, ends) => {
        const before = mermaidParser.parse(text);
        fc.pre(!hasErrors(before));
        const { graph } = before;
        const node = graph.nodes[n % graph.nodes.length];
        const other = graph.nodes[m % graph.nodes.length];
        const edge = graph.edges[n % Math.max(1, graph.edges.length)];
        if (!node || !other) return;
        const ops: (GraphOperation | null)[] = [
          rename(node.id, written),
          add('N1', written),
          connect(node.id, other.id),
          edge ? relabel(edge.id, written) : null,
          remove(node.id),
          edge ? removeEdge(edge.id) : null,
          edge ? setRelation(edge.id, ends) : null,
        ];
        const op = ops[kind];
        if (!op) return;
        const plan = planEdit(text, graph, op);
        if (!plan.ok) return;
        const result = applyEdits(text, plan.edits);
        const after = mermaidParser.parse(result);
        // 読み直して違っていれば、画面では断る。そうなるのは、まれでなければならない
        if (hasErrors(after) || !isExpectedErEdit(graph, after.graph, op)) {
          refusedCount++;
          return;
        }
        accepted++;
        expect(result.match(/%% コメント/g)).toEqual(text.match(/%% コメント/g));
        expect(result.replaceAll('\r\n', '').includes('\n')).toBe(
          text.replaceAll('\r\n', '').includes('\n'),
        );
      }),
      { numRuns: 2000 },
    );
    expect(accepted).toBeGreaterThan(800);
    expect(refusedCount).toBeLessThan(accepted / 20);
  });
});
