import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { decisionsOf } from '../application/decision-corners.ts';
import { alignedLayout, finishLines } from '../application/decision-layout.ts';
import { hasErrors } from '../application/diagram-parser.ts';
import type { Box, GraphLayout, GraphSizes, Point } from '../application/layout-engine.ts';
import { placeNodes, positionsOf } from '../application/placement.ts';
import type { ViewSettings } from '../application/view-settings.ts';
import type { FlowGraph } from '../domain/graph.ts';
import { mermaidLayout } from './mermaid-layout.ts';
import { mermaidParser } from './mermaid-parser.ts';

const sizesOf = (graph: FlowGraph): GraphSizes => ({
  nodes: new Map(graph.nodes.map((n) => [n.id, { width: 100, height: 40 }])),
  edgeLabels: new Map(
    graph.edges.filter((e) => e.label).map((e) => [e.id, { width: 30, height: 20 }]),
  ),
  frameTitles: new Map(
    graph.frames.filter((f) => f.title).map((f) => [f.id, { width: 60, height: 16 }]),
  ),
  notes: new Map((graph.notes ?? []).map((n) => [n.id, { width: 60, height: 20, text: n.label }])),
});

/** 角に揃えた配置。`corner` は、`A-B` の形で書いた矢印の、分岐 `id` の側の角 */
const CORNERS: ViewSettings = { toCorners: true, toFlow: false, hasJumps: false };

function draw(source: string, settings = CORNERS) {
  const outcome = mermaidParser.parse(source);
  const { graph } = outcome;
  expect(hasErrors(outcome)).toBe(false);
  const sizes = sizesOf(graph);
  const auto = alignedLayout(mermaidLayout, graph, sizes, settings);
  const layout = finishLines(graph, auto, placeNodes(graph, auto, positionsOf(graph)), sizes);
  const box = (id: string): Box => {
    const found = layout.nodes.get(id);
    if (!found) throw new Error(`${id} が配置されていない`);
    return found;
  };
  const route = (name: string): readonly Point[] => {
    const edge = graph.edges.find((e) => `${e.from}-${e.to}` === name);
    const found = edge && layout.edges.get(edge.id);
    if (!found) throw new Error(`${name} の線がない`);
    return found.points;
  };
  const corner = (id: string, name: string) => {
    const points = route(name);
    const at = name.startsWith(`${id}-`) ? points[0] : points.at(-1);
    const { x, y, width, height } = box(id);
    const corners = {
      上: { x: x + width / 2, y },
      右: { x: x + width, y: y + height / 2 },
      下: { x: x + width / 2, y: y + height },
      左: { x, y: y + height / 2 },
    };
    const near = (p: Point) => at && Math.hypot(p.x - at.x, p.y - at.y) < 0.01;
    return Object.entries(corners).find(([, p]) => near(p))?.[0] ?? '角ではない';
  };
  return { graph, sizes, auto, layout, box, route, corner };
}

const overlaps = (p: Box, q: Box) =>
  p.x < q.x + q.width && q.x < p.x + p.width && p.y < q.y + q.height && q.y < p.y + p.height;

const crosses = (a: Point, b: Point, o: Box) =>
  Math.max(a.x, b.x) > o.x + 1 &&
  Math.min(a.x, b.x) < o.x + o.width - 1 &&
  Math.max(a.y, b.y) > o.y + 1 &&
  Math.min(a.y, b.y) < o.y + o.height - 1;

const center = (b: Box): Point => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

/** ノードが重ならず、縦と横だけの線が、どのノードも横切らない。 */
function expectTidy(graph: FlowGraph, layout: GraphLayout) {
  const boxes = [...layout.nodes];
  for (const [i, [a, p]] of boxes.entries())
    for (const [b, q] of boxes.slice(i + 1)) {
      const apart =
        p.x + p.width <= q.x ||
        q.x + q.width <= p.x ||
        p.y + p.height <= q.y ||
        q.y + q.height <= p.y;
      expect(apart, `${a} と ${b} が重なる`).toBe(true);
    }
  for (const e of graph.edges) {
    const points = layout.edges.get(e.id)?.points ?? [];
    for (const [i, b] of points.entries()) {
      const a = points[i - 1];
      if (!a) continue;
      const isSquare = Math.abs(a.x - b.x) < 0.01 || Math.abs(a.y - b.y) < 0.01;
      expect(isSquare, `${e.from}-${e.to} が斜め`).toBe(true);
      for (const [id, o] of boxes) {
        // ひし形などにつなぐ線は、外枠の中まで届く
        if (id !== e.from && id !== e.to)
          expect(crosses(a, b, o), `${e.from}-${e.to} が ${id} を横切る`).toBe(false);
      }
    }
  }
}

