import { describe, expect, it } from 'vitest';
import type { FlowEdge, FlowGraph, FlowNode } from '../domain/graph.ts';
import { toSvg } from './diagram-svg.ts';
import type { Box, GraphLayout } from './layout-engine.ts';

const at = { start: 0, end: 0 };
const node = (id: string, label = id, shape: FlowNode['shape'] = 'rectangle'): FlowNode => ({
  id,
  label,
  shape,
  labelPlace: { kind: 'absent', insertAt: 0 },
  position: { value: null, blocks: [], mixed: false },
  mentions: [],
});
const edge = (label = '', kind: FlowEdge['kind'] = 'arrow'): FlowEdge => ({
  id: 'e',
  from: 'A',
  to: 'B',
  label,
  kind,
  labelPlace: { kind: 'absent', insertAt: 0 },
  arrowRange: at,
});
const box = (x: number, y: number): Box => ({ x, y, width: 100, height: 40 });

function draw(nodes: FlowNode[], edges: FlowEdge[] = [], layout: Partial<GraphLayout> = {}) {
  const graph: FlowGraph = {
    direction: 'TB',
    nodes,
    edges,
    subgraphIds: [],
    statements: [],
    lastStatement: null,
    header: at,
  };
  return toSvg(
    graph,
    {
      nodes: new Map(nodes.map((n, i) => [n.id, box(500, 500 + i * 100)])),
      edges: new Map(
        edges.map((e) => [
          e.id,
          {
            points: [
              { x: 550, y: 540 },
              { x: 550, y: 600 },
            ],
            labelCenter: e.label ? { x: 550, y: 570 } : null,
          },
        ]),
      ),
      ...layout,
    },
    {
      fontFamily: 'system-ui, "Yu Gothic UI"',
      edgeLabels: new Map(
        edges.filter((e) => e.label).map((e) => [e.id, { width: 300, height: 24 }]),
      ),
    },
  );
}

// @verifies SPEC-EXPORT-001
describe('UT-SVG 見たままの SVG', () => {
  it('図がちょうど収まる大きさに、余白を付ける', () => {
    const { svg, width, height } = draw([node('A'), node('B')]);
    expect([width, height]).toEqual([100 + 32, 140 + 32]);
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    expect(svg).toContain('width="132" height="172" viewBox="484 484 132 172"');
  });

  it('はみ出した線と文字も収める', () => {
    expect(draw([node('A'), node('B')], [edge('長い文字')]).width).toBe(300 + 32);
    const points = [
      { x: 550, y: 540 },
      { x: 400, y: 570 },
      { x: 550, y: 600 },
    ];
    const edges = new Map([['e', { points, labelCenter: null }]]);
    expect(draw([node('A'), node('B')], [edge()], { edges }).width).toBe(200 + 32);
  });

  it('端数のある位置でも、欠けない整数の大きさにする', () => {
    const nodes = new Map([['A', { x: 0.4, y: 0.4, width: 100.3, height: 40 }]]);
    const { svg, width, height } = draw([node('A')], [], { nodes });
    expect([width, height]).toEqual([133, 73]);
    expect(svg).toContain('viewBox="-16 -16 133 73"');
  });

  it('形ごとに描き分ける', () => {
    expect(draw([node('A', 'a', 'rectangle')]).svg).not.toContain('rx=');
    expect(draw([node('A', 'a', 'rounded')]).svg).toContain('rx=');
    expect(draw([node('A', 'a', 'diamond')]).svg).toContain('<polygon points="550,500 600,520');
    expect(draw([node('A', 'a', 'circle')]).svg).toContain('<ellipse cx="550" cy="520"');
    expect(draw([node('A', 'a', 'cylinder')]).svg).toMatch(/<path d="M500.75,[^"]* A/);
    expect(draw([node('A', 'a', 'other')]).svg).toContain('stroke-dasharray');
  });

  it('記号を、壊れない形で書く', () => {
    const { svg } = draw([node('A', '<b> & "c"'), node('B')], [edge('x < y')]);
    expect(svg).toContain('&lt;b&gt; &amp; "c"');
    expect(svg).toContain('x &lt; y');
    expect(svg).toContain('font-family="system-ui, &quot;Yu Gothic UI&quot;"');
  });

  it('XML に書けない文字を除く', () => {
    const { svg } = draw([node('A', `a\u0000\u0008b\uD800c\uFFFE😀`)]);
    expect(svg).toMatch(/>ab\uFFFD?c😀</);
  });

  it('改行を、行に分けて書く', () => {
    const { svg } = draw([node('A', '一\n二'), node('B')], [edge('三\n四')]);
    for (const line of ['一', '二', '三', '四']) expect(svg).toContain(`>${line}</tspan>`);
  });

  it('矢印の先と、点線を付ける', () => {
    const { svg } = draw([node('A'), node('B')], [edge('', 'other')]);
    expect(svg).toContain('<marker id=');
    expect(svg).toMatch(/<path d="M550,540 L550,600"[^>]*stroke-dasharray="4 4"[^>]*marker-end=/);
  });

  it('ノードがなければ、大きさのない図にしない', () => {
    const { width, height } = draw([]);
    expect(Math.min(width, height)).toBeGreaterThan(0);
  });
});
