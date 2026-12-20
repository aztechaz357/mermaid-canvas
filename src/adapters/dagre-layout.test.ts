import { describe, expect, it } from 'vitest';
import type { Box, GraphLayout, Point } from '../application/layout-engine.ts';
import { dagreLayout } from './dagre-layout.ts';
import { mermaidParser } from './mermaid-parser.ts';

function layout(source: string) {
  const { graph } = mermaidParser.parse(source);
  const result = dagreLayout.layout(graph, {
    nodes: new Map(graph.nodes.map((n) => [n.id, { width: 100, height: 40 }])),
    edgeLabels: new Map(
      graph.edges.filter((e) => e.label).map((e) => [e.id, { width: 30, height: 20 }]),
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

  it('サブグラフにつないだ矢印は飛ばし、残りを配置する', () => {
    const { result } = layout('flowchart TD\n  subgraph S\n    A --> B\n  end\n  S --> C\n');
    expect([...result.nodes.keys()].sort()).toEqual(['A', 'B', 'C']);
    expect(result.edges.size).toBe(1);
  });

  it('空の図でも失敗しない', () => {
    expect(layout('flowchart TD\n').result.nodes.size).toBe(0);
  });
});
