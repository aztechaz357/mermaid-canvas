import { describe, expect, it } from 'vitest';
import { hasErrors } from '../application/diagram-parser.ts';
import { toSvg } from '../application/diagram-svg.ts';
import { unsupportedNotes } from '../application/diagram-view.ts';
import type { Paint } from '../domain/graph.ts';
import { mermaidLayout } from './mermaid-layout.ts';
import { mermaidParser } from './mermaid-parser.ts';
import { mermaidRenderer } from './mermaid-renderer.ts';

const diagram = (...lines: string[]) => lines.join('\n  ').concat('\n');
const graphOf = (source: string) => {
  const outcome = mermaidParser.parse(source);
  expect(hasErrors(outcome)).toBe(false);
  return outcome.graph;
};
const notes = (source: string) => unsupportedNotes(graphOf(source)).map(({ ja }) => ja);

const svgOf = (source: string) => {
  const graph = graphOf(source);
  const layout = mermaidLayout.layout(graph, {
    nodes: new Map(graph.nodes.map((n) => [n.id, { width: 90, height: 60 }])),
    edgeLabels: new Map(),
    frameTitles: new Map(graph.frames.map((f) => [f.id, { width: 40, height: 20 }])),
  });
  return toSvg(graph, layout, { fontFamily: 'x', edgeLabels: new Map() }).svg;
};

/** 色の付いたノードと枠だけ */
const paints = (source: string): Record<string, Paint> => {
  const { nodes, frames } = graphOf(source);
  return Object.fromEntries(
    [...nodes, ...frames].flatMap(({ id, paint }) =>
      // ER 図の枠は、同じ名前の箱と分けるために、ID の前に subgraph が付く
      paint ? [[id.replace(/^subgraph /, ''), paint]] : [],
    ),
  );
};

/** 本物の Mermaid が描いた色のうち、本文で指定した色と、読みやすくするための白か黒 */
async function drawn(source: string): Promise<Record<string, Paint>> {
  const { svg } = await mermaidRenderer.render(source);
  const written = source.toLowerCase();
  const isGiven = (value: string | undefined) =>
    value !== undefined && (written.includes(value) || value === '#ffffff' || value === '#000000');
  // 要素ごとの、はじめの図形と文字を見る
  const parts = svg.split(/(?=<g [^>]*data-ast=")/).slice(1);
  return Object.fromEntries(
    parts.flatMap((part) => {
      const id = /^<g [^>]*data-id="([^"]*)"/.exec(part)?.[1];
      const isBox = /^<g class="[^"]*(?:node|cluster|boundary)/.test(part);
      const attribute = (tag: string, name: string) =>
        new RegExp(`<${tag}\\b[^>]*? ${name}="([^"]*)"`).exec(part)?.[1]?.toLowerCase();
      const shape = '(?:rect|circle|ellipse|path|polygon)';
      const found = [
        ['fill', attribute(shape, 'fill')],
        ['stroke', attribute(shape, 'stroke')],
        ['color', attribute('text', 'fill')],
      ].filter(([, value]) => isGiven(value));
      return id && isBox && found.length > 0 ? [[id, Object.fromEntries(found)]] : [];
    }),
  );
}

