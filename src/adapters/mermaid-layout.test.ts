import { describe, expect, it } from 'vitest';
import type { Box, GraphLayout, Point } from '../application/layout-engine.ts';
import { mermaidLayout } from './mermaid-layout.ts';
import { mermaidParser } from './mermaid-parser.ts';
import { mermaidRenderer } from './mermaid-renderer.ts';

function layout(source: string) {
  const { graph } = mermaidParser.parse(source);
  const result = mermaidLayout.layout(graph, {
    nodes: new Map(graph.nodes.map((n) => [n.id, { width: 100, height: 40 }])),
    edgeLabels: new Map(
      graph.edges.filter((e) => e.label).map((e) => [e.id, { width: 30, height: 20 }]),
    ),
    frameTitles: new Map(
      graph.frames.filter((f) => f.title).map((f) => [f.id, { width: 60, height: 16 }]),
    ),
  });
  return { graph, result };
}

function box(result: GraphLayout, id: string): Box {
  const found = result.nodes.get(id);
  if (!found) throw new Error(`${id} が配置されていない`);
  return found;
}

const center = (b: Box): Point => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

// @verifies SPEC-VIEW-006 SPEC-VIEW-007
describe('IT-LAYOUT 自動配置', () => {
  it.each([
    ['TD', 0, 1],
    ['BT', 0, -1],
    ['LR', 1, 0],
    ['RL', -1, 0],
  ])('%s の向きに並ぶ', (direction, dx, dy) => {
    const { result } = layout(`flowchart ${direction}\n  A --> B\n`);
    const a = center(box(result, 'A'));
    const b = center(box(result, 'B'));
    expect(Math.sign(Math.round(b.x - a.x))).toBe(dx);
    expect(Math.sign(Math.round(b.y - a.y))).toBe(dy);
  });

  it('ノードは重ならず、渡した大きさのままになる', () => {
    const { graph, result } = layout('flowchart TD\n  A --> B & C & D\n  B & C --> E\n  F\n');
    const boxes = graph.nodes.map((n) => box(result, n.id));
    for (const [i, p] of boxes.entries()) {
      expect(p).toMatchObject({ width: 100, height: 40 });
      for (const q of boxes.slice(i + 1)) {
        const apart =
          p.x + p.width <= q.x ||
          q.x + q.width <= p.x ||
          p.y + p.height <= q.y ||
          q.y + q.height <= p.y;
        expect(apart).toBe(true);
      }
    }
  });

  it('同じ組の矢印と、自分に戻る矢印にも、別々の線を引く', () => {
    const { graph, result } = layout('flowchart TD\n  A --> B\n  A --> B\n  A --> A\n');
    const routes = graph.edges.map((e) => result.edges.get(e.id));
    for (const r of routes) expect(r?.points.length).toBeGreaterThanOrEqual(2);
    expect(routes[0]?.points).not.toEqual(routes[1]?.points);
  });

  it('ラベルのある矢印だけ、ラベルの位置を返す', () => {
    const { graph, result } = layout('flowchart TD\n  A -->|はい| B\n  B --> C\n');
    const [labeled, plain] = graph.edges.map((e) => result.edges.get(e.id));
    expect(labeled?.labelCenter).toEqual({ x: expect.any(Number), y: expect.any(Number) });
    expect(plain?.labelCenter).toBeNull();
  });

  it('ひし形につなぐ線は、外枠ではなく辺で止まる', () => {
    const { graph, result } = layout('flowchart TD\n  A{a} --> B & C\n');
    const a = box(result, 'A');
    const c = center(a);
    for (const e of graph.edges) {
      const start = result.edges.get(e.id)?.points[0];
      if (!start) throw new Error('線がない');
      const onBorder =
        Math.abs(start.x - c.x) / (a.width / 2) + Math.abs(start.y - c.y) / (a.height / 2);
      expect(onBorder).toBeCloseTo(1);
    }
  });

  it('丸につなぐ線は、外枠ではなく縁で止まる', () => {
    const { graph, result } = layout('flowchart TD\n  A((a)) --> B & C\n');
    const a = box(result, 'A');
    const c = center(a);
    for (const e of graph.edges) {
      const start = result.edges.get(e.id)?.points[0];
      if (!start) throw new Error('線がない');
      expect(
        Math.hypot((start.x - c.x) / (a.width / 2), (start.y - c.y) / (a.height / 2)),
      ).toBeCloseTo(1);
    }
  });

  it('長く書いた矢印は、その分だけ離す', () => {
    const { result } = layout('flowchart TD\n  A --> B\n  A ---> C\n');
    expect(box(result, 'C').y).toBeGreaterThan(box(result, 'B').y + 40);
  });

  it('空の図でも失敗しない', () => {
    expect(layout('flowchart TD\n').result.nodes.size).toBe(0);
  });
});