const LOOP = '  A --> B{b}\n  B -->|はい| C\n  B -->|いいえ| D\n  C --> B\n';

// @verifies SPEC-VIEW-038
describe('IT-CORNER 分岐の線の角', () => {
  it.each([
    ['TD', '上', '下', '右', '左'],
    ['BT', '下', '上', '右', '左'],
    ['LR', '左', '右', '下', '上'],
    ['RL', '右', '左', '下', '上'],
  ])('%s では、入力が%s、出口が%sと%s、戻り線が%sに付く', (word, enter, main, side, back) => {
    const { corner, graph, layout } = draw(`flowchart ${word}\n${LOOP}`);
    expect(corner('B', 'A-B')).toBe(enter);
    expect(corner('B', 'B-C')).toBe(main);
    expect(corner('B', 'B-D')).toBe(side);
    expect(corner('B', 'C-B')).toBe(back);
    expectTidy(graph, layout);
  });

  it('先に書いた出口が、まっすぐ進む', () => {
    const { corner } = draw('flowchart TD\n  A --> B{b}\n  B --> D\n  B --> C\n');
    expect([corner('B', 'B-D'), corner('B', 'B-C')]).toEqual(['下', '右']);
  });

  it('前へ戻る出口は、先に書いてあっても、まっすぐ進む線にしない', () => {
    const { corner, graph, layout } = draw('flowchart TD\n  A --> B{b}\n  B --> A\n  B --> C\n');
    expect([corner('B', 'B-A'), corner('B', 'B-C')]).toEqual(['右', '下']);
    expectTidy(graph, layout);
  });

  it('出口が 3 本なら、残りの角も使う', () => {
    const { corner, graph, layout } = draw('flowchart TD\n  A --> B{b}\n  B --> C & D & E\n');
    expect(corner('B', 'B-C')).toBe('下');
    expect([corner('B', 'B-D'), corner('B', 'B-E')].sort()).toEqual(['右', '左'].sort());
    expectTidy(graph, layout);
  });

  it('横向きで、行き先が上なら、上の角から出る', () => {
    const { corner } = draw(
      'flowchart LR\n  A --> B{b}\n  B --> C\n  B --> D\n  D@{ x: 700, y: 100 }\n',
    );
    expect(corner('B', 'B-D')).toBe('上');
  });

  it('状態遷移図の choice も揃える', () => {
    const { corner, graph, layout } = draw(
      'stateDiagram-v2\n  state c <<choice>>\n  A --> c\n  c --> B: はい\n  c --> D: いいえ\n',
    );
    expect(['A-c', 'c-B', 'c-D'].map((e) => corner('c', e))).toEqual(['上', '下', '右']);
    expectTidy(graph, layout);
  });

  it('枠の中だけの向きに合わせる', () => {
    const { corner } = draw(
      'flowchart TD\n  subgraph S\n    direction LR\n    A --> B{b}\n    B --> C & D\n  end\n',
    );
    expect([corner('B', 'A-B'), corner('B', 'B-C')]).toEqual(['左', '右']);
  });

  it.each([
    ['出口が 1 本', 'flowchart TD\n  A & B --> C{c} --> D\n'],
    ['出口が 4 本', 'flowchart TD\n  A --> B{b} --> C & D & E & F\n'],
    ['出口が 3 本で戻り線がある', 'flowchart TD\n  A --> B{b} --> C & D & E\n  C --> B\n'],
    ['自分に戻る線がある', 'flowchart TD\n  A --> B{b} --> C & D\n  B --> B\n'],
    ['ひし形がない', 'flowchart TD\n  A --> B --> C & D\n'],
    ['スイムレーン図', 'swimlane TB\n  subgraph S\n    A --> B{b} --> C & D\n  end\n'],
  ])('%s なら、今の描き方のまま', (_name, source) => {
    const { graph, sizes, layout } = draw(source);
    const usual = mermaidLayout.layout(graph, sizes);
    expect(layout.nodes).toEqual(usual.nodes);
    expect(layout.edges).toEqual(usual.edges);
  });
});