// 色を指定していない、箱がいくつもある図
const PLAIN: readonly (readonly [string, string])[] = [
  [
    'フローチャート',
    diagram('flowchart LR', 'subgraph S', 'A --> B', 'end', 'subgraph T', 'C', 'end'),
  ],
  [
    'スイムレーン図',
    diagram('swimlane LR', 'subgraph S', 'A --> B', 'end', 'subgraph T', 'C', 'end'),
  ],
  ['状態遷移図', diagram('stateDiagram-v2', 'A --> B', 'state S {', 'C', '}', 'B --> [*]')],
  [
    'シーケンス図',
    diagram('sequenceDiagram', 'actor A', 'participant B', 'A->>+B: 1', 'B-->>-A: 2'),
  ],
  [
    'クラス図',
    diagram('classDiagram', 'class A {', '+x', '}', 'namespace N {', 'class B', '}', 'A --> C'),
  ],
  ['ER 図', diagram('erDiagram', 'A ||--o{ B : r', 'C {', 'int id', '}', 'subgraph S', 'D', 'end')],
  ['ブロック図', diagram('block', 'A B', 'block:S', 'C', 'end', 'block:T', 'D', 'end')],
  [
    'ジャーニー',
    diagram('journey', 'title 題', 'section 甲', 'a: 5: X, Y', 'section 乙', 'b: 3: Z'),
  ],
  [
    'タイムライン',
    diagram('timeline', 'title 題', 'section 甲', '2001 : a', 'section 乙', '2002 : b'),
  ],
  ['タイムライン（場面なし）', diagram('timeline', '2001 : a', '2002 : b')],
  ['ユースケース図', diagram('usecase', 'actor A', 'systemBoundary S', 'B', 'end', 'A --> B')],
  [
    '要求図',
    diagram('requirementDiagram', 'requirement A {', 'id: 1', '}', 'element B {', 'type: t', '}'),
  ],
  [
    'C4 コンテナ図',
    diagram(
      'C4Container',
      'Person(A, "a")',
      'Container_Boundary(S, "s") {',
      'Container(B, "b")',
      '}',
    ),
  ],
  ['マインドマップ', diagram('mindmap', 'A', '  B', '  C')],
];
/** 標準の色。箱、枠、C4 の境界、文字と線、顔と飾りの線 */
const STANDARD = new Set([
  ...['#f0f1fe', '#6a6fdc', '#f9f9fb', '#d4d4de', '#f6f9ff', '#46658a', '#fff', '#1f2430'],
  ...['#1f2240', '#a9b0c0', '#24243c', '#ffda70', '#99a0b5', '#8289a4', '#333755'],
]);

