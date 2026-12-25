import { describe, expect, it } from 'vitest';
import { hasErrors } from '../application/diagram-parser.ts';
import { toSvg } from '../application/diagram-svg.ts';
import { isExpectedEdit } from '../application/edit-check.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidLayout } from './mermaid-layout.ts';
import { mermaidParser } from './mermaid-parser.ts';
import { mermaidRenderer } from './mermaid-renderer.ts';

const chart = (...lines: string[]) => ['flowchart TD', ...lines].join('\n  ').concat('\n');
const graphOf = (source: string) => {
  const outcome = mermaidParser.parse(source);
  expect(hasErrors(outcome)).toBe(false);
  return outcome.graph;
};
/** 書き換えた本文か、断った理由。書き換えた結果が、操作で決まる図と違えば失敗する。 */
function run(source: string, op: GraphOperation): string {
  const before = graphOf(source);
  const plan = planEdit(source, before, op);
  if (!plan.ok) return `断る: ${plan.reason.ja}`;
  const after = applyEdits(source, plan.edits);
  expect(isExpectedEdit(before, graphOf(after), op)).toBe(true);
  return after;
}
const connect = (from: string, to: string) => ({ kind: 'connect', from, to }) as const;
const relabel = (label: string) => ({ kind: 'relabelEdge', label }) as const;
const edgeOf = (source: string, at = 0) => graphOf(source).edges[at]?.id ?? '';
const removeEdge = (source: string, at = 0) =>
  run(source, { kind: 'remove', nodeIds: [], edgeIds: [edgeOf(source, at)] });

const S = ['subgraph S[受付]', '  A', 'end'];
const T = ['subgraph T[倉庫]', '  B', 'end'];

// @verifies SPEC-GROUP-006
describe('IT-FRAMECONNECT サブグラフの枠を矢印でつなぐ', () => {
  it.each([
    ['枠から枠', connect('S', 'T'), 'S --> T'],
    ['枠からノード', connect('S', 'C'), 'S --> C'],
    ['ノードから枠', connect('C', 'T'), 'C --> T'],
    ['枠からほかの枠の中のノード', connect('S', 'B'), 'S --> B'],
  ])('%s へ、ID を使った 1 行を最後に足す', (_name, op, line) => {
    const source = chart(...S, '%% メモ', ...T, 'C');
    expect(run(source, op)).toBe(`${source}  ${line}\n`);
  });

  it('題が同じ枠でも、ID で区別する', () => {
    const source = chart('subgraph S[受付]', '  A', 'end', 'subgraph T[受付]', '  B', 'end', 'C');
    expect(run(source, connect('C', 'S'))).toBe(`${source}  C --> S\n`);
    expect(run(source, connect('C', 'T'))).toBe(`${source}  C --> T\n`);
  });

  it('入れ子の内側と外側を区別し、内側の枠はほかの枠に入ったままになる', () => {
    const source = chart('subgraph O', '  subgraph I', '    A', '  end', 'end', ...T);
    expect(run(source, connect('I', 'T'))).toBe(`${source}  I --> T\n`);
    expect(run(source, connect('T', 'O'))).toBe(`${source}  T --> O\n`);
  });

  it('ID のない枠には、題を変えずに ID を書き足す', () => {
    const source = chart('subgraph 受付 の 係', '  A', 'end', 'subgraph "倉庫 (東)"', '  B', 'end');
    expect(run(source, connect('subGraph0', 'subGraph1'))).toBe(
      `${chart('subgraph N1[受付 の 係]', '  A', 'end', 'subgraph N2["倉庫 (東)"]', '  B', 'end')}  N1 --> N2\n`,
    );
  });

  it('1 語だけの題は、そのまま ID として使う', () => {
    const source = chart('subgraph 受付', '  A', 'end', 'B');
    expect(run(source, connect('受付', 'B'))).toBe(`${source}  受付 --> B\n`);
  });

  it('図から作った矢印を、本物の Mermaid で描く', async () => {
    const source = chart('subgraph One Two', '  A', 'end', ...T);
    const { svg } = await mermaidRenderer.render(run(source, connect('subGraph0', 'T')));
    for (const label of ['One Two', '倉庫']) expect(svg).toContain(label);
  });
});

// @verifies SPEC-GROUP-008
describe('IT-FRAMEREFUSE つなげない枠では、理由を出す', () => {
  it.each([
    [
      '2 か所に書いた枠',
      chart('subgraph S[甲]', '  A', 'end', 'subgraph S[乙]', '  B', 'end', 'C'),
      connect('S', 'C'),
      '断る: 枠「甲」は、同じ ID で 2 か所以上に書かれているなど、どれを指すか決められません。コードで ID を分けてください',
    ],
    [
      '枠と、その中のノード',
      chart(...S),
      connect('S', 'A'),
      '断る: 枠と、その中にあるものはつなげません',
    ],
    [
      '入れ子の内側と外側の枠',
      chart('subgraph O', '  subgraph I', '    A', '  end', 'end'),
      connect('I', 'O'),
      '断る: 枠と、その中にあるものはつなげません',
    ],
    ['自分自身', chart(...S), connect('S', 'S'), '断る: 自分自身にはつなげません'],
    [
      'Markdown の題だけの枠',
      chart('subgraph "`**受付** 係`"', '  A', 'end', 'B'),
      connect('subGraph0', 'B'),
      expect.stringMatching(/^断る: /),
    ],
  ])('%s', (_name, source, op, result) => {
    expect(run(source, op)).toEqual(result);
  });

  it('レーンはつながない', () => {
    const source =
      'swimlane-beta\n  subgraph S[受付]\n    A\n  end\n  subgraph T[倉庫]\n    B\n  end\n';
    expect(run(source, connect('S', 'T'))).toMatch(/^断る: .*レーン/);
  });

  it('別の枠が指された書き換えは、見つけて断る', () => {
    const source = chart(...S, ...T, 'C');
    const wrong = graphOf(`${source}  C --> S\n`);
    expect(isExpectedEdit(graphOf(source), wrong, connect('C', 'T'))).toBe(false);
  });

  it('順番で決まる ID をほかの文が指していれば、ID を書き足した結果を断る', () => {
    const source = chart('subgraph One Two', '  A', 'end', 'B', 'subGraph0 --> B', 'C');
    const before = graphOf(source);
    const op = connect('subGraph0', 'C');
    const plan = planEdit(source, before, op);
    if (!plan.ok) throw new Error('書き換えの案が出ない');
    expect(isExpectedEdit(before, graphOf(applyEdits(source, plan.edits)), op)).toBe(false);
  });
});

