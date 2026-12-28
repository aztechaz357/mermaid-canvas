import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { addedMemberId, isExpectedClassEdit } from '../application/class-edit-check.ts';
import { hasErrors } from '../application/diagram-parser.ts';
import { unsupportedNotes } from '../application/diagram-view.ts';
import { relationOf } from '../domain/class-edit.ts';
import type { ClassMember } from '../domain/graph.ts';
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
const addMember = (nodeId: string, text: string) => ({ kind: 'addMember', nodeId, text }) as const;
const editMember = (memberId: string, text: string) =>
  ({ kind: 'editMember', memberId, text }) as const;
const moveMember = (memberId: string, by: -1 | 1) =>
  ({ kind: 'moveMember', memberId, by }) as const;
const setAnnotation = (nodeId: string, annotation: string) =>
  ({ kind: 'setAnnotation', nodeId, annotation }) as const;
const setType = (nodeId: string, type: string) =>
  ({ kind: 'setTypeParameter', nodeId, type }) as const;
const setMultiplicity = (edgeId: string, side: 'start' | 'end', text: string) =>
  ({ kind: 'setMultiplicity', edgeId, side, text }) as const;
const removeMember = (...memberIds: string[]) =>
  ({ kind: 'remove', nodeIds: [], edgeIds: [], memberIds }) as const;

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
    const shown = ({ text, look }: ClassMember) => ({ text, look });
    const boxes = graph.nodes.map((n) => n.classBox);
    const seen = boxes.map(
      (b) => b && { ...b, attributes: b.attributes.map(shown), methods: b.methods.map(shown) },
    );
    expect(seen).toEqual([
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
  it('丸で書くインターフェースを知らせる', () => {
    expect(unsupportedNotes(graphOf(chart('class A')))).toEqual([]);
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

// @verifies SPEC-CLASS-009
describe('IT-CLMEMBER 属性と操作を、図から足し、変え、消す', () => {
  it('属性と操作に、書いた行と ID がある', () => {
    const [node] = graphOf(chart('class A {', '  +x', '  +f()$', '}', 'A : -y')).nodes;
    expect(node?.classBox?.attributes.map((m) => [m.id, m.written])).toEqual([
      ['m:A#1', '+x'],
      ['m:A#3', '-y'],
    ]);
    expect(node?.classBox?.methods.map((m) => [m.id, m.written])).toEqual([['m:A#2', '+f()$']]);
  });

  it.each([
    [
      ['class A {', '  +x', '}'],
      ['class A {', '  +x', '  +y : int', '}'],
    ],
    [
      ['class A {', '}'],
      ['class A {', '  +y : int', '}'],
    ],
    [['class A {}'], ['class A {', '  +y : int', '}']],
    [['class A'], ['class A {', '  +y : int', '}']],
    [['class A~T~["犬"]'], ['class A~T~["犬"] {', '  +y : int', '}']],
    [['A --> B'], ['A --> B', 'class A {', '  +y : int', '}']],
    [
      ['namespace N {', '  class A {', '    +x', '  }', '}'],
      ['namespace N {', '  class A {', '    +x', '    +y : int', '  }', '}'],
    ],
    [
      ['class A {', '  +x', '}', 'A : +z', 'class A {', '  +w', '}'],
      ['class A {', '  +x', '}', 'A : +z', 'class A {', '  +w', '  +y : int', '}'],
    ],
  ])('%j のクラスに属性を足す', (before, after) => {
    expect(run(chart(...before), addMember('A', ' +y : int '))).toBe(chart(...after));
  });

  it.each([
    [['class A', 'A : +y', 'A : +f()'], '+y', 'm:A#1'],
    [['class A {', '  +y', '}', 'A : +y'], '+y', 'm:A#2'],
    [['class A {', '  +f()', '}', 'A : +y'], '+y', 'm:A#2'],
    [['A : +y'], '+y', 'm:A#2'],
  ])('%j に同じ行があっても、足した行の ID を返す', (lines, text, id) => {
    const source = chart(...lines);
    const before = graphOf(source);
    const plan = planEdit(source, before, addMember('A', text));
    if (!plan.ok) throw new Error('足せない');
    const after = graphOf(applyEdits(source, plan.edits));
    const at = plan.edits[0]?.range.start ?? -1;
    expect(addedMemberId(before, after, 'A', at)).toBe(id);
  });

  it('書いてある場所で、属性と操作を変える', () => {
    const source = chart('class A {', '  +x', '  +f()', '}', 'A : -y');
    expect(run(source, editMember('m:A#1', '#x int$'))).toBe(
      chart('class A {', '  #x int$', '  +f()', '}', 'A : -y'),
    );
    expect(run(source, editMember('m:A#3', '+g() bool'))).toBe(
      chart('class A {', '  +x', '  +f()', '}', 'A : +g() bool'),
    );
  });

  it('書いてある場所から、属性と操作を消す', () => {
    const source = chart('class A {', '  +x', '  +f()', '}', 'A : -y', 'class B { +z }');
    expect(run(source, removeMember('m:A#1', 'm:A#3', 'm:B#1'))).toBe(
      chart('class A {', '  +f()', '}', 'class B {  }'),
    );
  });

  it('クラスと一緒に選んだ属性も、クラスごと消す', () => {
    const source = chart('class A {', '  +x', '}', 'class B');
    expect(run(source, { ...remove('A'), memberIds: ['m:A#1'] })).toBe(chart('class B'));
  });

  it('同じ種類の中で、並び順を変える', () => {
    const source = chart('class A {', '  +x', '  +f()', '}', 'A : -y');
    expect(run(source, moveMember('m:A#3', -1))).toBe(
      chart('class A {', '  -y', '  +f()', '}', 'A : +x'),
    );
    expect(run(source, moveMember('m:A#1', 1))).toBe(
      chart('class A {', '  -y', '  +f()', '}', 'A : +x'),
    );
  });
});

// @verifies SPEC-CLASS-011
describe('IT-CLDECOR 種類・型引数・多重度を、図から変える', () => {
  it.each([
    [['class A'], 'interface', ['class A', '<<interface>> A']],
    [['A --> B~T~'], 'enum', ['A --> B~T~', '<<enum>> A']],
    [['class A {', '  <<x>>', '  +y', '}'], 'enum', ['class A {', '  <<enum>>', '  +y', '}']],
    [['class A <<x>>'], 'enum', ['class A <<enum>>']],
    [['class A', '<<x>> A', '<<y>> A'], 'enum', ['class A', '<<enum>> A', '<<y>> A']],
    [['class A', 'A : <<x>>'], 'enum', ['class A', 'A : <<enum>>']],
    [['class A <<x>> {', '  <<y>>', '}', '<<z>> A'], '', ['class A {', '}']],
    [['class A', '<<x>> A'], '', ['class A']],
    [['class A {', '  <<x>>', '  +y', '}'], '', ['class A {', '  +y', '}']],
  ])('%j の種類を「%s」にする', (before, annotation, after) => {
    expect(run(chart(...before), setAnnotation('A', annotation))).toBe(chart(...after));
  });

  it('本体の中の種類は、空白や / を含めて書き換えられる', () => {
    const source = chart('class A {', '  <<struct / 01_app>>', '  +y', '}');
    expect(run(source, setAnnotation('A', 'struct / 02_app'))).toBe(
      chart('class A {', '  <<struct / 02_app>>', '  +y', '}'),
    );
    expect(run(source, setAnnotation('A', 'a{b'))).toEqual(refused);
    expect(run(source, setAnnotation('A', 'a>'))).toEqual(refused);
  });

  it('変えずに閉じると、決まりに合わない種類でも、何も書き換えない', () => {
    const source = chart('class A', '<<x>> A');
    expect(run(source, setAnnotation('A', 'x'))).toBe(source);
    const spaced = chart('class A {', '  <<struct / 01_app>>', '}');
    expect(run(spaced, setAnnotation('A', ' struct / 01_app '))).toBe(spaced);
  });

  it('文の形の種類は、1 語に限る', () => {
    expect(run(chart('class A', '<<x>> A'), setAnnotation('A', 'a b'))).toEqual(refused);
    expect(run(chart('class A'), setAnnotation('A', 'a b'))).toEqual(refused);
  });

  it.each([
    [['class A'], 'T', ['class A~T~']],
    [['class A~T~', 'A~T~ --> B'], 'K', ['class A~K~', 'A~T~ --> B']],
    [['A --> B', 'class A'], 'T', ['A~T~ --> B', 'class A']],
    [['class A~T~["犬"]', 'A~int~ --> B'], '', ['class A["犬"]', 'A --> B']],
  ])('%j の型引数を「%s」にする', (before, type, after) => {
    expect(run(chart(...before), setType('A', type))).toBe(chart(...after));
  });

  it('線の両端の多重度を付け、変え、外す', () => {
    const source = chart('A --> B : 持つ', 'C "1" --> "*" D');
    expect(run(source, setMultiplicity('e:A>B', 'start', '1'))).toBe(
      chart('A "1" --> B : 持つ', 'C "1" --> "*" D'),
    );
    expect(run(source, setMultiplicity('e:A>B', 'end', '0..*'))).toBe(
      chart('A --> "0..*" B : 持つ', 'C "1" --> "*" D'),
    );
    expect(run(source, setMultiplicity('e:C>D', 'end', 'many'))).toBe(
      chart('A --> B : 持つ', 'C "1" --> "many" D'),
    );
    expect(run(source, setMultiplicity('e:C>D', 'start', ''))).toBe(
      chart('A --> B : 持つ', 'C --> "*" D'),
    );
    expect(run(source, setMultiplicity('e:C>D', 'end', ' '))).toBe(
      chart('A --> B : 持つ', 'C "1" --> D'),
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
    ['空の属性', 'class A', addMember('A', ' ')],
    ['ないクラスの属性', 'class A', addMember('Z', '+x')],
    ['丸で書いたインターフェースの属性', 'I ()-- A', addMember('()I', '+x')],
    ['空にする', 'A : +x', editMember('m:A#1', '')],
    ['ない属性', 'A : +x', editMember('m:A#9', '+y')],
    ['いちばん上より上', 'A : +x', moveMember('m:A#1', -1)],
    ['いちばん下より下', 'A : +x', moveMember('m:A#1', 1)],
    ['ない属性を消す', 'A : +x', removeMember('m:A#9')],
    ['空白の入った種類', 'class A', setAnnotation('A', 'a b')],
    ['かっこの入った種類', 'class A', setAnnotation('A', 'a>>')],
    ['ないクラスの種類', 'class A', setAnnotation('Z', 'x')],
    ['丸で書いたインターフェースの種類', 'I ()-- A', setAnnotation('()I', 'x')],
    ['~ の入った型引数', 'class A', setType('A', 'a~b')],
    ['丸で書いたインターフェースの型引数', 'I ()-- A', setType('()I', 'T')],
    ['引用符の入った多重度', 'A --> B', setMultiplicity('e:A>B', 'start', 'a"b')],
    ['ない線の多重度', 'A --> B', setMultiplicity('e:Z>B', 'start', '1')],
    ['丸で書いたインターフェースの多重度', 'I ()-- A', setMultiplicity('e:I>A', 'end', '1')],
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
    const edit = editMember('m:A#1', '-x');
    expect(isExpectedClassEdit(before, after('class A {', '  -x', '}', 'A --> B'), edit)).toBe(
      true,
    );
    expect(isExpectedClassEdit(before, after('class A {', '  +x', '}', 'A --> B'), edit)).toBe(
      false,
    );
    expect(
      isExpectedClassEdit(before, after('class A {', '  -x', '  +y', '}', 'A --> B'), edit),
    ).toBe(false);
  });

  it('属性の行に書くと、ほかの意味になる文字は、断る', () => {
    /** 書き換えを断るか。読み直して確かめる段階で断るものも含む */
    const isRefused = (source: string, op: GraphOperation) => {
      const before = graphOf(source);
      const plan = planEdit(source, before, op);
      if (!plan.ok) return true;
      const after = mermaidParser.parse(applyEdits(source, plan.edits));
      return hasErrors(after) || !isExpectedClassEdit(before, after.graph, op);
    };
    const source = chart('class A {', '  +x', '}');
    for (const written of ['}', '<<interface>>', '%% x', 'a\nb'])
      expect(isRefused(source, editMember('m:A#1', written))).toBe(true);
    expect(isRefused(chart('A : +x'), editMember('m:A#1', 'a : b'))).toBe(true);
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
    const run = fc.record({
      text: source,
      n: fc.nat(),
      m: fc.nat(),
      kind: fc.nat(14),
      label,
      type,
    });
    await fc.assert(
      fc.property(run, ({ text, n, m, kind, label: written, type }) => {
        const before = mermaidParser.parse(text);
        fc.pre(!hasErrors(before));
        const { graph } = before;
        const node = graph.nodes[n % graph.nodes.length];
        const other = graph.nodes[m % graph.nodes.length];
        const edge = graph.edges[n % Math.max(1, graph.edges.length)];
        const members = graph.nodes.flatMap((x) =>
          x.classBox ? [...x.classBox.attributes, ...x.classBox.methods] : [],
        );
        const member = members[m % Math.max(1, members.length)];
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
          addMember(node.id, written),
          member ? editMember(member.id, written) : null,
          member ? removeMember(member.id) : null,
          member ? moveMember(member.id, n % 2 === 0 ? -1 : 1) : null,
          setAnnotation(node.id, m % 3 === 0 ? '' : 'service'),
          setType(node.id, m % 3 === 0 ? '' : 'K'),
          edge
            ? setMultiplicity(edge.id, n % 2 === 0 ? 'start' : 'end', m % 3 === 0 ? '' : '0..1')
            : null,
          edge ? setMultiplicity(edge.id, n % 2 === 0 ? 'start' : 'end', written) : null,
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
