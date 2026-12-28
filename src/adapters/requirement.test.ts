import { describe, expect, it } from 'vitest';
import { unsupportedNotes } from '../application/diagram-view.ts';
import { isExpectedEdit } from '../application/edit-check.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { RELATION_WORDS, REQUIREMENT_KINDS } from '../domain/requirement-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';
import { mermaidRenderer } from './mermaid-renderer.ts';

const diagram = (...lines: string[]) =>
  ['requirementDiagram', ...lines.map((l) => (l === '' ? l : `  ${l}`)), ''].join('\n');
const parse = (source: string) => {
  const { graph, problems } = mermaidParser.parse(source);
  expect(problems.filter((p) => p.severity === 'error')).toEqual([]);
  return graph;
};
/** 操作した後の本文。断られたら、その理由 */
function edit(source: string, op: GraphOperation): string {
  const graph = parse(source);
  const plan = planEdit(source, graph, op);
  if (!plan.ok) return `断る: ${typeof plan.reason === 'string' ? plan.reason : plan.reason.ja}`;
  const after = applyEdits(source, plan.edits);
  const outcome = mermaidParser.parse(after);
  if (outcome.problems.some((p) => p.severity === 'error')) return `誤り: ${after}`;
  return isExpectedEdit(graph, outcome.graph, op) ? after : `違う図: ${after}`;
}
const remove = (nodeIds: string[], edgeIds: string[] = []): GraphOperation => ({
  kind: 'remove',
  nodeIds,
  edgeIds,
});
const rename = (nodeId: string, label: string): GraphOperation => ({
  kind: 'renameLabel',
  nodeId,
  label,
});
const edgeId = (source: string, at = 0) => parse(source).edges[at]?.id ?? '';

const LOGIN = diagram(
  'functionalRequirement "ログイン" {',
  '  id: "1.1"',
  '  text: "パスワードで入れる"',
  '  risk: High',
  '  verifymethod: test',
  '}',
  '%% 設計',
  'element auth {',
  '  type: "design"',
  '  docref: src/auth',
  '}',
  'element loginTest {',
  '  type: "test"',
  '}',
  '',
  'auth - satisfies -> "ログイン"',
  '"ログイン" <- verifies - loginTest',
);

// @verifies SPEC-REQUIREMENT-001 SPEC-REQUIREMENT-002 SPEC-REQUIREMENT-007
describe('IT-REQREAD 要求図を読む', () => {
  it('要求と要素を区別し、種類と項目を読む', () => {
    const { nodes, direction } = parse(LOGIN);
    expect(direction).toBe('TB');
    expect(nodes.map((n) => [n.id, n.shape, n.label, n.requirement])).toEqual([
      [
        'ログイン',
        'requirement',
        'ログイン',
        {
          kind: 'functionalRequirement',
          fields: { id: '1.1', text: 'パスワードで入れる', risk: 'high', verifyMethod: 'test' },
        },
      ],
      [
        'auth',
        'element',
        'auth',
        { kind: 'element', fields: { type: 'design', docRef: 'src/auth' } },
      ],
      ['loginTest', 'element', 'loginTest', { kind: 'element', fields: { type: 'test' } }],
    ]);
  });

  it('満たす設計と検証するテストを、書く向きによらずに読む', () => {
    const { edges } = parse(LOGIN);
    expect(edges.map((e) => [e.from, e.to, e.requirement, e.label, e.kind])).toEqual([
      ['auth', 'ログイン', 'satisfies', '«satisfies»', 'dottedOpen'],
      ['loginTest', 'ログイン', 'verifies', '«verifies»', 'dottedOpen'],
    ]);
  });

  it.each(REQUIREMENT_KINDS)('要求の種類 %s を読む', (kind) => {
    const [node] = parse(diagram(`${kind} a {`, '}')).nodes;
    expect(node?.requirement).toEqual({ kind, fields: {} });
  });

  it.each(RELATION_WORDS)('関係 %s を読む', (word) => {
    const { edges } = parse(
      diagram('requirement a {', '}', 'element b {', '}', `b - ${word} -> a`),
    );
    const isContains = word === 'contains';
    expect(edges).toMatchObject([
      { from: 'b', to: 'a', requirement: word, kind: isContains ? 'line' : 'dottedOpen' },
    ]);
    expect(edges[0]?.relation?.start).toBe(isContains ? 'containment' : undefined);
  });

  it('要求と要素が同じ名前なら両方を出し、関係は要求につなぐ', () => {
    const { nodes, edges } = parse(
      diagram('element a {', '}', 'requirement a {', '}', 'element b {', '}', 'b - traces -> a'),
    );
    expect(nodes.map((n) => [n.id, n.shape, n.label])).toEqual([
      ['a', 'requirement', 'a'],
      ['element "a"', 'element', 'a'],
      ['b', 'element', 'b'],
    ]);
    expect(edges.map((e) => [e.from, e.to])).toEqual([['b', 'a']]);
  });

  it('図に出ない指定・Markdown・説明を知らせる', () => {
    const notes = (source: string) =>
      unsupportedNotes(parse(source)).map((n) => (typeof n === 'string' ? n : n.ja));
    expect(notes(LOGIN)).toEqual([]);
    const text = notes(
      diagram(
        'accTitle: 題',
        'requirement a:::hot {',
        '  text: "`**強い**`"',
        '}',
        'classDef hot fill:#f00,stroke-width:4px',
      ),
    ).join('\n');
    for (const part of ['stroke-width', 'Markdown', '説明']) expect(text).toContain(part);
  });
});

