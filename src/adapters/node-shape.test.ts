import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { facts, flowcharts, sorted } from '../../tests/support/flowcharts.ts';
import { hasErrors } from '../application/diagram-parser.ts';
import { isExpectedEdit } from '../application/edit-check.ts';
import type { BracketShape } from '../domain/label.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

const SHAPES: readonly BracketShape[] = ['rectangle', 'rounded', 'diamond', 'circle', 'cylinder'];

/** ノードの形を変えた本文。断られたら `断る: 理由` */
function change(source: string, nodeId: string, shape: BracketShape): string {
  const { graph } = mermaidParser.parse(source);
  const op: GraphOperation = { kind: 'setNodeShape', nodeId, shape };
  const plan = planEdit(source, graph, op);
  if (!plan.ok) return `断る: ${plan.reason.ja}`;
  const after = applyEdits(source, plan.edits);
  const outcome = mermaidParser.parse(after);
  if (hasErrors(outcome)) return `誤り: ${after}`;
  return isExpectedEdit(graph, outcome.graph, op) ? after : `違う図: ${after}`;
}
const chart = (...lines: string[]) => ['flowchart TD', ...lines.map((l) => `  ${l}`)].join('\n');

// @verifies SPEC-EDIT-020
describe('IT-SHAPE ノードの形を変える', () => {
  it.each([
    ['A[開始]', 'A[開始]', 'A(開始)', 'A{開始}', 'A((開始))', 'A[(開始)]'],
    ['A', 'A', 'A(A)', 'A{A}', 'A((A))', 'A[(A)]'],
    ['A([開始])', 'A[開始]', 'A(開始)', 'A{開始}', 'A((開始))', 'A[(開始)]'],
    ['A:::hot', 'A:::hot', 'A(A):::hot', 'A{A}:::hot', 'A((A)):::hot', 'A[(A)]:::hot'],
  ])('%s の括弧だけを変える', (written, ...expected) => {
    const code = (a: string) =>
      chart(
        `X --> ${a} & B -->|字| C`,
        '%% メモ',
        'C --> A',
        'style A fill:#f9f',
        'linkStyle 0 stroke:red',
      );
    expect(SHAPES.map((shape) => change(code(written), 'A', shape))).toEqual(expected.map(code));
  });

  it.each([['A["一<br>(二) [三] {四} #quot;五#quot;"]'], ['A["`**太字**`"]'], ['A["/x/"]']])(
    '%s のラベルを、そのまま残す',
    (written) => {
      const label = written.slice(2, -1);
      expect(change(chart(written), 'A', 'diamond')).toBe(chart(`A{${label}}`));
      expect(change(chart(written), 'A', 'cylinder')).toBe(chart(`A[(${label})]`));
    },
  );

  it('位置の指定を残す', () => {
    expect(change(chart('A[甲]@{ x: 5, y: 6 }'), 'A', 'circle')).toBe(
      chart('A((甲))@{ x: 5, y: 6 }'),
    );
    expect(change(chart('A@{ x: 5, y: 6 }'), 'A', 'circle')).toBe(chart('A((A))@{ x: 5, y: 6 }'));
  });
});

// @verifies SPEC-EDIT-021
describe('IT-SHAPESAFE 形を決めている所だけを、安全に変える', () => {
  it('何か所に書いてあっても、形を決めている最後の括弧だけを変える', () => {
    expect(change(chart('A --> B', 'A[甲] --> C', 'A(乙) --> D', 'A --> E'), 'A', 'diamond')).toBe(
      chart('A --> B', 'A[甲] --> C', 'A{乙} --> D', 'A --> E'),
    );
  });

  it('新しい括弧の記号と読み違える文字は、引用符で囲む', () => {
    expect(change(chart('A(/x/)'), 'A', 'rectangle')).toBe(chart('A["/x/"]'));
    expect(change(chart('a-b --> C'), 'a-b', 'diamond')).toBe(chart('a-b{"a-b"} --> C'));
  });

  it('スイムレーン図と枠の中でも変える', () => {
    const code = 'swimlane LR\n  subgraph a\n    A[甲] --> B\n  end\n  B --> A\n';
    expect(change(code, 'A', 'cylinder')).toBe(code.replace('A[甲]', 'A[(甲)]'));
  });

  it('安全に変えられないときは、理由を示して断る', () => {
    const inCode = '断る: 形やラベルを @{ } で書いたノードの形は、コードで変えてください';
    expect(change(chart('A@{ shape: diam, label: "x" }'), 'A', 'circle')).toBe(inCode);
    expect(change(chart('A[x]', 'A@{ shape: doc }'), 'A', 'circle')).toBe(inCode);
    expect(change(chart('A'), 'Z', 'circle')).toBe('断る: ノードが本文にありません');
    const nowhere = '断る: このノードの書かれた場所が分かりません';
    expect(change(chart('A', 'style Z fill:#f9f'), 'Z', 'circle')).toBe(nowhere);
    const only = '断る: この欄で形を変えられるのは、フローチャートとスイムレーン図のノードだけです';
    expect(change('stateDiagram-v2\n  A --> B', 'A', 'circle')).toBe(only);
  });

  it('でたらめな本文でも、選んだノードの形のほかは、色や枠も含めて変わらない', async () => {
    const types = {
      rectangle: 'square',
      rounded: 'round',
      diamond: 'diamond',
      circle: 'circle',
      cylinder: 'cylinder',
    };
    const failures = new Set<string>();
    await fc.assert(
      fc.property(flowcharts(3), fc.nat(), fc.constantFrom(...SHAPES), (source, n, shape) => {
        const outcome = mermaidParser.parse(source);
        const { nodes } = outcome.graph;
        const target = nodes[n % nodes.length];
        fc.pre(!hasErrors(outcome) && (target?.mentions.length ?? 0) > 0);
        const after = change(source, target?.id ?? '', shape);
        if (/^(断る|誤り|違う図)/.test(after)) {
          failures.add(after);
          return;
        }
        if (target?.shape === shape) {
          expect(after).toBe(source);
          return;
        }
        const [was, now] = [facts(source), facts(after)];
        expect(now.edges).toEqual(was.edges);
        expect(now.types).toEqual(was.types);
        expect(sorted(now.vertices)).toEqual(
          sorted(was.vertices.map((v) => (v[0] === target?.id ? v.with(2, types[shape]) : v))),
        );
        expect(now.members).toEqual(was.members);
        expect(after.match(/%%/g)).toEqual(source.match(/%%/g));
        expect(after.split('\r\n').length).toBe(source.split('\r\n').length);
      }),
      { numRuns: 2000 },
    );
    expect([...failures]).toEqual([]);
  });
});
