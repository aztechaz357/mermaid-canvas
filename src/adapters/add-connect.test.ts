import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { isExpectedEdit } from '../application/edit-check.ts';
import {
  type GraphOperation,
  newNodeId,
  planEdit,
  type WritableShape,
} from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

function run(source: string, op: GraphOperation) {
  const plan = planEdit(source, mermaidParser.parse(source).graph, op);
  return plan.ok ? applyEdits(source, plan.edits) : plan;
}
const add = (nodeId: string, label = '新規', shape: WritableShape = 'rectangle') =>
  ({ kind: 'addNode', nodeId, label, shape }) as const;
const connect = (from: string, to: string) => ({ kind: 'connect', from, to }) as const;
const refused = {
  ok: false,
  reason: { en: expect.stringMatching(/./), ja: expect.stringMatching(/./) },
};

// @verifies SPEC-EDIT-006
describe('IT-ID 新しいノードの ID', () => {
  it.each([
    ['flowchart TD\n  A --> B\n', 'N1'],
    ['flowchart TD\n  N1 --> N2\n', 'N3'],
    ['flowchart TD\n  subgraph N1\n    A\n  end\n', 'N2'],
    // ノードではなくても、本文にある名前は避ける
    ['flowchart TD\n  A\n  style N1 fill:red\n', 'N2'],
    ['flowchart TD\n  N10 --> xN1\n', 'N1'],
  ])('%j では %s', (source, id) => {
    expect(newNodeId(source)).toBe(id);
  });
});

// @verifies SPEC-EDIT-005
describe('IT-ADD ノードを足す', () => {
  it.each([
    ['rectangle', 'N1[新規]'],
    ['rounded', 'N1(新規)'],
    ['diamond', 'N1{新規}'],
    ['circle', 'N1((新規))'],
    ['cylinder', 'N1[(新規)]'],
  ] as const)('%s は %s と書く', (shape, written) => {
    expect(run('flowchart TD\n  A --> B\n', add('N1', '新規', shape))).toBe(
      `flowchart TD\n  A --> B\n  ${written}\n`,
    );
  });

  it.each([
    [
      '字下げを、最後の文とそろえる',
      'flowchart TD\n\tA --> B\n',
      'flowchart TD\n\tA --> B\n\tN1[新規]\n',
    ],
    ['字下げがなければ、しない', 'flowchart TD\nA --> B\n', 'flowchart TD\nA --> B\nN1[新規]\n'],
    ['最後に改行がなくてもよい', 'flowchart TD\n  A', 'flowchart TD\n  A\n  N1[新規]'],
    ['見出しだけでもよい', 'flowchart TD\n', 'flowchart TD\n  N1[新規]\n'],
    ['改行コードをそろえる', 'flowchart TD\r\n  A\r\n', 'flowchart TD\r\n  A\r\n  N1[新規]\r\n'],
    [
      '後ろの空行とコメントは、後ろのまま',
      'flowchart TD\n  A\n\n%% 終わり\n',
      'flowchart TD\n  A\n  N1[新規]\n\n%% 終わり\n',
    ],
    ['1 行に続けて書いた図', 'graph TD; A-->B;', 'graph TD; A-->B;\nN1[新規]'],
    [
      'サブグラフの外に足す',
      'flowchart TD\n  subgraph S\n    A\n  end\n',
      'flowchart TD\n  subgraph S\n    A\n  end\n  N1[新規]\n',
    ],
  ])('%s', (_name, before, after) => {
    expect(run(before, add('N1'))).toBe(after);
  });

  it('記号を含むラベルは、引用符で囲む', () => {
    expect(run('flowchart TD\n  A\n', add('N1', 'a (b)'))).toContain('N1["a (b)"]');
  });

  it.each([
    ['使われている ID', add('A')],
    ['サブグラフの ID', add('S')],
    ['空のラベル', add('N1', ' ')],
  ])('%s は断る', (_name, op) => {
    expect(run('flowchart TD\n  subgraph S\n    A\n  end\n', op)).toEqual(refused);
  });
});

// @verifies SPEC-EDIT-026 SPEC-EDIT-027 SPEC-EDIT-012
describe('IT-ADDAT 場所を決めてノードを足す', () => {
  const addAt = (x: number, y: number, parent?: string) => ({
    ...{ ...add('N1'), at: { x, y } },
    ...(parent === undefined ? {} : { parent }),
  });

  it.each([
    [
      '名前の次の行に、位置を書く',
      'flowchart TD\n  A --> B\n',
      'flowchart TD\n  A --> B\n  N1[新規]\n  N1@{ x: 400, y: 300 }\n',
    ],
    ['見出しだけでもよい', 'flowchart TD', 'flowchart TD\n  N1[新規]\n  N1@{ x: 400, y: 300 }'],
    [
      '改行コードとコメントを保つ',
      'flowchart TD\r\n\tA\r\n\r\n%% 終わり\r\n',
      'flowchart TD\r\n\tA\r\n\tN1[新規]\r\n\tN1@{ x: 400, y: 300 }\r\n\r\n%% 終わり\r\n',
    ],
  ])('%s', (_name, before, after) => {
    expect(run(before, addAt(400, 300))).toBe(after);
  });

  it('座標は、0 以上の整数にする', () => {
    expect(run('flowchart TD\n  A\n', addAt(-12.5, 20.6))).toContain('N1@{ x: 0, y: 21 }');
  });

  it.each([
    [
      '外の枠',
      'S',
      'flowchart TD\n  subgraph S\n    subgraph T\n      A\n    end\n    N1[新規]\n  end\n  N1@{ x: 400, y: 300 }\n',
    ],
    [
      '入れ子の枠',
      'T',
      'flowchart TD\n  subgraph S\n    subgraph T\n      A\n      N1[新規]\n    end\n  end\n  N1@{ x: 400, y: 300 }\n',
    ],
  ])('%s の中に足し、位置は最後に書く', (_name, parent, after) => {
    const before = 'flowchart TD\n  subgraph S\n    subgraph T\n      A\n    end\n  end\n';
    const op = addAt(400, 300.4, parent);
    expect(run(before, op)).toBe(after);
    const [was, now] = [before, after].map((s) => mermaidParser.parse(s).graph);
    if (!was || !now) throw new Error('読めない');
    expect(now.nodes.at(-1)?.position.value).toEqual({ x: 400, y: 300 });
    expect(isExpectedEdit(was, now, op)).toBe(true);
    // 頼んだ場所と違えば、書き換えない
    expect(isExpectedEdit(was, now, addAt(1, 1, parent))).toBe(false);
  });
});