// @verifies SPEC-REQUIREMENT-003 SPEC-REQUIREMENT-006
describe('IT-REQNAME 要求と要素を足し、名前を変え、消す', () => {
  it('要求と要素を最後に足す', () => {
    const add = (nodeId: string, shape: 'requirement' | 'element') =>
      edit(LOGIN, { kind: 'addNode', nodeId, label: nodeId, shape });
    expect(add('新しい要求', 'requirement')).toBe(
      `${LOGIN.trimEnd()}\n  requirement "新しい要求" {\n  }\n`,
    );
    expect(add('cache', 'element')).toBe(`${LOGIN.trimEnd()}\n  element cache {\n  }\n`);
    expect(add('auth', 'requirement')).toMatch(/断る: .*auth.*9 行目/);
    expect(
      edit('requirementDiagram', {
        kind: 'addNode',
        nodeId: 'a',
        label: 'a',
        shape: 'requirement',
      }),
    ).toBe('requirementDiagram\n  requirement a {\n  }');
  });

  it('名前を変えると、関係と色の指定の名前も変わる', () => {
    const source = `${LOGIN}  style auth,loginTest fill:#f00\n  auth:::hot\n`;
    expect(edit(source, rename('auth', '認証'))).toBe(
      source
        .replace('element auth {', 'element "認証" {')
        .replace('auth - satisfies', '"認証" - satisfies')
        .replace('style auth,', 'style "認証",')
        .replace('auth:::hot', '"認証":::hot'),
    );
    expect(edit(LOGIN, rename('ログイン', 'login "x"\n%%'))).toBe(
      LOGIN.replaceAll('"ログイン"', '"login #quot;x#quot; #37;%"'),
    );
    expect(edit(LOGIN, rename('auth', 'Test'))).toContain('element "Test" {');
  });

  it('使われている名前と、空の名前は断る', () => {
    expect(edit(LOGIN, rename('auth', 'loginTest'))).toMatch(/断る: .*loginTest.*13 行目/);
    expect(edit(`${LOGIN}  auth - traces -> later\n`, rename('ログイン', 'later'))).toMatch(
      /断る: .*later.*19 行目/,
    );
    expect(edit(LOGIN, rename('auth', ' '))).toMatch(/断る: .*空/);
  });

  it('同じ名前の要素だけを改名しても、要求への関係は変わらない', () => {
    const source = diagram('requirement a {', '}', 'element a {', '}', 'a - traces -> a');
    expect(edit(source, rename('element "a"', 'b'))).toBe(source.replace('element a', 'element b'));
    expect(edit(source, rename('a', 'b'))).toBe(
      source
        .replace('requirement a', 'requirement b')
        .replace('a - traces -> a', 'b - traces -> b'),
    );
  });

  it('消すと、つながる関係も消える', () => {
    expect(edit(LOGIN, remove(['auth']))).toBe(
      LOGIN.replace(/ {2}element auth[^}]*\}\n/, '').replace(/.*satisfies.*\n/, ''),
    );
    expect(edit(LOGIN, remove(['ログイン', 'auth', 'loginTest']))).toBe(
      'requirementDiagram\n  %% 設計\n\n',
    );
  });

  it('色の指定・図に出ない関係・別の定義が残るときは、行を示して断る', () => {
    expect(edit(`${LOGIN}  style auth fill:#f00\n`, remove(['auth']))).toMatch(
      /断る: .*auth.*19 行目.*style/,
    );
    expect(edit(`${LOGIN}  auth - traces -> later\n`, remove(['auth']))).toMatch(
      /断る: .*auth.*19 行目.*traces/,
    );
    expect(edit(`${LOGIN}  element auth {\n  }\n`, remove(['auth']))).toMatch(
      /断る: .*auth.*19 行目.*element/,
    );
  });
});

