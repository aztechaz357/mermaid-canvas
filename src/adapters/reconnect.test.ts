import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { facts, flowcharts, sorted } from '../../tests/support/flowcharts.ts';
import { hasErrors } from '../application/diagram-parser.ts';
import { isExpectedEdit } from '../application/edit-check.ts';
import type { FlowGraph } from '../domain/graph.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

type Side = 'from' | 'to';
const graphOf = (source: string): FlowGraph => mermaidParser.parse(source).graph;

/** `at` 番目の矢印の端を付け替えた本文。断られたら `断る: 理由` */
function move(source: string, at: number, side: Side, nodeId: string): string {
  const graph = graphOf(source);
  const op: GraphOperation = {
    kind: 'reconnect',
    edgeId: graph.edges[at]?.id ?? '',
    side,
    nodeId,
  };
  const plan = planEdit(source, graph, op);
  if (!plan.ok) return `断る: ${plan.reason.ja}`;
  const after = applyEdits(source, plan.edits);
  const outcome = mermaidParser.parse(after);
  if (hasErrors(outcome)) return `誤り: ${after}`;
  return isExpectedEdit(graph, outcome.graph, op) ? after : `違う図: ${after}`;
}
const chart = (...lines: string[]) => ['flowchart TD', ...lines.map((l) => `  ${l}`)].join('\n');

// @verifies SPEC-EDIT-014 SPEC-EDIT-015
describe('IT-RECONNECT 矢印の端を、別のノードへ付け替える', () => {
  it('文字と種類を保ち、端の ID だけを変える', () => {
    const code = chart('A[甲]', 'B[乙]', 'C[丙]', 'A -.->|はい| B', 'linkStyle 0 stroke:red');
    expect(move(code, 0, 'to', 'C')).toBe(code.replace('| B', '| C'));
    expect(move(code, 0, 'from', 'C')).toBe(code.replace('A -.', 'C -.'));
  });

  it('矢印の文にしかないノードの定義は、単独の行に残す', () => {
    const code = chart('A[甲] --> B[乙]', 'A --> C[丙]');
    expect(move(code, 0, 'to', 'C')).toBe(chart('A[甲] --> C', 'B[乙]', 'A --> C[丙]'));
    expect(move(code, 1, 'from', 'B')).toBe(chart('A[甲] --> B[乙]', 'B --> C[丙]'));
    expect(move(code, 0, 'from', 'C')).toBe(chart('A[甲]', 'C --> B[乙]', 'A --> C[丙]'));
  });

  it('つながった書き方は、前後の矢印を保って分ける', () => {
    const code = chart('A --> B[乙] -->|x| C --> D');
    expect(move(code, 0, 'to', 'D')).toBe(chart('A --> D', 'B[乙] -->|x| C --> D'));
    expect(move(code, 1, 'to', 'A')).toBe(chart('A --> B[乙] -->|x| A', 'C --> D'));
    expect(move(code, 1, 'from', 'D')).toBe(chart('A --> B[乙]', 'D -->|x| C --> D'));
  });

  it('& でまとめた矢印は、並び順を変えずに 1 本だけを変える', () => {
    const one = chart('A --> B & C[丙]', 'D');
    expect(move(one, 0, 'to', 'D')).toBe(chart('A --> D & C[丙]', 'B', 'D'));
    const grid = chart('A[甲] & B --> C & D', 'E', 'linkStyle 1 stroke:red');
    expect(move(grid, 1, 'to', 'E')).toBe(
      chart('A[甲] --> C', 'A --> E', 'B --> C & D', 'E', 'linkStyle 1 stroke:red'),
    );
  });

  it('click が前のノードを指していれば、その記述を残す', () => {
    const code = chart('A --> B', 'click B "https://example.com"', 'B --> C');
    expect(move(code, 0, 'to', 'C')).toBe(
      chart('A --> C', 'B', 'click B "https://example.com"', 'B --> C'),
    );
  });

  it('ID を付けた矢印も、1 本だけなら変える', () => {
    const code = chart('A e1@--> B', 'C', 'e1@{ animate: true }');
    expect(move(code, 0, 'to', 'C')).toBe(chart('A e1@--> C', 'B', 'C', 'e1@{ animate: true }'));
  });
});

