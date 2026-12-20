import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

function run(source: string, op: GraphOperation) {
  const plan = planEdit(source, mermaidParser.parse(source).graph, op);
  return plan.ok ? applyEdits(source, plan.edits) : plan;
}
const move = (nodeId: string, x: number, y: number) =>
  ({ kind: 'moveNode', nodeId, to: { x, y } }) as const;
const reset = { kind: 'resetPositions' } as const;
const chart = (...lines: string[]) =>
  ['flowchart TD', ...lines.map((l) => `  ${l}`), ''].join('\n');
const refused = {
  ok: false,
  reason: { en: expect.stringMatching(/./), ja: expect.stringMatching(/./) },
};
const positions = (source: string) =>
  Object.fromEntries(mermaidParser.parse(source).graph.nodes.map((n) => [n.id, n.position.value]));

// @verifies SPEC-MOVE-002
describe('IT-POS 位置を読む', () => {
  it('書かれた位置を読み、なければ null にする', () => {
    expect(positions(chart('A@{ x: 400, y: 300 }', 'A --> B'))).toEqual({
      A: { x: 400, y: 300 },
      B: null,
    });
  });

  it('何度も書かれていれば、後のものを使う', () => {
    expect(positions(chart('A@{ x: 1, y: 2 }', 'A@{ x: 3, y: 4 }'))).toEqual({ A: { x: 3, y: 4 } });
  });

  it('位置だけの指定なら、ラベルは書き換えられる', () => {
    const op = { kind: 'renameLabel', nodeId: 'A', label: 'い' } as const;
    expect(run(chart('A[あ]', 'A@{ x: 1, y: 2 }'), op)).toBe(chart('A[い]', 'A@{ x: 1, y: 2 }'));
    expect(run(chart('A@{ x: 1, y: 2 }'), op)).toBe(chart('A[い]@{ x: 1, y: 2 }'));
  });
});

// @verifies SPEC-MOVE-001
describe('IT-MOVE ノードを動かす', () => {
  it.each([
    ['位置がなければ、最後に 1 行足す', ['A[あ] --> B'], ['A[あ] --> B', 'A@{ x: 10, y: 20 }']],
    [
      '位置があれば、書き換える',
      ['A@{ x: 1, y: 2 }', 'A --> B'],
      ['A@{ x: 10, y: 20 }', 'A --> B'],
    ],
    [
      'ほかと一緒に書いてあっても書き換える',
      ['A[あ]@{ y: 1, x: 2 } --> B'],
      ['A[あ]@{ x: 10, y: 20 } --> B'],
    ],
    [
      '何度も書かれていれば、後のものを書き換える',
      ['A@{ x: 1, y: 2 }', 'A@{ x: 3, y: 4 }'],
      ['A@{ x: 1, y: 2 }', 'A@{ x: 10, y: 20 }'],
    ],
  ])('%s', (_name, before, after) => {
    expect(run(chart(...before), move('A', 10, 20))).toBe(chart(...after));
  });

  it('整数に丸め、負の値は 0 にする（Mermaid は負の位置を無視する）', () => {
    expect(run(chart('A'), move('A', -3, 4.6))).toBe(chart('A', 'A@{ x: 0, y: 5 }'));
  });

  it('同じ位置なら何も変えない', () => {
    const source = chart('A@{ "x": 10, "y": 20 }');
    expect(run(source, move('A', 10.2, 19.9))).toBe(source);
  });

  it.each([
    ['ないノード', ['A'], 'Z'],
    ['形の指定と混ざった位置', ['A@{ shape: diam, x: 1, y: 2 }'], 'A'],
  ])('%s は断る', (_name, lines, id) => {
    expect(run(chart(...lines), move(id, 1, 2))).toEqual(refused);
  });

  it('形だけの指定があるノードも動かせる', () => {
    expect(run(chart('A@{ shape: diam }'), move('A', 1, 2))).toBe(
      chart('A@{ shape: diam }', 'A@{ x: 1, y: 2 }'),
    );
  });
});

// @verifies SPEC-MOVE-005
describe('IT-RESET 自動の配置に戻す', () => {
  it('位置だけの行は行ごと、ほかと一緒なら位置だけを消す', () => {
    const source = chart('A[あ]@{ x: 1, y: 2 } --> B', 'A@{ x: 3, y: 4 }', 'B@{ x: 5, y: 6 }', 'C');
    expect(run(source, reset)).toBe(chart('A[あ] --> B', 'C'));
  });

  it('ほかに現れないノードは、位置を消しても残す', () => {
    expect(run(chart('A@{ x: 1, y: 2 }', 'A@{ x: 3, y: 4 }'), reset)).toBe(chart('A'));
  });

  it('形の指定と混ざった位置があれば断る', () => {
    expect(run(chart('A@{ shape: diam, x: 1, y: 2 }'), reset)).toEqual(refused);
  });
});

// @verifies SPEC-MOVE-001 SPEC-MOVE-005
describe('IT-MOVE 動かしたときの性質', () => {
  const statement = fc.constantFrom(
    'A[a] --> B',
    'B --> C & A',
    'subgraph S\n    C --> D\n    C@{ x: 7, y: 7 }\n  end',
    'A@{ x: 1, y: 2 }',
    'B@{ x: 5, y: 6 };',
    'A@{\n    x: 1\n    y: 2\n  }',
    'B[b]@{ x: 1, y: 2 } --> D',
    'D@{ shape: diam }',
    'linkStyle default stroke:red',
    '%% A@{ x: 1, y: 2 }',
    'style A fill:#f9f',
    '',
  );
  const document = fc
    .record({
      body: fc.array(statement, { maxLength: 7 }),
      eol: fc.constantFrom('\n', '\r\n'),
      end: fc.constantFrom('', '\n'),
    })
    .map(({ body, eol, end }) =>
      (['flowchart TD', '  A', ...body.map((s) => `  ${s}`)].join('\n') + end).replaceAll(
        '\n',
        eol,
      ),
    );
  const shape = (source: string) => {
    const { graph, problems } = mermaidParser.parse(source);
    expect(problems).toEqual([]);
    return {
      nodes: graph.nodes.map((n) => [n.id, n.label, n.shape]),
      edges: graph.edges.map((e) => e.id),
      // 枠を書いた場所は、ほかの行が変わるとずれる
      frames: graph.frames.map(({ place: _, ...frame }) => frame),
    };
  };

  it('動かしたノードの位置だけが変わり、戻すと位置だけがなくなる', async () => {
    const coordinate = fc.nat(5000);
    await fc.assert(
      fc.property(document, coordinate, coordinate, fc.nat(), (source, x, y, pick) => {
        const ids = Object.keys(positions(source));
        const id = ids[pick % ids.length] ?? 'A';
        const moved = run(source, move(id, x, y));
        if (typeof moved !== 'string') throw new Error(moved.reason.en);
        expect(shape(moved)).toEqual(shape(source));
        expect(positions(moved)).toEqual({ ...positions(source), [id]: { x, y } });

        const cleared = run(moved, reset);
        if (typeof cleared !== 'string') throw new Error(cleared.reason.en);
        const before = shape(source);
        const after = shape(cleared);
        expect([...after.nodes].sort()).toEqual([...before.nodes].sort());
        expect({ ...after, nodes: 0 }).toEqual({ ...before, nodes: 0 });
        expect(Object.values(positions(cleared)).every((p) => p === null)).toBe(true);
      }),
      { numRuns: 1000 },
    );
  });
});
