import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { flowSide } from '../application/decision-corners.ts';
import { alignedLayout, finishLines } from '../application/decision-layout.ts';
import { hasErrors } from '../application/diagram-parser.ts';
import type { Box, GraphLayout, GraphSizes, Point } from '../application/layout-engine.ts';
import { placeNodes, positionsOf } from '../application/placement.ts';
import type { ViewSettings } from '../application/view-settings.ts';
import type { FlowGraph } from '../domain/graph.ts';
import { mermaidLayout } from './mermaid-layout.ts';
import { mermaidParser } from './mermaid-parser.ts';

const FLOW: ViewSettings = { toCorners: false, toFlow: true, hasJumps: false };
const BOTH: ViewSettings = { toCorners: true, toFlow: true, hasJumps: false };

const sizesOf = (graph: FlowGraph, width = 100): GraphSizes => ({
  nodes: new Map(
    graph.nodes.map((n) => [n.id, { width, height: n.shape === 'diamond' ? width : 40 }]),
  ),
  edgeLabels: new Map(
    graph.edges.filter((e) => e.label).map((e) => [e.id, { width: 40, height: 20 }]),
  ),
  frameTitles: new Map(graph.frames.map((f) => [f.id, { width: 40, height: 20 }])),
});

function draw(source: string, settings = FLOW, width?: number) {
  const outcome = mermaidParser.parse(source);
  const { graph } = outcome;
  expect(hasErrors(outcome)).toBe(false);
  const sizes = sizesOf(graph, width);
  const auto = alignedLayout(mermaidLayout, graph, sizes, settings);
  const layout = finishLines(graph, auto, placeNodes(graph, auto, positionsOf(graph)), sizes);
  /** 線 `name` の両端が、箱のどの辺に付いているか */
  const sidesOf = (name: string) => {
    const edge = graph.edges.find((e) => `${e.from}-${e.to}` === name);
    const points = edge && layout.edges.get(edge.id)?.points;
    if (!edge || !points) throw new Error(`${name} の線がない`);
    return `${sideOf(layout.nodes.get(edge.from), points[0])}→${sideOf(layout.nodes.get(edge.to), points.at(-1))}`;
  };
  return { graph, sizes, layout, sidesOf };
}

function sideOf(box: Box | undefined, at: Point | undefined) {
  if (!box || !at) throw new Error('ない');
  const isNear = (a: number, b: number) => Math.abs(a - b) < 0.01;
  if (isNear(at.y, box.y)) return '上';
  if (isNear(at.y, box.y + box.height)) return '下';
  if (isNear(at.x, box.x)) return '左';
  return isNear(at.x, box.x + box.width) ? '右' : '縁ではない';
}

const crosses = (a: Point, b: Point, o: Box) =>
  Math.max(a.x, b.x) > o.x + 1 &&
  Math.min(a.x, b.x) < o.x + o.width - 1 &&
  Math.max(a.y, b.y) > o.y + 1 &&
  Math.min(a.y, b.y) < o.y + o.height - 1;

/** ほかのノードを横切る線を、`線 × ノード` の形で並べる */
const crossings = (graph: FlowGraph, layout: GraphLayout) =>
  graph.edges.flatMap(({ id, from, to }) => {
    const points = layout.edges.get(id)?.points ?? [];
    return [...layout.nodes].flatMap(([other, box]) => {
      const isHit = points.some((b, i) => {
        const a = points[i - 1];
        return a && crosses(a, b, box);
      });
      return isHit && other !== from && other !== to ? [`${from}-${to} × ${other}`] : [];
    });
  });

const LOOP = '  A --> B\n  B --> C\n  C --> B\n  C --> D\n  D --> A\n';