function frame(result: GraphLayout, id: string) {
  const found = result.frames.get(id);
  if (!found) throw new Error(`${id} の枠がない`);
  return found;
}
const holds = (outer: Box, inner: Box) =>
  outer.x < inner.x &&
  outer.y < inner.y &&
  outer.x + outer.width > inner.x + inner.width &&
  outer.y + outer.height > inner.y + inner.height;

// @verifies SPEC-VIEW-016
describe('IT-FRAME 枠の配置', () => {
  it('枠は、中のノードと中の枠と題を囲み、外のノードを囲まない', () => {
    const { result } = layout(
      'flowchart TD\n  X --> A\n  subgraph O [外]\n    subgraph I [中]\n      A --> B\n    end\n    C\n  end\n',
    );
    const [outer, inner] = [frame(result, 'O'), frame(result, 'I')];
    for (const id of ['A', 'B']) expect(holds(inner, box(result, id))).toBe(true);
    expect(holds(outer, inner)).toBe(true);
    expect(holds(outer, box(result, 'C'))).toBe(true);
    expect(holds(outer, box(result, 'X'))).toBe(false);
    if (!inner.title) throw new Error('題がない');
    expect(holds(inner, inner.title)).toBe(true);
  });

  it('枠の中だけの向きに並ぶ', () => {
    const { result } = layout(
      'flowchart TD\n  subgraph S\n    direction LR\n    A --> B\n  end\n  C --> D\n',
    );
    expect(center(box(result, 'A')).y).toBeCloseTo(center(box(result, 'B')).y);
    expect(center(box(result, 'C')).x).toBeCloseTo(center(box(result, 'D')).x);
  });

  it('枠につないだ矢印は、枠の縁で止まる', () => {
    const { graph, result } = layout('flowchart TD\n  subgraph S\n    A --> B\n  end\n  S --> C\n');
    const last = graph.edges.at(-1);
    const start = last && result.edges.get(last.id)?.points[0];
    const s = frame(result, 'S');
    expect(start?.y).toBeCloseTo(s.y + s.height);
  });

  it.each([
    ['中身のない枠', 'flowchart TD\n  subgraph S\n  end\n  A\n'],
    ['自分の中のノードにつないだ枠', 'flowchart TD\n  subgraph S\n    A\n  end\n  S --> A\n'],
    [
      '互いに入っている枠',
      'flowchart TD\n  subgraph S\n    T\n  end\n  subgraph T\n    S\n  end\n',
    ],
    ['区切りのある状態', 'stateDiagram-v2\n  state S {\n    A\n    --\n    B\n  }\n  S --> C\n'],
  ])('%s でも失敗しない', (_name, source) => {
    const { graph, result } = layout(source);
    expect(result.nodes.size).toBe(graph.nodes.length);
    expect(result.frames.size).toBe(graph.frames.length);
    for (const b of [...result.nodes.values(), ...result.frames.values()])
      expect([b.x, b.y, b.width, b.height].every(Number.isFinite)).toBe(true);
  });
});