// @verifies SPEC-REQUIREMENT-004 SPEC-REQUIREMENT-006
describe('IT-REQFIELD 要求の種類と項目を変える', () => {
  const set = (
    source: string,
    nodeId: string,
    field: 'id' | 'text' | 'risk' | 'verifyMethod' | 'type' | 'docRef',
    value: string,
  ) => edit(source, { kind: 'setRequirementField', nodeId, field, value });

  it('種類の言葉だけを変える', () => {
    const op = {
      kind: 'setRequirementKind',
      nodeId: 'ログイン',
      type: 'designConstraint',
    } as const;
    expect(edit(LOGIN, op)).toBe(LOGIN.replace('functionalRequirement', 'designConstraint'));
    expect(edit(LOGIN, { ...op, nodeId: 'auth' })).toContain('断る');
  });

  it('書いてある項目の値だけを変える', () => {
    expect(set(LOGIN, 'ログイン', 'risk', 'low')).toBe(LOGIN.replace('High', 'low'));
    expect(set(LOGIN, 'ログイン', 'verifyMethod', 'analysis')).toBe(
      LOGIN.replace('verifymethod: test', 'verifymethod: analysis'),
    );
    expect(set(LOGIN, 'ログイン', 'text', 'a: "b"\n{c}')).toBe(
      LOGIN.replace('パスワードで入れる', 'a: #quot;b#quot;<br>{c}'),
    );
    expect(set(LOGIN, 'auth', 'docRef', 'docs/a-b.md')).toBe(
      LOGIN.replace('src/auth', '"docs/a-b.md"'),
    );
    expect(set(LOGIN, 'auth', 'risk', 'low')).toContain('断る');
    expect(set(LOGIN, 'ログイン', 'risk', 'huge')).toContain('断る');
  });

  it('書いていない項目は、決まった順の所に足す', () => {
    const source = diagram('requirement a {', '  %% メモ', '  risk: low', '}', 'element b {', '}');
    expect(set(source, 'a', 'text', '本文')).toBe(
      source.replace('requirement a {\n', 'requirement a {\n    text: "本文"\n'),
    );
    expect(set(source, 'a', 'verifyMethod', 'test')).toBe(
      source.replace('risk: low\n', 'risk: low\n    verifymethod: test\n'),
    );
    expect(set(source, 'b', 'type', 'type')).toBe(
      source.replace('element b {\n', 'element b {\n    type: "type"\n'),
    );
  });

  it('空にすると、その行を消す', () => {
    expect(set(LOGIN, 'ログイン', 'risk', '')).toBe(LOGIN.replace('    risk: High\n', ''));
    const twice = diagram('requirement a {', '  id: 1', '  id: 2', '  text: t', '}');
    expect(set(twice, 'a', 'id', '')).toBe(diagram('requirement a {', '  text: t', '}'));
  });

  it('Markdown の本文は、コードで変えるように断る', () => {
    const source = diagram('requirement a {', '  text: "`**b**`"', '}');
    expect(set(source, 'a', 'text', 'x')).toMatch(/断る: .*Markdown/);
  });
});

