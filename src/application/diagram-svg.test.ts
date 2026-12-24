import { describe, expect, it } from 'vitest';
import type { FlowEdge, FlowGraph, FlowNode, Frame } from '../domain/graph.ts';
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

function draw(
  nodes: FlowNode[],
  edges: FlowEdge[] = [],
  layout: Partial<GraphLayout> = {},
  frames: Frame[] = [],
  entityWidths = new Map<string, number[]>(),
) {
  const graph: FlowGraph = {
    direction: 'TB',
    nodes,
    edges,
    frames,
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
      frames: new Map(),
      ...layout,
    },
    {
      fontFamily: 'system-ui, "Yu Gothic UI"',
      edgeLabels: new Map(
        edges.filter((e) => e.label).map((e) => [e.id, { width: 300, height: 24 }]),
      ),
      entityWidths,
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
    expect(draw([node('A', 'a', 'cylinder')]).svg).toMatch(/<path d="M501,[^"]* A/);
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
    expect(svg).toMatch(/<path d="M550,540 L550,587"[^>]*stroke-dasharray="4 4"[^>]*marker-end=/);
  });

  // @verifies SPEC-EDIT-017
  it.each([
    ['arrow', 2, false, true],
    ['dotted', 2, true, true],
    ['thick', 4, false, true],
    ['line', 2, false, false],
    ['dottedLine', 2, true, false],
    ['thickLine', 4, false, false],
  ] as const)('%s の線を、太さ・点線・先で描き分ける', (kind, width, dash, head) => {
    const { svg } = draw([node('A'), node('B')], [edge('', kind)]);
    const line = /<path d="M550,540[^>]*>/.exec(svg)?.[0] ?? '';
    expect(line).toContain(`stroke-width="${width}"`);
    expect(line.includes('stroke-dasharray')).toBe(dash);
    expect(line.includes('marker-end')).toBe(head);
  });

  // @verifies SPEC-SEQ-015
  it.each([
    ['arrow', false, 'arrow'],
    ['cross', false, 'cross'],
    ['dottedCross', true, 'cross'],
    ['open', false, 'open'],
    ['dottedOpen', true, 'open'],
  ] as const)('%s のメッセージの先を描き分ける', (kind, dash, head) => {
    const { svg } = draw([node('A'), node('B')], [edge('', kind)]);
    const line = /<path d="M550,540[^>]*>/.exec(svg)?.[0] ?? '';
    expect(line.includes('stroke-dasharray')).toBe(dash);
    expect(line).toContain(`marker-end="url(#${head})"`);
    expect(svg).toContain(`<marker id="${head}"`);
  });

  it('枠と題を、ノードより後ろに描き、はみ出さないようにする', () => {
    const frame = (id: string, kind: Frame['kind'], title: string): Frame => ({
      id,
      kind,
      title,
      parent: null,
      nodeIds: [],
      direction: null,
    });
    const place = {
      ...{ x: 450, y: 460, width: 200, height: 100 },
      title: { x: 520, y: 465, width: 60, height: 16 },
    };
    const layout = { frames: new Map([['S', place]]) };
    const { svg, width, height } = draw([node('A')], [], layout, [frame('S', 'subgraph', 'a & b')]);
    expect([width, height]).toEqual([200 + 32, 100 + 32]);
    expect(svg.indexOf('a &amp; b')).toBeGreaterThan(0);
    expect(svg.indexOf('a &amp; b')).toBeLessThan(svg.indexOf('>A</tspan>'));
    const state = draw([node('A')], [], layout, [frame('S', 'state', 'O')]).svg;
    expect(state).not.toBe(draw([node('A')], [], layout, [frame('S', 'subgraph', 'O')]).svg);
  });

  it('ノードがなければ、大きさのない図にしない', () => {
    const { width, height } = draw([]);
    expect(Math.min(width, height)).toBeGreaterThan(0);
  });
});

// @verifies SPEC-CLASS-008
describe('UT-CLSVG クラス図の SVG', () => {
  it('箱の中の行・区切り・線の先・多重度を書く', () => {
    const written = '+x() List~int~*';
    const range = { start: 0, end: 0 };
    const look = 'italic' as const;
    const member = { id: 'm', text: '+x() : List<int>', look, written, range, statement: null };
    const classBox = { annotation: 'interface', type: '', attributes: [], methods: [member] };
    const relation = {
      ...({ start: 'none', end: 'extension', dotted: true, startText: '1', endText: '' } as const),
    };
    const { svg } = draw(
      [{ ...node('A', '犬', 'class'), classBox }, node('B')],
      [{ ...edge('', 'dottedLine'), relation }],
      {
        edges: new Map([
          [
            'e',
            {
              points: [
                { x: 550, y: 540 },
                { x: 550, y: 600 },
              ],
              labelCenter: null,
              startLabel: { x: 570, y: 550 },
            },
          ],
        ]),
      },
    );
    for (const part of ['«interface»', '犬', '+x() : List&lt;int&gt;', '>1<'])
      expect(svg).toContain(part);
    expect(svg).toContain('font-style="italic"');
    expect(svg).toContain('stroke-dasharray');
    expect(svg).not.toContain('marker-end');
  });
});

// @verifies SPEC-ER-001 SPEC-ER-002 SPEC-ER-008
describe('UT-ERSVG ER 図の SVG', () => {
  it('エンティティの名前と属性の表、線の両端の数の記号を書く', () => {
    const attributes = [{ type: 'int', name: 'id', keys: 'PK', comment: '<番号>' }];
    const relation = {
      ...({
        start: 'onlyOne',
        end: 'zeroOrMore',
        dotted: false,
        startText: '',
        endText: '',
      } as const),
    };
    const { svg } = draw(
      [{ ...node('A', '客', 'entity'), attributes }, node('B', 'B', 'entity')],
      [{ ...edge('', 'line'), relation }],
      {},
      [],
      new Map([['A', [20, 20, 20, 40]]]),
    );
    for (const part of ['>客<', '>int<', '>id<', '>PK<', '>&lt;番号&gt;<', '>B<'])
      expect(svg).toContain(part);
    // 両端に、記号を 1 つずつ描く
    expect(svg.match(/<path d="[^"]*" fill="#fff"/g)).toHaveLength(2);
    expect(svg).not.toContain('stroke-dasharray');
  });
});