// @verifies SPEC-VIEW-039
describe('IT-STRAIGHT 分岐の先の配置', () => {
  it.each([
    ['1 つの分岐', `flowchart TD\n${LOOP}`],
    ['合流する分岐', 'flowchart TD\n  A --> B{b} --> C & D\n  C & D --> E\n'],
    [
      '続く分岐',
      'flowchart TD\n  A --> B{b}\n  B --> C\n  B --> D{d}\n  D --> E\n  D --> F{f}\n  F --> G\n  F --> H\n',
    ],
    ['まっすぐ続く分岐', 'flowchart TD\n  A --> B{b} --> C{c} --> D{d} --> E\n  B & C & D --> X\n'],
  ])('%s では、行き先が真下に来る', (_name, source) => {
    const { graph, layout, box, route } = draw(source);
    for (const { id } of graph.nodes.filter((n) => n.shape === 'diamond')) {
      const main = graph.edges.find((e) => e.from === id);
      if (!main) continue;
      expect(center(box(main.to)).x, `${id} の先`).toBeCloseTo(center(box(id)).x);
      expect(route(`${id}-${main.to}`)).toHaveLength(2);
    }
    expectTidy(graph, layout);
  });

  it('横向きでは、行き先が真横に来る', () => {
    const { box, graph, layout } = draw(`flowchart LR\n${LOOP}`);
    expect(center(box('C')).y).toBeCloseTo(center(box('B')).y);
    expectTidy(graph, layout);
  });

  it('文字は、線の上にあり、ノードとほかの文字に重ならない', () => {
    const { graph, layout } = draw(`flowchart TD\n${LOOP}`);
    const labels = graph.edges.flatMap((e) => {
      const at = layout.edges.get(e.id)?.labelCenter;
      return at ? [{ x: at.x - 15, y: at.y - 10, width: 30, height: 20 }] : [];
    });
    expect(labels).toHaveLength(2);
    const boxes = [...labels, ...layout.nodes.values()];
    for (const [i, a] of labels.entries())
      for (const b of boxes.slice(i + 1)) {
        const apart =
          a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y;
        expect(apart).toBe(true);
      }
  });

  it('枠の中のノードは、枠からはみ出さず、枠は外のノードに重ならない', () => {
    const { graph, layout, box } = draw(
      'flowchart TD\n  A --> B{b}\n  subgraph S [枠]\n    B --> C\n    C --> E\n  end\n  B --> D\n  E --> F{f}\n  F --> G & H\n',
    );
    const frame = layout.frames.get('S');
    if (!frame) throw new Error('枠がない');
    const inside = (b: Box) =>
      b.x > frame.x && b.x + b.width < frame.x + frame.width && b.y > frame.y;
    for (const id of ['B', 'C', 'E']) expect(inside(box(id))).toBe(true);
    const d = box('D');
    const apart =
      d.x >= frame.x + frame.width || d.x + d.width <= frame.x || d.y >= frame.y + frame.height;
    expect(apart).toBe(true);
    expectTidy(graph, layout);
  });

  it('位置を決めたノードは動かず、線は角に付いたままになる', () => {
    const { box, corner, graph, layout } = draw(
      `flowchart TD\n${LOOP}  B@{ x: 900, y: 300 }\n  D@{ x: 300, y: 900 }\n`,
    );
    expect(box('B')).toMatchObject({ x: 900, y: 300 });
    expect(box('D')).toMatchObject({ x: 300, y: 900 });
    expect(corner('B', 'B-D')).toBe('右');
    const lines = graph.edges.filter((e) => layout.edges.get(e.id));
    expect(lines).toHaveLength(graph.edges.length);
  });

  it('メモは、付いている状態と一緒に動く', () => {
    const source =
      'stateDiagram-v2\n  state c <<choice>>\n  A --> c\n  c --> B\n  c --> D\n  note right of A: メモ\n';
    const { layout, graph, sizes, box } = draw(source);
    const usual = mermaidLayout.layout(graph, sizes);
    const [note] = [...(layout.notes?.values() ?? [])];
    const end = note?.line?.points[0];
    expect(usual.notes?.size).toBe(1);
    const a = box('A');
    expect(end?.x).toBeGreaterThan(a.x);
    expect(end?.x).toBeLessThan(a.x + a.width);
    expect(end?.y).toBeCloseTo(a.y + a.height);
  });

  it.each(['TD', 'LR'])(
    '%s で、ノードを引き続けて前の線を使い回しても、はじめから引いた線と同じになる',
    (word) => {
      const links = Array.from({ length: 24 }, (_, i) => {
        const main = `N${i}${i % 3 === 1 ? '{b}' : '[a]'} --> N${i + 1}\n`;
        if (i % 3 !== 1) return main;
        return `${main}N${i} -->|x| N${i % 2 ? Math.max(0, i - 3) : i + 3}\n`;
      }).join('');
      const source = `flowchart ${word}\n${links}`;
      const { graph, auto, sizes } = draw(source);
      const start = auto.nodes.get('N9');
      if (!start) throw new Error('N9 がない');
      for (let i = 0; i < 12; i++) {
        const at = new Map([['N9', { x: start.x + i * 23 - 90, y: start.y + i * 17 - 70 }]]);
        const linesOf = (of: FlowGraph) =>
          finishLines(of, auto, placeNodes(of, auto, at), sizes).edges;
        // 解析し直した図は、前の線を覚えていない
        const fresh = mermaidParser.parse(source);
        if (hasErrors(fresh)) throw new Error('読めない');
        expect(linesOf(graph)).toEqual(linesOf(fresh.graph));
      }
    },
  );

  it('どんな図でも、ノードは重ならず、引き直した線はノードを横切らない', async () => {
    const chart = fc
      .record({
        word: fc.constantFrom('TD', 'BT', 'LR', 'RL'),
        shapes: fc.array(fc.boolean(), { minLength: 3, maxLength: 10 }),
        links: fc.array(fc.tuple(fc.nat(9), fc.nat(9), fc.boolean()), {
          minLength: 2,
          maxLength: 16,
        }),
        framed: fc.nat(3),
      })
      .map(({ word, shapes, links, framed }) => {
        const names = shapes.map((_, i) => `N${i}`);
        const lines = shapes.map((isDiamond, i) => (isDiamond ? `N${i}{b}` : `N${i}[a]`));
        const nameAt = (i: number) => names[i % names.length];
        return [
          `flowchart ${word}`,
          'subgraph S',
          ...lines.slice(0, framed),
          'end',
          ...lines.slice(framed),
          ...links.map(([a, b, l]) => `${nameAt(a)} -->${l ? '|x|' : ''} ${nameAt(b)}`),
        ].join('\n');
      });
    await fc.assert(
      fc.property(chart, (source) => {
        const { graph, layout, auto } = draw(source);
        const boxes = [...layout.nodes];
        for (const [i, [, p]] of boxes.entries())
          for (const [, q] of boxes.slice(i + 1)) expect(overlaps(p, q)).toBe(false);
        const base = placeNodes(graph, auto, positionsOf(graph));
        for (const { corners } of decisionsOf(graph, layout))
          for (const id of corners.keys()) {
            const points = layout.edges.get(id)?.points ?? [];
            // 引けなかった分岐は、もとの線のまま残る
            if (points === base.edges.get(id)?.points) continue;
            for (const [i, to] of points.entries()) {
              const from = points[i - 1];
              if (!from) continue;
              for (const [, o] of boxes) expect(crosses(from, to, o)).toBe(false);
            }
          }
      }),
      { numRuns: 300 },
    );
  });
});
