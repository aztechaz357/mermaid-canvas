import { describe, expect, it } from 'vitest';
import type { FlowEdge, FlowGraph, FlowNode, Frame, Point } from '../domain/graph.ts';
import type { GraphLayout } from './layout-engine.ts';
import { liftFrame, placeNodes } from './placement.ts';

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
  frames: [],
  statements: [],
  lastStatement: null,
  header: at,
});
/** A・B・C を縦に並べた自動配置。どれも 100×40 */
const auto: GraphLayout = {
  frames: new Map(),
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

// @verifies SPEC-VIEW-017
describe('UT-FRAME 動かしたときの枠', () => {
  const frame = (id: string, parent: string | null, nodeIds: string[]): Frame => ({
    id,
    kind: 'subgraph',
    title: id,
    parent,
    nodeIds,
    direction: null,
  });
  // 外の枠 O に、C と、A・B の入った枠 I がある
  const framed = { ...graph, frames: [frame('O', null, ['C']), frame('I', 'O', ['A', 'B'])] };
  const layout: GraphLayout = {
    ...auto,
    frames: new Map([
      [
        'O',
        {
          ...{ x: -40, y: -80, width: 180, height: 360 },
          title: { x: 30, y: -70, width: 40, height: 16 },
        },
      ],
      [
        'I',
        {
          ...{ x: -20, y: -36, width: 140, height: 196 },
          title: { x: 30, y: -30, width: 40, height: 16 },
        },
      ],
    ]),
  };

  it('中身を動かすと、同じ余白で囲み直し、外の枠も広がる', () => {
    const { frames } = placeNodes(framed, layout, pins({ B: { x: 200, y: 100 } }));
    expect(frames.get('I')).toEqual({
      ...{ x: -20, y: -36, width: 340, height: 196 },
      title: { x: 130, y: -30, width: 40, height: 16 },
    });
    expect(frames.get('O')).toMatchObject({ x: -40, y: -80, width: 380, height: 360 });
  });

  it('中身に関係のない移動では、変わらない', () => {
    const { frames } = placeNodes(framed, layout, pins({ C: { x: 0, y: 200 } }));
    expect(frames).toEqual(layout.frames);
  });

  it('中身を寄せても、題より狭くならない', () => {
    const narrow = { ...framed, frames: [frame('I', null, ['A', 'B'])] };
    const title = { x: 50, y: -30, width: 250, height: 16 };
    const box = { x: -20, y: -36, width: 340, height: 196, title };
    const nodes = new Map(auto.nodes).set('B', { x: 200, y: 100, width: 100, height: 40 });
    const wide: GraphLayout = { ...auto, nodes, frames: new Map([['I', box]]) };
    const placed = placeNodes(narrow, wide, pins({ B: { x: 0, y: 100 } })).frames.get('I');
    expect(placed).toMatchObject({ x: -75, width: 250, title: { x: -75, width: 250 } });
  });

  it('枠につないだ矢印も、動いた枠の縁に引き直す', () => {
    const g = { ...framed, frames: [frame('I', null, ['A', 'B'])] };
    const linked = { ...g, edges: [edge('ic', 'I', 'C')] };
    const route = {
      points: [
        { x: 50, y: 160 },
        { x: 50, y: 200 },
      ],
      labelCenter: null,
    };
    const { edges, frames } = placeNodes(
      linked,
      { ...layout, edges: new Map([['ic', route]]) },
      pins({ B: { x: 200, y: 100 } }),
    );
    const start = edges.get('ic')?.points[0];
    const i = frames.get('I');
    expect(start?.y).toBeCloseTo((i?.y ?? 0) + (i?.height ?? 0));
  });
});

// @verifies SPEC-GROUP-011
describe('UT-LIFTFRAME つかんだ枠のずらし方', () => {
  it('枠と中身と中の矢印とメモだけをずらし、外とつながる矢印は残す', () => {
    const frame = (id: string, parent: string | null, nodeIds: string[]): Frame => ({
      ...{ id, kind: 'subgraph', title: id, parent, nodeIds, direction: null },
    });
    const nested: FlowGraph = {
      ...graphOf(
        [node('A'), node('B'), node('C')],
        [edge('in', 'A', 'B', '字'), edge('out', 'B', 'C')],
      ),
      frames: [frame('F', null, ['A']), frame('G', 'F', ['B'])],
      notes: [{ id: 'n', label: 'm', targets: ['A'], parent: null, place: null }],
    } as unknown as FlowGraph;
    const box = { x: 0, y: 0, width: 10, height: 10 };
    const points = [
      { x: 0, y: 0 },
      { x: 5, y: 5 },
    ];
    const layout: GraphLayout = {
      nodes: new Map(['A', 'B', 'C'].map((id) => [id, box])),
      frames: new Map(['F', 'G'].map((id) => [id, { ...box, title: box }])),
      edges: new Map([
        ['in', { points, labelCenter: { x: 1, y: 1 } }],
        ['out', { points, labelCenter: null }],
      ]),
      notes: new Map([['n', { box, text: 'm', line: { points, labelCenter: null } }]]),
    };
    const moved = liftFrame(nested, layout, 'F', { x: 3, y: 4 });
    const at = { x: 3, y: 4 };
    for (const id of ['A', 'B']) expect(moved.nodes.get(id)).toMatchObject(at);
    for (const id of ['F', 'G']) expect(moved.frames.get(id)).toMatchObject({ ...at, title: at });
    expect(moved.edges.get('in')).toMatchObject({
      points: [at, { x: 8, y: 9 }],
      labelCenter: { x: 4, y: 5 },
    });
    expect(moved.notes?.get('n')).toMatchObject({
      box: at,
      line: { points: [at, { x: 8, y: 9 }] },
    });
    expect(moved.nodes.get('C')).toEqual(box);
    expect(moved.edges.get('out')?.points).toEqual(points);
  });
});