// @verifies SPEC-VIEW-052 SPEC-SEQ-014
describe('IT-COLORPLAIN 色を指定していない図は、順番や種類で色を変えない', () => {
  it.each(PLAIN)('%s', (_name, source) => {
    expect(paints(source)).toEqual({});
    const used = svgOf(source).match(/(?<=(?:fill|stroke)=")#[0-9a-f]+/gi) ?? [];
    expect(used.length).toBeGreaterThan(0);
    expect([...new Set(used)].filter((c) => !STANDARD.has(c))).toEqual([]);
  });
});

const DEFAULTS = 'classDef default stroke:#010203';
const HOT = 'classDef hot fill:#0a0b0c,color:#fdfcfb';
const PAINTED: readonly (readonly [string, string, readonly string[]])[] = [
  [
    'クラス図',
    diagram(
      ...['classDiagram', 'class A:::hot', 'class B["b"]', 'class C', 'class D', 'A --> B'],
      ...['style C fill:#123456,stroke:#a1a2a3', 'cssClass "D" hot', DEFAULTS, HOT],
      ...['style D fill:#fedcba'],
    ),
    ['A', 'B', 'C', 'D'],
  ],
  [
    'ER 図',
    diagram(
      ...['erDiagram', 'A:::hot ||--o{ B : r', 'C {', 'int id', '}', 'subgraph S', 'D', 'end'],
      ...['style C fill:#abcdef', 'style S fill:#b1b2b3', 'class D hot', DEFAULTS, HOT],
    ),
    ['A', 'B', 'C', 'D', 'S'],
  ],
  [
    '状態遷移図',
    diagram(
      ...['stateDiagram-v2', 'A:::hot --> B', 'C', 'state S {', 'D', '}', 'state E <<choice>>'],
      ...['style C fill:#123456', 'style S fill:#b1b2b3', 'style E fill:#c1c2c3', HOT],
    ),
    ['A', 'C', 'S', 'E'],
  ],
  [
    '要求図',
    diagram(
      ...['requirementDiagram', 'requirement A:::hot {', 'id: 1', '}'],
      ...['element B {', 'type: t', '}', 'element C {', 'type: t', '}'],
      ...['style C fill:#123456', DEFAULTS, HOT],
    ),
    ['A', 'B', 'C'],
  ],
  [
    'ブロック図',
    diagram(
      ...['block', 'A B C', 'block:S', 'D', 'end', HOT, 'class A hot'],
      ...['style C fill:#a1a2a3,stroke:#010203', 'style S fill:#b1b2b3'],
    ),
    ['A', 'C', 'S'],
  ],
  [
    'ユースケース図',
    diagram(
      ...['usecase', 'actor A', 'B[bb]', 'systemBoundary S', 'D', 'end', 'A --> B'],
      ...['class A hot', 'style B fill:#abcdef', 'style S fill:#b1b2b3', DEFAULTS, HOT],
    ),
    ['A', 'B', 'D', 'S'],
  ],
  [
    'C4 コンテナ図',
    diagram(
      ...['C4Container', 'Container(A, "a")', 'Container(B, "b")', 'Container_Boundary(S, "s") {'],
      ...['Container(D, "d")', '}', 'UpdateElementStyle(A, "#0a0b0c", "red", "#010203")'],
      ...['UpdateElementStyle(S, $bgColor="#b1b2b3")'],
    ),
    ['A', 'S'],
  ],
];

// @verifies SPEC-VIEW-026 SPEC-VIEW-052
describe('IT-COLORKINDS どの図でも、指定した色が本物の Mermaid と同じになる', () => {
  it.each(PAINTED)('%s', async (_name, source, ids) => {
    const read = paints(source);
    expect(Object.keys(read).sort()).toEqual([...ids].sort());
    expect(read).toEqual(await drawn(source));
    const svg = svgOf(source);
    for (const { fill, color } of Object.values(read))
      for (const value of [fill, color]) if (value) expect(svg).toContain(`fill="${value}"`);
  });
});

// @verifies SPEC-VIEW-026
describe('IT-COLORKINDINK どの図でも、濃い塗りの上の文字を読める色にする', () => {
  it.each([
    ['classDiagram', 'class A'],
    ['erDiagram', 'A'],
    ['usecase', 'A'],
  ])('%s', (header, body) => {
    const source = diagram(header, body, 'style A fill:#123456');
    expect(paints(source).A).toEqual({ fill: '#123456', color: '#ffffff' });
    expect(svgOf(source)).toMatch(/<text [^>]*fill="#ffffff"/);
  });
});

// @verifies SPEC-VIEW-027 SPEC-C4-007 SPEC-USECASE-007
describe('IT-COLORKINDNOTE どの図でも、図に出せない見た目の指定を知らせる', () => {
  it.each([
    ['classDiagram', 'class A'],
    ['erDiagram', 'A'],
    ['stateDiagram-v2', 'A'],
    ['requirementDiagram', 'element A {\n}'],
    ['block', 'A'],
    ['usecase', 'A'],
  ])('%s', (header, body) => {
    expect(notes(diagram(header, body, 'style A fill:red'))).toEqual([]);
    expect(notes(diagram(header, body, 'style A fill:red,stroke-width:4px'))).toEqual([
      '塗り・線・文字の色のほかの指定は、図に出ません: stroke-width',
    ]);
  });

  it('C4 の使えない色と、線の色や配置を知らせる', () => {
    const c4 = (...lines: string[]) => notes(diagram('C4Container', 'Container(A, "a")', ...lines));
    expect(c4('UpdateElementStyle(A, $bgColor="red")')).toEqual([]);
    expect(c4('UpdateElementStyle(A, $bgColor="nocolor")')).toEqual([
      '色として使えない指定は、図に出ません: fill:nocolor',
    ]);
    const line = ['Rel(A, A, "x")', 'UpdateRelStyle(A, A, $lineColor="red")'];
    expect(c4(...line)).toEqual(['線の色や配置の指定は反映されません']);
  });
});
