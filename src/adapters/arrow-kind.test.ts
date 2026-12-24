import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { facts, flowcharts, sorted } from '../../tests/support/flowcharts.ts';
import { hasErrors } from '../application/diagram-parser.ts';
import { isExpectedEdit } from '../application/edit-check.ts';
import type { ArrowKind } from '../domain/arrow-kind.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

const KINDS: readonly ArrowKind[] = ['arrow', 'dotted', 'thick', 'line'];

/** `at` 番目の矢印の種類を変えた本文。断られたら `断る: 理由` */
function change(source: string, at: number, arrow: ArrowKind): string {
  const { graph } = mermaidParser.parse(source);
  const edgeId = graph.edges[at]?.id ?? '';
  const op: GraphOperation = { kind: 'setArrowKind', edgeId, arrow };
  const plan = planEdit(source, graph, op);
  if (!plan.ok) return `断る: ${plan.reason.ja}`;
  const after = applyEdits(source, plan.edits);
  const outcome = mermaidParser.parse(after);
  if (hasErrors(outcome)) return `誤り: ${after}`;
  return isExpectedEdit(graph, outcome.graph, op) ? after : `違う図: ${after}`;
}
const chart = (...lines: string[]) => ['flowchart TD', ...lines.map((l) => `  ${l}`)].join('\n');

// @verifies SPEC-EDIT-018
describe('IT-ARROWKIND 矢印の種類を変える', () => {
  it.each([
    ['-->', '-->', '-.->', '==>', '---'],
    ['==>|字|', '-->|字|', '-.->|字|', '==>|字|', '---|字|'],
    ['-- 字 -->', '-- 字 -->', '-. 字 .->', '== 字 ==>', '-- 字 ---'],
    ['-. "a.b" .->', '-- "a.b" -->', '-. "a.b" .->', '== "a.b" ==>', '-- "a.b" ---'],
    ['---->', '---->', '-...->', '====>', '-----'],
    ['-. 字 ..->', '-- 字 --->', '-. 字 ..->', '== 字 ===>', '-- 字 ----'],
    ['<-->', '-->', '-.->', '==>', '---'],
    ['x-- 字 --x', '-- 字 -->', '-. 字 .->', '== 字 ==>', '-- 字 ---'],
    ['===', '-->', '-.->', '==>', '---'],
    ['~~~', '-->', '-.->', '==>', '---'],
    ['e1@-->', 'e1@-->', 'e1@-.->', 'e1@==>', 'e1@---'],
  ])('%s の、文字の書き方と長さを保つ', (written, ...expected) => {
    const code = (arrow: string) =>
      chart(`A[甲] ${arrow} B{乙}`, '%% メモ', 'B --> A', 'linkStyle 0 stroke:red');
    expect(KINDS.map((kind) => change(code(written), 0, kind))).toEqual(expected.map(code));
  });

  it('そのままでは記号と読み違える文字は、引用符で囲む', () => {
    expect(change(chart('A -- 1.5 --> B'), 0, 'dotted')).toBe(chart('A -. "1.5" .-> B'));
    expect(change(chart('A -- a=b --> B'), 0, 'thick')).toBe(chart('A == "a=b" ==> B'));
  });
});

// @verifies SPEC-EDIT-019
describe('IT-ARROWKINDONE 選んだ 1 本だけを変える', () => {
  it('同じ 2 点間の複数の矢印から、1 本だけを変える', () => {
    const code = chart('A --> B', 'A -->|2| B', 'A --> B', 'linkStyle 1 stroke:red');
    expect(change(code, 1, 'thick')).toBe(code.replace('-->|2|', '==>|2|'));
    expect(change(code, 2, 'line')).toBe(
      chart('A --> B', 'A -->|2| B', 'A --- B', 'linkStyle 1 stroke:red'),
    );
  });

  it('つながった書き方の途中だけを変える', () => {
    const code = chart('A[甲] --> B -->|x| C --> D');
    expect(change(code, 1, 'dotted')).toBe(chart('A[甲] --> B -.->|x| C --> D'));
  });

  it('& でまとめた矢印は、並び順を変えずに文を分ける', () => {
    expect(change(chart('A[甲] --> B[乙] & C', 'linkStyle 1 stroke:red'), 1, 'thick')).toBe(
      chart('A[甲] --> B[乙]', 'A ==> C', 'linkStyle 1 stroke:red'),
    );
    expect(change(chart('X --> A & B -->|x| C & D --> E'), 3, 'line')).toBe(
      chart('X --> A & B', 'A -->|x| C', 'A ---|x| D', 'B -->|x| C & D', 'C & D --> E'),
    );
  });

  it('スイムレーン図と枠の中でも変える', () => {
    const code = 'swimlane LR\n  subgraph a\n    A --> B & C\n  end\n  C --> A\n';
    expect(change(code, 0, 'dotted')).toBe(code.replace('A --> B & C', 'A -.-> B\n    A --> C'));
  });

  it('安全に変えられないときは、理由を示して断る', () => {
    expect(change(chart('A e1@--> B & C'), 0, 'thick')).toBe(
      '断る: ID の付いた矢印を & でまとめて書いているので、コードで変えてください',
    );
    expect(change(chart('A --> B'), 3, 'thick')).toBe('断る: 矢印が本文にありません');
    expect(change('sequenceDiagram\n  A->>B: x', 0, 'thick')).toBe(
      '断る: この欄で種類を変えられるのは、フローチャートとスイムレーン図の矢印だけです',
    );
  });

  it('でたらめな本文でも、選んだ矢印の種類のほかは、色や枠も含めて変わらない', async () => {
    const results = new Map<string, number>();
    const looks = {
      arrow: ['arrow_point', 'normal'],
      dotted: ['arrow_point', 'dotted'],
      thick: ['arrow_point', 'thick'],
      line: ['arrow_open', 'normal'],
    };
    await fc.assert(
      fc.property(flowcharts(3), fc.nat(), fc.constantFrom(...KINDS), (source, n, kind) => {
        const outcome = mermaidParser.parse(source);
        const { edges } = outcome.graph;
        fc.pre(!hasErrors(outcome) && edges.length > 0);
        const at = n % edges.length;
        const after = change(source, at, kind);
        const result = /^(断る: .*|誤り|違う図)/.exec(after)?.[0] ?? '';
        results.set(result, (results.get(result) ?? 0) + 1);
        if (result !== '') return;
        const [was, now] = [facts(source), facts(after)];
        const [type, stroke] = looks[kind];
        expect(now.edges).toEqual(
          was.edges.map((e, i) => (i === at ? e.with(3, stroke ?? '') : e)),
        );
        expect(now.types).toEqual(was.types.map((t, i) => (i === at ? type : t)));
        expect(sorted(now.vertices)).toEqual(sorted(was.vertices));
        expect(now.members).toEqual(was.members);
        expect(after.match(/%%/g)).toEqual(source.match(/%%/g));
        expect(after.replaceAll('\r\n', '').includes('\n')).toBe(!source.includes('\r\n'));
      }),
      { numRuns: 2000 },
    );
    expect([...results.keys()].filter((r) => r !== '')).toEqual([]);
  });
});