/** 本物の Mermaid が描いた SVG から、大きさと位置を読む。 */
async function drawn(source: string) {
  const { svg } = await mermaidRenderer.render(source);
  const numbers = (text: string, names: string[]) =>
    names.map((n) => Number(new RegExp(` ${n}="(-?[\\d.]+)"`).exec(text)?.[1]));
  const toBox = ([x = 0, y = 0, width = 0, height = 0]: number[]): Box => ({ x, y, width, height });
  const rect = (text: string) => toBox(numbers(text, ['x', 'y', 'width', 'height']));
  const nodes = new Map<string, Box>();
  for (const [, id = '', x, y, r = ''] of svg.matchAll(
    /<g class="node[^>]*data-id="([^"]+)"[^>]*translate\(([-\d.]+),([-\d.]+)\)[^>]*>(<rect[^>]*>)/g,
  )) {
    const b = rect(r);
    nodes.set(id, { ...b, x: b.x + Number(x), y: b.y + Number(y) });
  }
  const frames = new Map(
    [...svg.matchAll(/<g class="cluster"[^>]*data-id="([^"]+)"[^>]*>(<rect[^>]*>)/g)].map(
      ([, id = '', r = '']): [string, Box] => [id, rect(r)],
    ),
  );
  const labels = [...svg.matchAll(/<rect[^>]*rx="6"[^>]*>/g)].map(([r]) => rect(r));
  return { nodes, frames, labels };
}

// @verifies SPEC-VIEW-006 SPEC-VIEW-016
describe('IT-SAME 本物の Mermaid と同じ配置', () => {
  it.each(['LR', 'TD'])(
    '大きさが同じなら、%s のノードと枠と文字が同じ場所に並ぶ',
    async (direction) => {
      const source = [
        `flowchart ${direction}`,
        '  subgraph HOST["host side"]',
        '    D[document]',
        '    H["hostEnd<br>in order"]',
        '  end',
        '  subgraph VIEW["view side"]',
        '    V[viewEnd]',
        '    U[app]',
        '  end',
        '  D -->|changed| H',
        '  H -->|text| V',
        '  V --> U',
        '  U -->|edits| V',
        '  V -->|save| H',
        '  H -->|write| D',
        '  N --> H',
      ].join('\n');
      const real = await drawn(source);
      expect([real.nodes.size, real.frames.size, real.labels.length]).toEqual([5, 2, 5]);
      const { graph } = mermaidParser.parse(source);
      const labeled = graph.edges.filter((e) => e.label);
      const ours = mermaidLayout.layout(graph, {
        nodes: real.nodes,
        edgeLabels: new Map(
          labeled.map((e, i) => [e.id, real.labels[i] ?? { width: 0, height: 0 }]),
        ),
        frameTitles: new Map(graph.frames.map((f) => [f.id, { width: 60, height: 16.1 }])),
      });
      const origin = box(ours, 'N');
      const realOrigin = real.nodes.get('N');
      if (!realOrigin) throw new Error('N がない');
      const same = (a: Point | undefined, b: Point | undefined) => {
        expect((a?.x ?? 0) - origin.x).toBeCloseTo((b?.x ?? 0) - realOrigin.x, 0);
        expect((a?.y ?? 0) - origin.y).toBeCloseTo((b?.y ?? 0) - realOrigin.y, 0);
      };
      for (const [id, b] of real.nodes) same(ours.nodes.get(id), b);
      for (const [id, b] of real.frames) {
        same(ours.frames.get(id), b);
        expect(ours.frames.get(id)?.width).toBeCloseTo(b.width, 0);
        expect(ours.frames.get(id)?.height).toBeCloseTo(b.height, 0);
      }
      labeled.forEach((e, i) => {
        const l = real.labels[i];
        same(ours.edges.get(e.id)?.labelCenter ?? undefined, l && center(l));
      });
    },
  );
});

// @verifies SPEC-CLASS-002
describe('IT-CLLAYOUT クラス図の配置', () => {
  it('先の形と多重度の場所を空け、多重度を端の近くに置く', () => {
    const { graph } = mermaidParser.parse('classDiagram\n  A "1" *-- "0..*" B : 持つ\n');
    const size = { width: 20, height: 16 };
    const result = mermaidLayout.layout(graph, {
      nodes: new Map(graph.nodes.map((n) => [n.id, { width: 100, height: 80 }])),
      edgeLabels: new Map([['e:A>B', { width: 30, height: 20 }]]),
      frameTitles: new Map(),
      endLabels: new Map([['e:A>B', { start: size, end: size }]]),
    });
    const [a, b] = [box(result, 'A'), box(result, 'B')];
    const route = result.edges.get('e:A>B');
    const [start, end] = [route?.startLabel, route?.endLabel];
    expect(start?.y).toBeGreaterThan(a.y + a.height);
    expect(end?.y).toBeLessThan(b.y);
    expect(start?.y).toBeLessThan(route?.labelCenter?.y ?? 0);
    expect(end?.y).toBeGreaterThan(route?.labelCenter?.y ?? 0);
  });

  it('namespace の枠は、中のクラスを囲む', () => {
    const { graph, result } = layout(
      'classDiagram\n  namespace Z {\n    class A\n  }\n  A --> B\n',
    );
    const frame = result.frames.get(graph.frames[0]?.id ?? '');
    const a = box(result, 'A');
    if (!frame) throw new Error('枠がない');
    expect(frame.x).toBeLessThan(a.x);
    expect(frame.y + frame.height).toBeGreaterThan(a.y + a.height);
    expect(frame.y + frame.height).toBeLessThan(box(result, 'B').y);
  });
});