// @verifies SPEC-GROUP-007
describe('IT-FRAMELINE 枠につないだ矢印を直し、消す', () => {
  const both = chart(...S, ...T, 'S --> T');

  it('文字を足し、変え、消す', () => {
    const at = (source: string) => ({ ...relabel('次'), edgeId: edgeOf(source) });
    const written = both.replace('S --> T', 'S -->|次| T');
    const relabeled = (source: string, label: string) => {
      const plan = planEdit(source, graphOf(source), { ...at(source), label });
      return plan.ok ? applyEdits(source, plan.edits) : plan;
    };
    expect(relabeled(both, '次')).toBe(written);
    expect(relabeled(written, '後')).toBe(both.replace('S --> T', 'S -->|後| T'));
    expect(relabeled(written, '')).toBe(both);
  });

  it('線だけを消し、枠の ID だけの行を残さない', () => {
    expect(removeEdge(both)).toBe(chart(...S, ...T));
    expect(removeEdge(chart(...S, ...T, 'S --> T --> C'))).toBe(chart(...S, ...T, 'T --> C'));
    expect(removeEdge(chart(...S, ...T, 'S --> T & C'), 1)).toBe(chart(...S, ...T, 'S --> T', 'C'));
  });

  it('枠の中に書いた線を消しても、枠の入れ子は変わらない', () => {
    const nested = ['subgraph O', '  subgraph I', '    A', '  end'];
    expect(removeEdge(chart(...nested, '  I --> B', 'end'))).toBe(chart(...nested, '  B', 'end'));
    // 線に書いたことで中に入っている枠は、ID の行がないと外に出てしまう
    expect(removeEdge(chart(...S, 'subgraph O', '  S --> B', 'end'))).toBe(
      chart(...S, 'subgraph O', '  S', '  B', 'end'),
    );
  });

  it('SVG でも、線が枠の縁から縁へつながる', () => {
    const graph = graphOf(both);
    const sizes = { nodes: new Map(), edgeLabels: new Map(), frameTitles: new Map() };
    const layout = mermaidLayout.layout(graph, sizes);
    const [from, to] = [layout.frames.get('S'), layout.frames.get('T')];
    const points = layout.edges.get(edgeOf(both))?.points ?? [];
    expect(points[0]?.y).toBeCloseTo((from?.y ?? 0) + (from?.height ?? 0));
    expect(points.at(-1)?.y).toBeCloseTo(to?.y ?? 0);
    const { svg } = toSvg(graph, layout, { fontFamily: 'x', edgeLabels: new Map() });
    expect(svg).toContain('marker-end');
  });
});

// @verifies SPEC-GROUP-006 SPEC-GROUP-008
describe('IT-FRAMEALL 枠とノードを、すべての組でつなぐ', () => {
  const sources = [
    chart(...S, '%% メモ', ...T, 'A --> B', 'linkStyle 0 stroke:red', 'style S fill:#eee'),
    chart(
      'subgraph O',
      '  subgraph 内 側',
      '    A',
      '  end',
      '  B',
      'end',
      'subgraph 外 側',
      '  C',
      'end',
      'D',
    ),
    chart(
      'subgraph S',
      '  A',
      'end',
      'subgraph O',
      '  S --> B',
      'end',
      'style subGraph1 fill:#eee',
    ),
    chart('subgraph S', 'end', 'subgraph S', '  A', 'end', 'subgraph S2 [S]', '  B', 'end'),
  ];
  it.each(
    sources.flatMap((s, i) => [
      [`${i + 1} 番目の LF`, s],
      [`${i + 1} 番目の CRLF`, s.replaceAll('\n', '\r\n')],
    ]),
  )('%s の本文で、つなぐか理由を出し、もとの行を保つ', (_name, source) => {
    const graph = graphOf(source as string);
    const ids = [...graph.nodes, ...graph.frames].map((x) => x.id);
    let count = 0;
    for (const from of ids)
      for (const to of ids) {
        const after = run(source as string, connect(from, to));
        if (after.startsWith('断る')) continue;
        count++;
        const lines = after.split(/(?<=\n)/);
        const kept = (source as string).split(/(?<=\n)/);
        expect(lines).toHaveLength(kept.length + 1);
        for (const [i, line] of kept.entries())
          if (!line.trimStart().startsWith('subgraph')) expect(lines[i]).toBe(line);
        expect(after.replaceAll('\r\n', '')).not.toMatch(
          (source as string).includes('\r') ? /\n/ : /\r/,
        );
      }
    expect(count).toBeGreaterThan(3);
  });
});
