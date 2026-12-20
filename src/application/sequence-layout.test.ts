import { describe, expect, it } from 'vitest';
import { mermaidParser } from '../adapters/mermaid-parser.ts';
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
