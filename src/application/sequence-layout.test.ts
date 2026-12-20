import { describe, expect, it } from 'vitest';
import { mermaidParser } from '../adapters/mermaid-parser.ts';
import { mermaidRenderer } from '../adapters/mermaid-renderer.ts';
import { toSvg } from './diagram-svg.ts';
import { layoutSequence } from './sequence-layout.ts';
import { NUMBER_RADIUS, numberFont } from './sequence-number.ts';

const layoutOf = (...lines: string[]) => {
  const { graph } = mermaidParser.parse(`sequenceDiagram\n${lines.join('\n')}\n`);
  const sizes = {
    nodes: new Map(graph.nodes.map((n) => [n.id, { width: 80, height: 40 }])),
    frameTitles: new Map(),
    edgeLabels: new Map(
      graph.edges
        .filter((e) => e.label)
        .map((e) => [e.id, { width: e.label.length * 10, height: 24 }]),
    ),
  };
  return { graph, sizes, layout: layoutSequence(graph, sizes) };
};

// @verifies SPEC-SEQ-002
describe('UT-SQLAYOUT シーケンス図の配置', () => {
  const { graph, sizes, layout } = layoutOf(
    'A->>B: 1',
    `A->>C: ${'長'.repeat(40)}`,
    `B->>B: ${'自'.repeat(20)}`,
    'C-->>A:',
  );
  const boxes = [...layout.nodes.values()];
  const routes = [...layout.edges.values()];

  it('参加者を左から順に、重ねずに並べる', () => {
    expect([...layout.nodes.keys()]).toEqual(['A', 'B', 'C']);
    expect(new Set(boxes.map((b) => b.y + b.height)).size).toBe(1);
    boxes.slice(1).forEach((b, i) => {
      expect(b.x).toBeGreaterThan((boxes[i]?.x ?? 0) + 80);
    });
  });

  it('メッセージを上から順に、文字が重ならないように並べる', () => {
    const rows = graph.edges.map((e) => {
      const route = layout.edges.get(e.id);
      const ys = (route?.points ?? []).map((p) => p.y);
      const half = (sizes.edgeLabels.get(e.id)?.height ?? 0) / 2;
      const label = route?.labelCenter
        ? [route.labelCenter.y - half, route.labelCenter.y + half]
        : [];
      return { top: Math.min(...ys, ...label), bottom: Math.max(...ys, ...label) };
    });
    expect(rows[0]?.top).toBeGreaterThan(40);
    rows.slice(1).forEach((r, i) => {
      expect(r.top).toBeGreaterThan(rows[i]?.bottom ?? 0);
    });
  });

  it('長い文字は、両端の線の間に収まる', () => {
    const points = routes[1]?.points ?? [];
    expect((points.at(-1)?.x ?? 0) - (points[0]?.x ?? 0)).toBeGreaterThan(400);
    // 自分へのメッセージの文字は、次の参加者の線にかからない
    const right = (routes[2]?.labelCenter?.x ?? 0) + 100;
    expect(right).toBeLessThan((boxes[2]?.x ?? 0) + 40);
  });

  it('SVG に、縦の線と、線の種類を描く', () => {
    const { svg } = toSvg(graph, layout, { fontFamily: 'x', edgeLabels: sizes.edgeLabels });
    expect(svg.match(/<line /g)).toHaveLength(3);
    expect(svg.match(/marker-end/g)).toHaveLength(4);
    expect(svg.match(/fill="none"[^>]*stroke-dasharray/g)).toHaveLength(1);
  });
});

// @verifies SPEC-SEQ-009
describe('UT-SQNUM 番号の丸', () => {
  const { graph, sizes, layout } = layoutOf(
    'autonumber 98',
    'A->>B:',
    'A->>B:',
    'A->>A:',
    'A->>A: 長い文字',
    'B->>A: 文字',
    'A->>B:',
  );
  const starts = graph.edges.map((e) => layout.edges.get(e.id)?.points[0] ?? { x: 0, y: 0 });

  it('続けて送っても、丸どうしと、参加者の箱に重ならない', () => {
    expect(starts[0]?.y).toBeGreaterThanOrEqual(40 + NUMBER_RADIUS);
    starts.slice(1).forEach((p, i) => {
      expect(p.y - (starts[i]?.y ?? 0)).toBeGreaterThan(NUMBER_RADIUS * 2);
    });
  });

  it('SVG に、丸と番号を描き、画像の中に収める', () => {
    const { svg } = toSvg(graph, layout, { fontFamily: 'x', edgeLabels: sizes.edgeLabels });
    expect(svg.match(/<circle /g)).toHaveLength(6);
    expect(svg).toContain('>98<');
    expect(svg).toContain('>103<');
  });

  it('桁が多いほど、文字を小さくする', () => {
    const texts = ['7', '123', '1000.25'].map(numberFont);
    expect(texts).toEqual([...texts].sort((a, b) => b - a));
    expect(new Set(texts).size).toBe(3);
  });
});