// @verifies SPEC-EDIT-007
describe('IT-CONNECT ノードをつなぐ', () => {
  it('矢印を 1 行足す', () => {
    expect(run('flowchart TD\n  A --> B\n  C[c]\n', connect('B', 'C'))).toBe(
      'flowchart TD\n  A --> B\n  C[c]\n  B --> C\n',
    );
  });

  it('矢印の番号で決まる書式が、ずれない', () => {
    const source = 'flowchart TD\n  A --> B\n  linkStyle 0 stroke:red\n';
    expect(run(source, connect('B', 'A'))).toBe(`${source}  B --> A\n`);
  });

  it.each([
    ['ないノード', connect('A', 'Z')],
    ['ないノードから', connect('Z', 'A')],
    ['自分自身', connect('A', 'A')],
  ])('%s へは断る', (_name, op) => {
    expect(run('flowchart TD\n  A --> B\n', op)).toEqual(refused);
  });
});

// @verifies SPEC-EDIT-005 SPEC-EDIT-007
describe('IT-APPEND 足した後の本文の性質', () => {
  const statement = fc.constantFrom(
    'A[a] --> B',
    'B -->|x| C & A',
    'A --> B;',
    'subgraph S [枠]\n    direction LR\n    A --> D\n  end',
    'subgraph S\n    subgraph T\n      D\n    end\n  end',
    'style A fill:#f9f',
    'classDef hot fill:red,stroke:#333',
    'class A hot',
    'click A "https://example.com"',
    'linkStyle default stroke:red',
    'accTitle: 題名',
    'accDescr {\n    説明\n    2 行目\n  }',
    'A@{ shape: diam,\n    label: "x" }',
    '%% コメント',
    '%% [閉じない',
    'A["複数\n行"]',
    '',
  );
  const document = fc
    .record({
      header: fc.constantFrom(
        'flowchart TD',
        'graph LR',
        '---\ntitle: 例\n---\nflowchart TD',
        'flowchart TD;',
      ),
      body: fc.array(statement, { maxLength: 6 }),
      indent: fc.constantFrom('', '  ', '\t'),
      eol: fc.constantFrom('\n', '\r\n'),
      end: fc.constantFrom('', '\n', '\n\n', '  '),
    })
    .map(({ header, body, indent, eol, end }) =>
      ([header, ...body.map((s) => indent + s)].join('\n') + end).replaceAll('\n', eol),
    );

  it('もとの図はそのままで、足したものだけが最後に増える', async () => {
    await fc.assert(
      fc.property(document, (source) => {
        const was = mermaidParser.parse(source);
        fc.pre(was.problems.every((p) => p.severity !== 'error'));
        const id = newNodeId(source);
        const added = run(source, add(id));
        if (typeof added !== 'string') throw new Error(added.reason.en);
        const ids = was.graph.nodes.map((n) => n.id);
        const from = ids[0] ?? id;
        const after = from === id ? added : run(added, connect(from, id));
        if (typeof after !== 'string') throw new Error(after.reason.en);

        const now = mermaidParser.parse(after);
        expect(now.problems.filter((p) => p.severity === 'error')).toEqual([]);
        expect(now.graph.nodes.map((n) => [n.id, n.label, n.shape])).toEqual([
          ...was.graph.nodes.map((n) => [n.id, n.label, n.shape]),
          [id, '新規', 'rectangle'],
        ]);
        const pairs = (g: typeof now.graph) => g.edges.map((e) => `${e.from}>${e.to}`);
        expect(pairs(now.graph)).toEqual([
          ...pairs(was.graph),
          ...(from === id ? [] : [`${from}>${id}`]),
        ]);
        expect(now.graph.frames.map((f) => f.id)).toEqual(was.graph.frames.map((f) => f.id));
        // 足した行を除くと、もとの本文に戻る
        const eol = source.includes('\r\n') ? '\r\n' : '\n';
        const isAdded = (l: string) => [`${id}[新規]`, `${from} --> ${id}`].includes(l.trim());
        expect(
          after
            .split(eol)
            .filter((l) => !isAdded(l))
            .join(eol),
        ).toBe(source);
      }),
      { numRuns: 1000 },
    );
  });
});