// @verifies SPEC-VIEW-041
describe('IT-FLOW 処理の線の向き', () => {
  it.each([
    ['TD', '下→上'],
    ['BT', '上→下'],
    ['LR', '右→左'],
    ['RL', '左→右'],
  ])('%s では、戻る線も含めて、どの線も%sになる', (word, sides) => {
    const { sidesOf } = draw(`flowchart ${word}\n${LOOP}`);
    for (const name of ['A-B', 'B-C', 'C-B', 'C-D', 'D-A']) expect(sidesOf(name)).toBe(sides);
  });

  it('自分に戻る線も、下から出て上に入る', () => {
    const { sidesOf } = draw('flowchart TD\n  A --> B\n  B --> B\n  B --> C\n');
    expect(sidesOf('B-B')).toBe('下→上');
  });

  it('分岐のひし形には、どの側からも付けられる', () => {
    const { sidesOf } = draw('flowchart TD\n  A --> B{b}\n  B --> C\n  B --> D\n  D --> B\n');
    expect(sidesOf('D-B').startsWith('下→')).toBe(true);
  });

  it('分岐を角に揃えるのと、一緒に使える', () => {
    const source = 'flowchart TD\n  A --> B{b}\n  B --> C\n  B --> D\n  D --> B\n  C --> A\n';
    const { sidesOf, layout } = draw(source, BOTH);
    expect(sidesOf('B-C')).toBe('下→上');
    expect(sidesOf('B-D')).toBe('右→上');
    expect(sidesOf('D-B')).toBe('下→左');
    expect(sidesOf('C-A')).toBe('下→上');
    const [b, c] = [layout.nodes.get('B'), layout.nodes.get('C')];
    expect(b?.x).toBeCloseTo(c?.x ?? 0);
  });

  it('同じ側に集まる線は重ならず、角から出た線はまっすぐ下りる', () => {
    const source =
      'flowchart TD\n  A --> B{b}\n  B --> C\n  B --> D\n  D --> E{e}\n  E --> C\n  E --> F\n  F --> D\n';
    const { graph, layout } = draw(source, BOTH, 160);
    const pointsOf = (name: string) => {
      const edge = graph.edges.find((e) => `${e.from}-${e.to}` === name);
      return (edge && layout.edges.get(edge.id)?.points) ?? [];
    };
    const [down, back] = [pointsOf('B-D'), pointsOf('F-D')];
    // 角から横へ出て、1 度だけ曲がって下りる
    expect(down).toHaveLength(3);
    const x = down.at(-1)?.x;
    expect(back.filter((p) => p.x === x)).toEqual([]);
  });

  it('状態遷移図でも揃える', () => {
    const { sidesOf } = draw('stateDiagram-v2\n  A --> B\n  B --> A : 戻す\n  B --> C\n');
    expect(sidesOf('B-A')).toBe('下→上');
  });

  it('上をほかのノードがふさいでいても、間を抜けて上に入る', () => {
    const nodes = 'N0[a]\nN1{b}\nN2{b}\nN3{b}\nN4{b}\nN5{b}\n';
    const links = 'N0 --> N2\nN1 --> N0\nN0 --> N1\nN1 --> N0\nN0 --> N3';
    const { graph, layout } = draw(`flowchart TD\n${nodes}${links}`, BOTH);
    const box = layout.nodes.get('N0');
    const back = graph.edges.filter((e) => e.to === 'N0');
    expect(back.map((e) => sideOf(box, layout.edges.get(e.id)?.points.at(-1)))).toEqual([
      '上',
      '上',
    ]);
  });

  it.each([
    ['TD', 'N3 --> N1\nN3 --> N0\nN0 --> N0\nN0 --> N0\nN0 --> N0\nN0 --> N0'],
    ['LR', 'N3 --> N0\nN0 -->|x| N0\nN3 --> N2\nN0 --> N0\nN0 --> N0'],
  ])('%s で、分岐の先をずらしても、自分に戻る線はとなりのノードを横切らない', (word, links) => {
    const nodes = 'N0{b}\nN1{b}\nN2{b}\nN3{b}';
    for (const settings of [BOTH, { ...BOTH, toFlow: false }]) {
      const { graph, layout } = draw(`flowchart ${word}\n${nodes}\n${links}`, settings);
      expect(crossings(graph, layout)).toEqual([]);
    }
  });

  it('分岐の先と一緒にずれた線は、ずれた先でほかのノードを横切らない', () => {
    const links = [
      ...['N0 --> N3', 'N4 -->|x| N1', 'N2 -->|x| N0', 'N1 --> N0', 'N0 -->|x| N1'],
      ...['N2 -->|x| N0', 'N4 -->|x| N0', 'N0 -->|x| N4', 'N2 -->|x| N3', 'N4 --> N0'],
    ];
    const source = `flowchart BT\nN2{b}\n${links.join('\n')}`;
    const { graph, layout } = draw(source, { ...BOTH, toFlow: false });
    expect(crossings(graph, layout)).toEqual([]);
  });

  it('自分に戻る線の多いどんな図でも、線はほかのノードを横切らない', async () => {
    const chart = fc
      .record({
        word: fc.constantFrom('TD', 'BT', 'LR', 'RL'),
        shapes: fc.array(fc.nat(3), { minLength: 3, maxLength: 7 }),
        links: fc.array(fc.tuple(fc.nat(6), fc.nat(6)), { minLength: 2, maxLength: 10 }),
        loops: fc.array(fc.tuple(fc.nat(6), fc.integer({ min: 1, max: 4 }), fc.boolean()), {
          minLength: 1,
          maxLength: 3,
        }),
      })
      .map(({ word, shapes, links, loops }) => {
        const nameAt = (i: number) => `N${i % shapes.length}`;
        return [
          `flowchart ${word}`,
          ...shapes.map((s, i) => (s === 0 ? `N${i}{b}` : `N${i}[a]`)),
          ...links.map(([a, b]) => `${nameAt(a)} --> ${nameAt(b)}`),
          ...loops.flatMap(([a, count, hasLabel]) =>
            Array<string>(count).fill(`${nameAt(a)} -->${hasLabel ? '|x|' : ''} ${nameAt(a)}`),
          ),
        ].join('\n');
      });
    await fc.assert(
      fc.property(chart, fc.boolean(), (source, toFlow) => {
        const { graph, layout } = draw(source, { ...BOTH, toFlow });
        expect(crossings(graph, layout)).toEqual([]);
      }),
      { numRuns: 200 },
    );
  });

  it('位置を決めたノードは動かず、行き先が上にあっても、下から出て上に入る', () => {
    const { sidesOf, layout } = draw(
      'flowchart TD\n  A --> B\n  B --> C\n  C@{ x: 1000, y: 300 }\n',
    );
    expect(layout.nodes.get('C')).toMatchObject({ x: 1000, y: 300 });
    expect(sidesOf('B-C')).toBe('下→上');
  });

  it('スイムレーン図は、今の描き方のまま', () => {
    const { graph, sizes, layout } = draw('swimlane-beta\n  subgraph L\n    A --> B\n  end\n');
    expect(layout).toEqual(mermaidLayout.layout(graph, sizes));
  });

  it.each([
    ['だけ', FLOW],
    ['と角の両方', BOTH],
  ])(
    '流れ%sを揃えたどんな図でも、端は決まった側に付き、線はほかのノードを横切らない',
    async (_, settings) => {
      const chart = fc
        .record({
          word: fc.constantFrom('TD', 'BT', 'LR', 'RL'),
          shapes: fc.array(fc.nat(3), { minLength: 3, maxLength: 12 }),
          links: fc.array(fc.tuple(fc.nat(11), fc.nat(11), fc.boolean()), {
            minLength: 2,
            maxLength: 18,
          }),
        })
        .map(({ word, shapes, links }) => {
          const nameAt = (i: number) => `N${i % shapes.length}`;
          return [
            `flowchart ${word}`,
            ...shapes.map((s, i) => (s === 0 ? `N${i}{b}` : `N${i}[a]`)),
            ...links.map(([a, b, l]) => `${nameAt(a)} -->${l ? '|x|' : ''} ${nameAt(b)}`),
          ].join('\n');
        });
      const names = { top: '上', bottom: '下', left: '左', right: '右' };
      await fc.assert(
        fc.property(chart, (source) => {
          const { graph, layout } = draw(source, settings);
          for (const { id, from, to } of graph.edges) {
            const points = layout.edges.get(id)?.points ?? [];
            for (const [which, end, at] of [
              ['source', from, points[0]],
              ['target', to, points.at(-1)],
            ] as const) {
              const side = flowSide(graph, end, which);
              if (side) expect(sideOf(layout.nodes.get(end), at)).toBe(names[side]);
            }
            for (const [i, b] of points.entries()) {
              const a = points[i - 1];
              for (const [other, box] of a ? layout.nodes : [])
                if (a && other !== from && other !== to) expect(crosses(a, b, box)).toBe(false);
            }
          }
        }),
        { numRuns: 200 },
      );
    },
  );
});