// @verifies SPEC-REQUIREMENT-005 SPEC-REQUIREMENT-006
describe('IT-REQLINE 関係を足し、変え、消す', () => {
  it('要素から要求へは satisfies、ほかは traces でつなぐ', () => {
    const source = diagram('requirement "あ" {', '}', 'requirement b {', '}', 'element c {', '}');
    const connect = (from: string, to: string) => edit(source, { kind: 'connect', from, to });
    expect(connect('c', 'あ')).toBe(`${source.trimEnd()}\n  c - satisfies -> "あ"\n`);
    expect(connect('あ', 'b')).toBe(`${source.trimEnd()}\n  "あ" - traces -> b\n`);
    expect(connect('b', 'b')).toContain('断る');
  });

  it.each([
    ['a - traces -> b', 'a - refines -> b', 'a <- traces - b'],
    ['a <- traces - b', 'a <- refines - b', 'a - traces -> b'],
    ['a-traces->b', 'a-refines->b', 'a <- traces - b'],
    ['"a"  -  TRACES  ->  "b"', '"a"  -  refines  ->  "b"', '"a"  <- traces -  "b"'],
  ])('%s の種類と向きを、矢印の所だけで変える', (line, refined, reversed) => {
    const wrap = (l: string) => diagram('requirement a {', '}', 'element b {', '}', l, '%% 後');
    const source = wrap(line);
    const id = edgeId(source);
    expect(edit(source, { kind: 'setRequirementRelation', edgeId: id, relation: 'refines' })).toBe(
      wrap(refined),
    );
    expect(edit(source, { kind: 'reverseRequirementRelation', edgeId: id })).toBe(wrap(reversed));
  });

  it('同じ両端の関係が何本もあっても、選んだものだけを消す', () => {
    const line = 'auth - satisfies -> "ログイン"\n';
    const source = LOGIN.replace(line, `${line}  auth - traces -> "ログイン"\n  ${line}`);
    expect(edit(source, remove([], [edgeId(source, 1)]))).toBe(
      source.replace('  auth - traces -> "ログイン"\n', ''),
    );
  });

  it('同じ名前の要素には、要求につながってしまうので、つながない', () => {
    const source = diagram('requirement a {', '}', 'element a {', '}', 'element b {', '}');
    expect(edit(source, { kind: 'connect', from: 'b', to: 'element "a"' })).toMatch(/断る: .*a/);
  });

  it('関係に別の文字は付けられない', () => {
    const op = { kind: 'relabelEdge', edgeId: edgeId(LOGIN), label: 'x' } as const;
    expect(edit(LOGIN, op)).toMatch(/断る: .*種類/);
  });
});

// いろいろな書き方の本文。引用符、空白のある名前、重ねた定義、相手のない関係、詰めた矢印、タブを含む
const SOURCES = [
  LOGIN,
  'requirementDiagram\nrequirement a{\nid:1\n}\nelement b{\n}\nb-satisfies->a\na<-verifies-b',
  '%% top\nrequirementDiagram\n\n\tdirection LR\n\tphysicalRequirement "big one":::hot {\n\t\t%% in\n\t\ttext: "x: {y}"\n\t}\n\telement e {\n\t\ttype: a b\n\n\t}\n\tclassDef hot fill:#f00\n\tclass e hot\n\t"big one" - contains -> e\n\t%% last',
  'requirementDiagram\nrequirement a {\nid: 1\nid: 2\n}\nrequirement a {\nid: 3\n}\nelement a {\n}\nelement b {\n}\na - copies -> b\nb - derives -> gone\nb - traces -> b\n',
  '---\ntitle: T\n---\nrequirementDiagram\n  requirement TB {\n  }\n  element 1.1 {\n    docref: "`m`"\n  }\n  1.1 - refines -> TB\n  1.1 - refines -> TB\n  style TB fill:#0f0\n',
];