// @verifies SPEC-SEQ-010
describe('UT-SQACT 活性の帯', () => {
  const barsOf = (...lines: string[]) => {
    const drawn = layoutOf(...lines);
    const routes = drawn.graph.edges.map((e) => drawn.layout.edges.get(e.id)?.points ?? []);
    const lines_ = drawn.layout.sequence?.lifelines.map((l) => l.x) ?? [];
    return { ...drawn, routes, centers: lines_, bars: drawn.layout.sequence?.bars ?? [] };
  };

  it.each([
    [['A->>+B: 1', 'B-->>-A: 2']],
    [['A->>+B: 1', 'B->>+B: 2', 'B-->>-B: 3', 'B-->>-A: 4']],
    [['activate A', 'A->>B: 1', 'deactivate A', 'A->>B: 2']],
    [['A->>+B: 1', 'A->>+B: 2', 'B-->>-A: 3']],
    [['A->>+B: 1', 'loop x', '  B->>+C: 2', '  C-->>-B: 3', 'end', 'B-->>-A: 4']],
    [['A->>+B: 1']],
  ])('%j の帯の数・重なり・持ち主が、本物の Mermaid と同じになる', async (lines) => {
    const { bars, centers, graph } = barsOf(...lines);
    const own = bars.map((b) => {
      const column = centers.findLastIndex((x) => x <= b.x + b.width / 2);
      return [graph.nodes[column]?.id, Math.round((b.x + 5 - (centers[column] ?? 0)) / 5)];
    });
    const { svg } = await mermaidRenderer.render(`sequenceDiagram\n${lines.join('\n')}\n`);
    const real = [...svg.matchAll(/class="activation(\d)"[^>]*data-color-id="color-(\d)"/g)].map(
      (m) => [graph.nodes[Number(m[2])]?.id, Number(m[1])],
    );
    expect(own).toEqual(real);
  });

  it('始めたメッセージの線から、終えたメッセージの線まで伸びる', () => {
    const { bars, routes } = barsOf('A->>B: 0', 'A->>+B: 1', 'B->>B: 2', 'B-->>-A: 3');
    expect(bars).toHaveLength(1);
    expect(bars[0]?.y).toBe(routes[1]?.[0]?.y);
    expect((bars[0]?.y ?? 0) + (bars[0]?.height ?? 0)).toBe(routes[3]?.[0]?.y);
  });

  it('矢印は、帯の縁につながる', () => {
    const { bars, routes, centers } = barsOf(
      'A->>+B: 1',
      'B->>C: 2',
      'C->>B: 3',
      'B->>B: 4',
      'B-->>-A: 5',
      'A->>B: 6',
    );
    const [left, right] = [bars[0]?.x ?? 0, (bars[0]?.x ?? 0) + (bars[0]?.width ?? 0)];
    expect(routes.map((r) => [r[0]?.x, r.at(-1)?.x])).toEqual([
      [centers[0], left],
      [right, centers[2]],
      [centers[2], right],
      [right, right],
      [left, centers[0]],
      [centers[0], centers[1]],
    ]);
  });

  it('すぐに終わる活性も、見える長さにする', () => {
    const { bars } = barsOf('A->>B: 1', 'activate B', 'deactivate B');
    expect(bars[0]?.height).toBeGreaterThanOrEqual(18);
  });

  it('SVG に帯を描く', () => {
    const { graph, layout, sizes, bars } = barsOf('A->>+B: 1', 'B-->>-A: 2');
    const { svg } = toSvg(graph, layout, { fontFamily: 'x', edgeLabels: sizes.edgeLabels });
    expect(svg).toContain(`<rect x="${bars[0]?.x}" y="${bars[0]?.y}" width="10"`);
  });
});
