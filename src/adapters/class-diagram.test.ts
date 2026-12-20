import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { isExpectedClassEdit } from '../application/class-edit-check.ts';
import { hasErrors } from '../application/diagram-parser.ts';
import { unsupportedNotes } from '../application/diagram-view.ts';
import { relationOf } from '../domain/class-edit.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

const chart = (...lines: string[]) =>
  ['classDiagram', ...lines.map((l) => `  ${l}`), ''].join('\n');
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
  expect(isExpectedClassEdit(before, graphOf(after), op)).toBe(true);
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

// @verifies SPEC-CLASS-001 SPEC-CLASS-002
describe('IT-CLREAD クラス図を読む', () => {
  it('名前・種類・属性・操作を読む', () => {
    const graph = graphOf(
      chart(
        'direction LR',
        'class Animal {',
        '  <<abstract>>',
        '  +String name',
        '  -List~List~int~~ ids',
        '  +eat(food)* bool',
        '}',
        'Animal : +count()$ int',
        'class Dog["犬 です"]',
        'class Cage~T~',
      ),
    );
    expect(graph.direction).toBe('LR');
    expect(graph.nodes.map((n) => [n.id, n.label, n.shape])).toEqual([
      ['Animal', 'Animal', 'class'],
      ['Dog', '犬 です', 'class'],
      ['Cage', 'Cage', 'class'],
    ]);
    expect(graph.nodes.map((n) => n.classBox)).toEqual([
      {
        annotation: 'abstract',
        type: '',
        attributes: [
          { text: '+String name', look: 'normal' },
          { text: '-List<List<int>> ids', look: 'normal' },
        ],
        methods: [
          { text: '+eat(food) : bool', look: 'italic' },
          { text: '+count() : int', look: 'underline' },
        ],
      },
      { annotation: '', type: '', attributes: [], methods: [] },
      { annotation: '', type: 'T', attributes: [], methods: [] },
    ]);
  });

  it.each([
    ['A <|-- B', 'extension', 'none', 'line'],
    ['A ..|> B', 'none', 'extension', 'dottedLine'],
    ['A *-- B', 'composition', 'none', 'line'],
    ['A o-- B', 'aggregation', 'none', 'line'],
    ['A --> B', 'none', 'dependency', 'line'],
    ['A ..> B', 'none', 'dependency', 'dottedLine'],
    ['A -- B', 'none', 'none', 'line'],
  ])('%s の線と、両端の形を読む', (line, start, end, kind) => {
    expect(graphOf(chart(line)).edges).toMatchObject([
      { from: 'A', to: 'B', label: '', kind, relation: { start, end, startText: '', endText: '' } },
    ]);
  });

  it('多重度と、線の文字を読む', () => {
    expect(graphOf(chart('A "1" --> "0..*" B : 持つ')).edges).toMatchObject([
      { label: '持つ', relation: { startText: '1', endText: '0..*' } },
    ]);
  });

  it('namespace を、同じ名前のクラスと区別して枠にする', () => {
    const { frames, nodes } = graphOf(
      chart('namespace Zoo.In["園"] {', '  class Zoo', '}', 'class B'),
    );
    expect(frames).toMatchObject([
      { kind: 'namespace', title: 'Zoo', parent: null, nodeIds: [] },
      { kind: 'namespace', title: '園', parent: frames[0]?.id, nodeIds: ['Zoo'] },
    ]);
    const ids = [...frames, ...nodes].map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

// @verifies SPEC-CLASS-007
describe('IT-CLHIDE クラス図の、まだ出せないもの', () => {
  it('メモと、丸で書くインターフェースを知らせる', () => {
    expect(unsupportedNotes(graphOf(chart('class A')))).toEqual([]);
    expect(unsupportedNotes(graphOf(chart('class A', 'note for A "メモ"')))).toHaveLength(1);
    expect(unsupportedNotes(graphOf(chart('I ()-- A')))).toHaveLength(1);
  });
});

// @verifies SPEC-CLASS-003 SPEC-CLASS-004
describe('IT-CLEDIT クラス図を、図から足して変える', () => {
  it('クラスを足し、つなぐ', () => {
    const add = { kind: 'addNode', nodeId: 'N1', label: '新しい "型"', shape: 'class' } as const;
    const source = chart('class A~T~', 'class `B c`');
    expect(run(source, add)).toBe(
      chart('class A~T~', 'class `B c`', 'class N1["新しい #quot;型#quot;"]'),
    );
    expect(run(source, connect('A', 'B c'))).toBe(
      chart('class A~T~', 'class `B c`', 'A --> `B c`'),
    );
    expect(run('classDiagram', add)).toBe('classDiagram\n  class N1["新しい #quot;型#quot;"]');
  });

  it.each([
    [['class A'], ['class A["犬"]']],
    [
      ['class A~T~ {', '  +x', '}'],
      ['class A~T~["犬"] {', '  +x', '}'],
    ],
    [['class A["猫"]:::hot'], ['class A["犬"]:::hot']],
    [
      ['class A["猫"]', 'class A["鳥"]'],
      ['class A["猫"]', 'class A["犬"]'],
    ],
    [['A --> B'], ['A --> B', 'class A["犬"]']],
    [
      ['A : +x', 'A --> B'],
      ['A : +x', 'A --> B', 'class A["犬"]'],
    ],
  ])('%j のクラスの表示名を変える', (before, after) => {
    expect(run(chart(...before), rename('A', '犬'))).toBe(chart(...after));
  });

  it('線の文字を付け、変え、消す', () => {
    const source = chart('A --> "1" B', 'A --> C : 古い');
    expect(run(source, relabel('e:A>B', 'a:b; c'))).toBe(
      chart('A --> "1" B : a#58;b#59; c', 'A --> C : 古い'),
    );
    expect(run(source, relabel('e:A>C', '新しい'))).toBe(chart('A --> "1" B', 'A --> C : 新しい'));
    expect(run(source, relabel('e:A>C', ''))).toBe(chart('A --> "1" B', 'A --> C'));
  });

  it.each([
    ['inheritance', 'A --|> B'],
    ['realization', 'A ..|> B'],
    ['composition', 'A *-- B'],
    ['aggregation', 'A o-- B'],
    ['association', 'A --> B'],
    ['dependency', 'A ..> B'],
  ] as const)('線を %s に変える', (type, line) => {
    const source = chart('A -- B');
    const relation = relationOf(type, graphOf(source).edges[0]?.relation);
    expect(run(source, { kind: 'setRelation', edgeId: 'e:A>B', relation })).toBe(chart(line));
  });

  it('線の種類を変えても、もとの向きを保つ', () => {
    const source = chart('Animal "1"<|--"2" Dog : 継承');
    const now = graphOf(source).edges[0]?.relation;
    const set = (relation: ReturnType<typeof relationOf>) =>
      run(source, { kind: 'setRelation', edgeId: 'e:Animal>Dog', relation });
    expect(set(relationOf('realization', now))).toBe(chart('Animal "1"<|.."2" Dog : 継承'));
    expect(set(relationOf('aggregation', now))).toBe(chart('Animal "1"--o"2" Dog : 継承'));
  });

  it('線の記号が、となりの名前とくっつかないようにする', () => {
    const relation = relationOf('aggregation', undefined);
    expect(run(chart('A--B'), { kind: 'setRelation', edgeId: 'e:A>B', relation })).toBe(
      chart('A o--B'),
    );
  });

  it('表示名と線の文字は、記号を含んでいても、そのまま図に出る', async () => {
    const typed = fc
      .array(fc.constantFrom(...'aあ "#&<>`;:%$\\n[]{}()|~*\n'), { maxLength: 10 })
      .map((c) => c.join('').trim())
      .filter((s) => s !== '');
    await fc.assert(
      fc.property(typed, (label) => {
        run(chart('class A', 'A --> B'), rename('A', label));
        run(chart('class A', 'A --> B'), relabel('e:A>B', label));
      }),
      { numRuns: 150 },
    );
  });
});

// @verifies SPEC-CLASS-005
describe('IT-CLREMOVE クラス図から消す', () => {
  it('クラスを消すと、線・属性・種類・メモ・色の指定も消し、つながっていたクラスは残す', () => {
    const source = chart(
      'class A {',
      '  +x',
      '}',
      'A --> B~T~ : 使う',
      'A : +y',
      '<<interface>> A',
      'note for A "メモ"',
      'style A fill:#fff',
      'cssClass "A,B" hot',
      'click A href "http://example.com"',
      'class C',
    );
    expect(run(source, remove('A'))).toBe(chart('class B~T~', 'cssClass "B" hot', 'class C'));
  });

  it('線を消しても、両端のクラスは残す', () => {
    expect(run(chart('A --> B', 'B --> C'), removeEdge('e:A>B'))).toBe(chart('class A', 'B --> C'));
  });

  it('中のクラスがなくなった namespace は、一緒に消す', () => {
    const source = chart(
      'namespace Out {',
      '  namespace In {',
      '    class A',
      '  }',
      '  class B',
      '}',
      'class C',
    );
    expect(run(source, remove('A'))).toBe(chart('namespace Out {', '  class B', '}', 'class C'));
    expect(run(source, remove('A', 'B'))).toBe(chart('class C'));
  });

  it('丸で書いたインターフェースを消しても、相手のクラスは残す', () => {
    const source = chart('I ()-- A', 'J ()-- A');
    const [first] = graphOf(source).nodes.filter((n) => n.label === 'I');
    expect(run(source, remove(first?.id ?? ''))).toBe(chart('J ()-- A'));
  });
});

// @verifies SPEC-CLASS-006
describe('IT-CLREFUSE クラス図で、できないこと', () => {
  it.each([
    ['自分自身につなぐ', 'class A', connect('A', 'A')],
    ['ないクラスにつなぐ', 'class A', connect('A', 'Z')],
    ['空の名前', 'class A', rename('A', ' ')],
    ['Markdown の名前', 'class A["`**b**`"]', rename('A', 'x')],
    ['位置を動かす', 'class A', { kind: 'moveNode', nodeId: 'A', to: { x: 1, y: 1 } }],
    ['使われている ID', 'class A', { kind: 'addNode', nodeId: 'A', label: 'x', shape: 'class' }],
    ['ほかの図の形', 'class A', { kind: 'addNode', nodeId: 'B', label: 'x', shape: 'circle' }],
  ] as const)('%s は、理由を返す', (_, line, op) => {
    expect(run(chart(line), op)).toMatchObject(refused);
  });

  it('操作したところ以外も変わった図は、見分ける', () => {
    const before = graphOf(chart('class A {', '  +x', '}', 'A --> B'));
    const op = rename('A', '犬');
    const after = (...lines: string[]) => graphOf(chart(...lines));
    const check = (...lines: string[]) => isExpectedClassEdit(before, after(...lines), op);
    expect(check('class A["犬"] {', '  +x', '}', 'A --> B')).toBe(true);
    expect(check('class A["犬"]', 'A --> B')).toBe(false);
    expect(check('class A["犬"] {', '  +x', '}', 'A ..> B')).toBe(false);
    expect(check('class A["犬"] {', '  +x', '}', 'A --> "1" B')).toBe(false);
  });

  it('誤りのある本文を、誤りと判断する', () => {
    expect(hasErrors(mermaidParser.parse(chart('A --> B; B --> C')))).toBe(true);
  });
});

// @verifies SPEC-CLASS-006
describe('IT-CLANY どんなクラス図でも、操作したところだけが変わる', () => {
  const id = fc.constantFrom('A', 'B', 'C', 'D~T~');
  const label = fc.oneof(
    fc.string({ unit: 'grapheme', maxLength: 8 }),
    fc.string({ unit: fc.constantFrom(...'a;:#&<>"`%$\\n {}[]()*-|~\n'), maxLength: 10 }),
    fc.constantFrom('-->', '<<x>>', '%%{', '#quot;', ': x', 'class A', 'note', '}', '---'),
  );
  const arrow = fc.constantFrom('-->', '<|--', '*--', '--o', '..>', '..|>', '--', '<..');
  const line = fc.oneof(
    { weight: 4, arbitrary: fc.tuple(id, arrow, id).map((parts) => parts.join(' ')) },
    { weight: 2, arbitrary: fc.tuple(id, id).map(([a, b]) => `${a} "1" --> "*" ${b} : 持つ`) },
    id.map((a) => `class ${a}`),
    id.map((a) => `class ${a}["表示 名"] {\n    +x int\n    +f()$\n  }`),
    id.map((a) => `${a} : +y`),
    fc.tuple(id, id).map(([a, b]) => `namespace Z {\n    class ${a}\n    class ${b}\n  }`),
    fc.constantFrom('%% コメント', '', 'note "全体"', 'note for A "メモ"', 'I ()-- A'),
    fc.constantFrom('class A\n  <<interface>> A', 'style A fill:red', 'cssClass "A,B" hot'),
  );
  const source = fc
    .tuple(fc.array(line, { minLength: 1, maxLength: 8 }), fc.constantFrom('\n', '\r\n'))
    .map(([lines, eol]) => chart(...lines).replaceAll('\n', eol));
  const type = fc.constantFrom('inheritance', 'composition', 'aggregation', 'dependency' as const);

  it('書き換えた本文を読み直すと、操作で決まる図と一致する', async () => {
    let accepted = 0;
    let refusedCount = 0;
    const run = fc.record({ text: source, n: fc.nat(), m: fc.nat(), kind: fc.nat(6), label, type });
    await fc.assert(
      fc.property(run, ({ text, n, m, kind, label: written, type }) => {
        const before = mermaidParser.parse(text);
        fc.pre(!hasErrors(before));
        const { graph } = before;
        const node = graph.nodes[n % graph.nodes.length];
        const other = graph.nodes[m % graph.nodes.length];
        const edge = graph.edges[n % Math.max(1, graph.edges.length)];
        if (!node || !other) return;
        const ops: (GraphOperation | null)[] = [
          rename(node.id, written),
          { kind: 'addNode', nodeId: 'N1', label: written, shape: 'class' },
          connect(node.id, other.id),
          edge ? relabel(edge.id, written) : null,
          remove(node.id),
          edge ? removeEdge(edge.id) : null,
          edge
            ? {
                kind: 'setRelation',
                edgeId: edge.id,
                relation: relationOf(type, edge.relation),
              }
            : null,
        ];
        const op = ops[kind];
        if (!op) return;
        const plan = planEdit(text, graph, op);
        if (!plan.ok) return;
        const result = applyEdits(text, plan.edits);
        const after = mermaidParser.parse(result);
        // 読み直して違っていれば、画面では断る。そうなるのは、まれでなければならない
        if (hasErrors(after) || !isExpectedClassEdit(graph, after.graph, op)) {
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