// @verifies SPEC-EDIT-015
describe('IT-RECONNECTFRAME 枠の中の矢印を、枠を変えずに付け替える', () => {
  const code = chart('subgraph s[枠]', '  A --> B', '  B --> C', 'end', 'X[外]');

  it('枠の外のノードへつなぐと、矢印を枠のすぐ外に書き、中のノードは残す', () => {
    expect(move(code, 1, 'to', 'X')).toBe(
      chart('subgraph s[枠]', '  A --> B', '  C', 'end', 'B --> X', 'X[外]'),
    );
    expect(move(code, 0, 'to', 'X')).toBe(
      chart('A --> X', 'subgraph s[枠]', '  A', '  B --> C', 'end', 'X[外]'),
    );
  });

  it('同じ枠か、先に閉じた枠のノードへは、その場で変える', () => {
    expect(move(code, 0, 'to', 'C')).toBe(code.replace('A --> B', 'A --> C'));
    const two = chart('subgraph s', '  A', 'end', 'subgraph t', '  B --> C', '  C --> B', 'end');
    expect(move(two, 0, 'to', 'A')).toBe(two.replace('B --> C', 'B --> A'));
  });

  it('スイムレーン図でも、レーンを変えずに付け替える', () => {
    const lanes = 'swimlane LR\n  subgraph a\n    A --> B\n  end\n  subgraph b\n    C\n  end';
    expect(move(lanes, 0, 'to', 'C')).toBe(
      'swimlane LR\n  subgraph a\n    A\n    B\n  end\n  A --> C\n  subgraph b\n    C\n  end',
    );
  });
});

// @verifies SPEC-EDIT-016
describe('IT-RECONNECTREFUSE 付け替えられないときは、本文を変えない', () => {
  it('同じノードへ離すと、何も変えない', () => {
    const code = chart('A --> B');
    expect(move(code, 0, 'to', 'B')).toBe(code);
  });

  it('安全に付け替えられないときは、理由を示して断る', () => {
    const code = chart('A --> B', 'C');
    expect(move(code, 0, 'to', 'A')).toBe('断る: 自分自身にはつなげません');
    expect(move(code, 5, 'to', 'C')).toBe('断る: 矢印が本文にありません');
    expect(move(code, 0, 'to', 'Z')).toBe('断る: ノード Z が本文にありません');
    const middle = chart('subgraph s', '  A --> B', '  B --> C', '  C --> A', 'end', 'X');
    expect(move(middle, 1, 'to', 'X')).toBe(
      '断る: 枠の外に書くと、矢印の順番が変わります。コードで変えてください',
    );
    expect(move(chart('A & B e1@--> C & D', 'E'), 1, 'to', 'E')).toBe(
      '断る: ID の付いた矢印を & でまとめて書いているので、コードで変えてください',
    );
    expect(move('sequenceDiagram\n  A->>B: x\n  B->>A: y', 0, 'to', 'A')).toBe(
      '断る: 端を付け替えられるのは、フローチャートとスイムレーン図の矢印だけです',
    );
  });
});

const SOURCES = [
  'flowchart LR\n  %% 初め\n  A[甲] --> B{乙} -->|はい| C((丙)) -.-> D\n  A & B ==> C & D\n  linkStyle 1,3 stroke:red\n  style B fill:#f00\n',
  'graph TD; A-->B; B-->C[丙]; C-- 文字 -->A; D:::hot; classDef hot fill:#f00',
  'flowchart TD\n  subgraph s[一]\n    A[甲] --> B\n    %% 中\n    subgraph t[二]\n      C --> D & E\n    end\n    D --> A\n  end\n  F[外] --> A\n  B --> F\n  s --> G\n  click D "https://example.com"\n',
  'swimlane-beta TB\n  subgraph 営業 部\n    A & B --> C\n  end\n  subgraph 倉庫\n    D[丁] --> E\n    E --> D\n  end\n  %% 間\n  C --> D --> F\n  linkStyle 2 stroke:red\n',
  'flowchart TD\n  A --> B\n  B --> C\n  A@{ x: 10, y: 20 }\n  C@{ x: 90, y: 20 }\n  A@{ shape: diam, label: "甲" }\n',
];

