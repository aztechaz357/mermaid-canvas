import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { facts, flowcharts, sorted } from '../../tests/support/flowcharts.ts';
import { hasErrors } from '../application/diagram-parser.ts';
import { isCleanRemoval } from '../application/removal-check.ts';
import { planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

type Edge = readonly [from: string, to: string, nth?: number];

function remove(source: string, nodeIds: readonly string[], edges: readonly Edge[] = []) {
  const { graph } = mermaidParser.parse(source);
  const edgeIds = edges.map(([from, to, nth = 0]) => {
    const found = graph.edges.filter((e) => e.from === from && e.to === to)[nth];
    return found?.id ?? 'ない矢印';
  });
  const plan = planEdit(source, graph, { kind: 'remove', nodeIds, edgeIds });
  return plan.ok ? applyEdits(source, plan.edits) : plan;
}
const chart = (...lines: string[]) =>
  ['flowchart TD', ...lines.map((l) => `  ${l}`), ''].join('\n');
const refused = {
  ok: false,
  reason: { en: expect.stringMatching(/./), ja: expect.stringMatching(/./) },
};

// @verifies SPEC-EDIT-010
describe('IT-DELETE 矢印を消す', () => {
  it.each<[string, string[], Edge[], string[]]>([
    ['ほかに現れないノードは残す', ['A[a] --> B'], [['A', 'B']], ['A[a]', 'B']],
    [
      'ほかに現れるノードなら、行ごと消す',
      ['A[a]', 'B[b]', 'A --> B'],
      [['A', 'B']],
      ['A[a]', 'B[b]'],
    ],
    ['つながりの途中で切る', ['A --> B -->|x| C --> D'], [['B', 'C']], ['A --> B', 'C --> D']],
    ['ID の付いた矢印が前にあっても切る', ['A e1@--> B --> C'], [['B', 'C']], ['A e1@--> B', 'C']],
    ['つながりの端で切る', ['A[a] --> B --> C'], [['A', 'B']], ['A[a]', 'B --> C']],
    [
      '& の一部だけを消す（右）',
      ['A[a] -->|x| B[b] & C[c]'],
      [['A', 'B']],
      ['A[a] -->|x| C[c]', 'B[b]'],
    ],
    ['& の一部だけを消す（左）', ['A & B ==> C --> D'], [['B', 'C']], ['A ==> C', 'B', 'C --> D']],
    ['& どうしから 1 本を消す', ['A & B --> C & D'], [['A', 'D']], ['A --> C', 'B --> C & D']],
    ['同じ組の 2 本目を消す', ['A --> B', 'A -->|2| B'], [['A', 'B', 1]], ['A --> B']],
    ['1 行に並んだ文の片方を消す', ['A --> B; B --> C'], [['A', 'B']], ['A; B --> C']],
    [
      'まとめて消す',
      ['A --> B --> C'],
      [
        ['A', 'B'],
        ['B', 'C'],
      ],
      ['A', 'B', 'C'],
    ],
  ])('%s', (_name, before, edges, after) => {
    expect(remove(chart(...before), [], edges)).toBe(chart(...after));
  });

  it('linkStyle の番号を合わせ、指す矢印がなくなれば消す', () => {
    const source = chart(
      'A --> B --> C --> D',
      'linkStyle 0,2 stroke:red',
      'linkStyle 1 stroke:blue',
      'linkStyle default stroke:gray',
    );
    expect(remove(source, [], [['B', 'C']])).toBe(
      chart('A --> B', 'C --> D', 'linkStyle 0,1 stroke:red', 'linkStyle default stroke:gray'),
    );
  });

  it('サブグラフの中では、ノードが枠から外れないように残す', () => {
    const source = chart('subgraph S', '  A --> B', 'end', 'A --> C', 'B --> C');
    expect(remove(source, [], [['A', 'B']])).toBe(
      chart('subgraph S', '  A', '  B', 'end', 'A --> C', 'B --> C'),
    );
  });

  it.each<[string, string[], Edge]>([
    ['ない矢印', ['A --> B'], ['B', 'A']],
    ['ID の付いた矢印', ['A e1@--> B', 'e1@{ animate: true }'], ['A', 'B']],
  ])('%s は断る', (_name, lines, edge) => {
    expect(remove(chart(...lines), [], [edge])).toEqual(refused);
  });
});

// @verifies SPEC-EDIT-010 SPEC-MOVE-006
describe('IT-DELETE ノードを消す', () => {
  it.each<[string, string[], string[], string[]]>([
    ['つながる矢印も消し、相手は残す', ['A[a] --> B', 'C'], ['B'], ['A[a]', 'C']],
    ['つながりの途中を抜いても、前後をつなげない', ['A --> B --> C'], ['B'], ['A', 'C']],
    ['& の一部を抜く', ['A & B & C --> D'], ['B'], ['A & C --> D']],
    [
      '指す style・class・click と、位置も消す',
      [
        'A --> B',
        'B@{ x: 1, y: 2 }',
        'style B fill:#f9f',
        'class A,B hot',
        'click B "https://example.com"',
        'B:::hot',
        'classDef hot fill:red',
      ],
      ['B'],
      ['A', 'class A hot', 'classDef hot fill:red'],
    ],
    [
      '名前の一部が同じだけのものは残す',
      ['A --> AB', 'style AB fill:red'],
      ['A'],
      ['AB', 'style AB fill:red'],
    ],
    ['全部消せる', ['A --> B'], ['A', 'B'], []],
    ['コメントは残す', ['%% B の説明', 'B', 'C'], ['B'], ['%% B の説明', 'C']],
  ])('%s', (_name, before, ids, after) => {
    expect(remove(chart(...before), ids)).toBe(chart(...after));
  });

  it('CRLF を保つ', () => {
    expect(remove('flowchart TD\r\n  A --> B --> C\r\n', ['B'])).toBe(
      'flowchart TD\r\n  A\r\n  C\r\n',
    );
  });

  it('ないノードとサブグラフは断る', () => {
    const source = chart('subgraph S', '  A', 'end', 'S --> B');
    expect(remove(source, ['Z'])).toEqual(refused);
    expect(remove(source, ['S'])).toEqual(refused);
  });
});

// @verifies SPEC-EDIT-010
describe('IT-DELETE 消したときの性質', () => {
  it('消したもの以外は、色や枠も含めて変わらない', async () => {
    await fc.assert(
      fc.property(
        flowcharts(1),
        fc.array(fc.nat(), { minLength: 1, maxLength: 3 }),
        (source, picks) => {
          const outcome = mermaidParser.parse(source);
          fc.pre(!hasErrors(outcome));
          const { graph } = outcome;
          const targets = [...graph.nodes, ...graph.edges];
          const ids = new Set(picks.map((p) => targets[p % targets.length]?.id ?? ''));
          const nodeIds = graph.nodes.map((n) => n.id).filter((id) => ids.has(id));
          const edgeIds = graph.edges.map((e) => e.id).filter((id) => ids.has(id));
          const op = { kind: 'remove', nodeIds, edgeIds } as const;
          const plan = planEdit(source, graph, op);
          if (!plan.ok) throw new Error(plan.reason.en);
          const result = applyEdits(source, plan.edits);

          const after = mermaidParser.parse(result);
          expect(hasErrors(after)).toBe(false);
          expect(isCleanRemoval(graph, after.graph, op)).toBe(true);

          const gone = new Set<unknown>(nodeIds);
          const was = facts(source);
          const now = facts(result);
          expect(now.edges).toEqual(
            was.edges.filter((e, i) => {
              const id = graph.edges[i]?.id;
              return !gone.has(e[0]) && !gone.has(e[1]) && !edgeIds.includes(id ?? '');
            }),
          );
          expect(sorted(now.vertices)).toEqual(
            sorted(was.vertices.filter(([id]) => !gone.has(id))),
          );
          expect(now.members).toEqual(
            was.members.map(([id, nodes]) => [id, nodes.filter((n) => !gone.has(n))]),
          );
          expect(result.match(/%%/g)).toEqual(source.match(/%%/g));
          expect(result.replaceAll('\r\n', '').includes('\n')).toBe(
            source.replaceAll('\r\n', '').includes('\n'),
          );
        },
      ),
      { numRuns: 2000 },
    );
  });
});
