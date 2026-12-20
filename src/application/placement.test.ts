import { describe, expect, it } from 'vitest';
import type { FlowEdge, FlowGraph, FlowNode, Point } from '../domain/graph.ts';
import type { GraphLayout } from './layout-engine.ts';
import { placeNodes } from './placement.ts';

const at = { start: 0, end: 0 };
const node = (id: string, shape: FlowNode['shape'] = 'rectangle'): FlowNode => ({
  id,
  label: id,
  shape,
  labelPlace: { kind: 'absent', insertAt: 0 },
  position: { value: null, blocks: [], mixed: false },
  mentions: [],
});
const edge = (id: string, from: string, to: string, label = ''): FlowEdge => ({
  id,
  from,
  to,
  label,
  kind: 'arrow',
  labelPlace: { kind: 'absent', insertAt: 0 },
  arrowRange: at,
});
const graphOf = (nodes: FlowNode[], edges: FlowEdge[]): FlowGraph => ({
  direction: 'TB',
  nodes,
  edges,
  subgraphIds: [],
  statements: [],
  lastStatement: null,
  header: at,
});
/** A・B・C を縦に並べた自動配置。どれも 100×40 */
const auto: GraphLayout = {
  nodes: new Map(
    ['A', 'B', 'C'].map((id, i) => [id, { x: 0, y: i * 100, width: 100, height: 40 }]),
  ),
  edges: new Map([
    [
      'ab',
      {
        points: [
          { x: 50, y: 40 },
          { x: 60, y: 70 },
          { x: 50, y: 100 },
        ],
        labelCenter: null,
      },
    ],
    [
      'bc',
      {
        points: [
          { x: 50, y: 140 },
          { x: 50, y: 200 },
        ],
        labelCenter: { x: 50, y: 170 },
      },
    ],
  ]),
};
const graph = graphOf(
  [node('A'), node('B'), node('C')],
  [edge('ab', 'A', 'B'), edge('bc', 'B', 'C', 'x')],
);
const pins = (o: Record<string, Point>) => new Map(Object.entries(o));

// @verifies SPEC-MOVE-002 SPEC-MOVE-003
describe('UT-PLACE 決めた位置への配置', () => {
  it('決めた位置がなければ、自動配置のまま', () => {
    expect(placeNodes(graph, auto, pins({}))).toEqual(auto);
  });

  it('決めたノードだけが動き、関係のない矢印は変わらない', () => {
    const placed = placeNodes(graph, auto, pins({ C: { x: 300, y: 200 } }));
    expect(placed.nodes.get('C')).toEqual({ x: 300, y: 200, width: 100, height: 40 });
    expect(placed.nodes.get('A')).toEqual(auto.nodes.get('A'));
    expect(placed.edges.get('ab')).toEqual(auto.edges.get('ab'));
  });

  it('動いたノードの矢印は、両端のノードの辺を結び、文字は線の中ほどに置く', () => {
    const { edges } = placeNodes(graph, auto, pins({ C: { x: 300, y: 100 } }));
    expect(edges.get('bc')).toEqual({
      points: [
        { x: 100, y: 120 },
        { x: 300, y: 120 },
      ],
      labelCenter: { x: 200, y: 120 },
    });
  });

  it('両端が同じだけ動いたら、線の形を保つ', () => {
    const { edges } = placeNodes(graph, auto, pins({ A: { x: 10, y: 5 }, B: { x: 10, y: 105 } }));
    expect(edges.get('ab')?.points).toEqual([
      { x: 60, y: 45 },
      { x: 70, y: 75 },
      { x: 60, y: 105 },
    ]);
  });

  it('ひし形では、外枠ではなく辺で止まる', () => {
    const g = graphOf([node('A', 'diamond'), node('B')], [edge('ab', 'A', 'B')]);
    const { edges } = placeNodes(g, auto, pins({ B: { x: 200, y: 200 } }));
    const start = edges.get('ab')?.points[0];
    expect(Math.abs((start?.x ?? 0) - 50) / 50 + Math.abs((start?.y ?? 0) - 20) / 20).toBeCloseTo(
      1,
    );
  });

  it('丸では、外枠ではなく縁で止まる', () => {
    const g = graphOf([node('A', 'circle'), node('B')], [edge('ab', 'A', 'B')]);
    const { edges } = placeNodes(g, auto, pins({ B: { x: 200, y: 200 } }));
    const start = edges.get('ab')?.points[0];
    expect(Math.hypot(((start?.x ?? 0) - 50) / 50, ((start?.y ?? 0) - 20) / 20)).toBeCloseTo(1);
  });

  it('同じ組を結ぶ矢印は、向きが逆でも重ならない', () => {
    const g = graphOf([node('A'), node('B')], [edge('1', 'A', 'B', 'x'), edge('2', 'B', 'A', 'y')]);
    const route = {
      points: [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ],
      labelCenter: { x: 0, y: 0 },
    };
    const layout = {
      ...auto,
      edges: new Map([
        ['1', route],
        ['2', route],
      ]),
    };
    const { edges } = placeNodes(g, layout, pins({ B: { x: 300, y: 0 } }));
    const [one, two] = [edges.get('1')?.labelCenter, edges.get('2')?.labelCenter];
    expect(Math.abs((one?.y ?? 0) - (two?.y ?? 0))).toBeGreaterThan(15);
  });

  it('ぴったり重ねても、計算できない値にならない', () => {
    const { edges } = placeNodes(graph, auto, pins({ C: { x: 0, y: 100 } }));
    for (const p of edges.get('bc')?.points ?? []) {
      expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
    }
  });
});