// @verifies SPEC-EDIT-015 SPEC-EDIT-016
describe('IT-RECONNECTALL すべての矢印の両端を、すべてのノードへ付け替える', () => {
  it.each(SOURCES.flatMap((s) => [s, s.replaceAll('\n', '\r\n')]))(
    '正しく付け替えるか理由を示して断り、コメントと改行を保つ',
    (source) => {
      const comments = (s: string) => s.match(/%%.*/g);
      const { edges, nodes } = graphOf(source);
      let moved = 0;
      edges.forEach((_, at) => {
        for (const side of ['from', 'to'] as const) {
          for (const { id } of nodes) {
            const after = move(source, at, side, id);
            const shown = JSON.stringify([at, side, id]);
            expect(after, shown).not.toMatch(/^(誤り|違う図)/);
            if (after.startsWith('断る')) continue;
            moved++;
            expect(comments(after), shown).toEqual(comments(source));
            expect(/\r\n/.test(after) && /[^\r]\n/.test(after), shown).toBe(false);
          }
        }
      });
      expect(moved).toBeGreaterThan(edges.length);
    },
  );

  it('でたらめな本文でも、付け替えた端のほかは、色や枠も含めて変わらない', async () => {
    const reasons = new Map<string, number>();
    await fc.assert(
      fc.property(
        flowcharts(3),
        fc.nat(),
        fc.constantFrom<Side>('from', 'to'),
        fc.nat(),
        (source, n, side, m) => {
          const outcome = mermaidParser.parse(source);
          const { edges, nodes } = outcome.graph;
          fc.pre(!hasErrors(outcome) && edges.length > 0);
          const at = n % edges.length;
          const nodeId = nodes[m % nodes.length]?.id ?? '';
          const after = move(source, at, side, nodeId);
          const reason = /^(断る: .*|誤り|違う図)/.exec(after)?.[0] ?? '';
          reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
          if (reason !== '') return;
          const [was, now] = [facts(source), facts(after)];
          expect(now.edges).toEqual(
            was.edges.map((e, i) => (i === at ? e.with(side === 'from' ? 0 : 1, nodeId) : e)),
          );
          expect(sorted(now.vertices)).toEqual(sorted(was.vertices));
          expect(now.members).toEqual(was.members);
          expect(after.match(/%%/g)).toEqual(source.match(/%%/g));
          expect(after.replaceAll('\r\n', '').includes('\n')).toBe(!source.includes('\r\n'));
        },
      ),
      { numRuns: 2000 },
    );
    expect(reasons.get('誤り')).toBeUndefined();
    // 検査で見つけて断るのは、まれ
    expect(reasons.get('違う図') ?? 0).toBeLessThan(60);
  });

  it('矢印の順番・文字・枠が変わった図を、検査で見つける', () => {
    const code = chart('subgraph s', '  A', 'end', 'A -->|x| B', 'B --> C');
    const before = graphOf(code);
    const op: GraphOperation = {
      kind: 'reconnect',
      edgeId: before.edges[0]?.id ?? '',
      side: 'to',
      nodeId: 'C',
    };
    const good = code.replace('| B', '| C');
    const check = (after: string) => isExpectedEdit(before, graphOf(after), op);
    expect(check(good)).toBe(true);
    expect(check(good.replace('|x|', '|y|'))).toBe(false);
    expect(check(good.replace('  A\n', '  A\n  B\n'))).toBe(false);
    expect(check(chart('subgraph s', '  A', 'end', 'B --> C', 'A -->|x| C'))).toBe(false);
  });
});