/** その図でできる操作。 */
function operations(source: string): GraphOperation[] {
  const { nodes, edges } = parse(source);
  const ids = nodes.map((n) => n.id);
  const fields = [
    ...(['id', 'text', 'type', 'docRef'] as const).flatMap((field) =>
      ['', '1.1', 'a b', '日本 "語"\n<b>x', 'risk', '`m`'].map((value) => ({ field, value })),
    ),
    ...['', 'low', 'high'].map((value) => ({ field: 'risk' as const, value })),
    ...['', 'test', 'inspection'].map((value) => ({ field: 'verifyMethod' as const, value })),
  ];
  return [
    ...ids.flatMap((nodeId): GraphOperation[] => [
      ...['z "q"\n<b>', 'plain', 'contains', 'a', '`m`', '%% x', '&quot;'].map((label) =>
        rename(nodeId, label),
      ),
      ...REQUIREMENT_KINDS.map(
        (type): GraphOperation => ({ kind: 'setRequirementKind', nodeId, type }),
      ),
      ...fields.map((f): GraphOperation => ({ kind: 'setRequirementField', nodeId, ...f })),
      ...ids.flatMap((to): GraphOperation[] => [
        { kind: 'connect', from: nodeId, to },
        remove([...new Set([nodeId, to])]),
      ]),
    ]),
    ...edges.flatMap(({ id }): GraphOperation[] => [
      remove([], [id]),
      { kind: 'reverseRequirementRelation', edgeId: id },
      ...RELATION_WORDS.map(
        (relation): GraphOperation => ({ kind: 'setRequirementRelation', edgeId: id, relation }),
      ),
    ]),
    { kind: 'addNode', nodeId: '新 1', label: '新 1', shape: 'requirement' },
    { kind: 'addNode', nodeId: 'N9', label: 'N9', shape: 'element' },
    { kind: 'moveNode', nodeId: ids[0] ?? '', to: { x: 1, y: 1 } },
  ];
}

// @verifies SPEC-REQUIREMENT-006
describe('IT-REQALL 要求図に、できる操作をすべてかける', () => {
  it.each(SOURCES.flatMap((s) => [s, s.replaceAll('\n', '\r\n')]))(
    '要求図を正しく書き換えるか理由を示して断り、コメントと改行を保つ',
    (source) => {
      const comments = (s: string) => (s.match(/%%.*/g) ?? []).map((c) => c.trim());
      for (const op of operations(source)) {
        const after = edit(source, op);
        const shown = JSON.stringify(op);
        expect(after, shown).not.toMatch(/^(誤り|違う図)/);
        if (after.startsWith('断る')) continue;
        // 要求の中のコメントは、要求と一緒に消える
        const isGone = (c: string) =>
          c === '%% in' && op.kind === 'remove' && op.nodeIds.includes('big one');
        expect(comments(after), shown).toEqual(comments(source).filter((c) => !isGone(c)));
        if (source.includes('\r')) expect(after.replaceAll('\r\n', ''), shown).not.toContain('\n');
      }
    },
  );
});

// @verifies SPEC-REQUIREMENT-005 SPEC-REQUIREMENT-008
describe('IT-REQRENDER 要求図を本物の Mermaid で描く', () => {
  it('設計が満たし、テストが検証する同じ要求を、図から作って描く', async () => {
    let source = 'requirementDiagram\n';
    const run = (op: GraphOperation) => {
      source = edit(source, op);
      expect(source).not.toMatch(/^(断る|誤り|違う図)/);
    };
    run({ kind: 'addNode', nodeId: '要求', label: '要求', shape: 'requirement' });
    run({ kind: 'addNode', nodeId: '設計', label: '設計', shape: 'element' });
    run({ kind: 'addNode', nodeId: '試験', label: '試験', shape: 'element' });
    run({ kind: 'connect', from: '設計', to: '要求' });
    run({ kind: 'connect', from: '試験', to: '要求' });
    const id = edgeId(source, 1);
    run({ kind: 'setRequirementRelation', edgeId: id, relation: 'verifies' });
    expect(parse(source).edges.map((e) => [e.from, e.requirement, e.to])).toEqual([
      ['設計', 'satisfies', '要求'],
      ['試験', 'verifies', '要求'],
    ]);
    const { svg } = await mermaidRenderer.render(source);
    for (const part of ['要求', '設計', '試験', 'satisfies', 'verifies'])
      expect(svg).toContain(part);
  });
});
