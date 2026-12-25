import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hasErrors } from '../application/diagram-parser.ts';
import { toSvg } from '../application/diagram-svg.ts';
import { unsupportedNotes } from '../application/diagram-view.ts';
import { isExpectedEdit } from '../application/edit-check.ts';
import type { Paint } from '../domain/graph.ts';
import { mermaidLayout } from './mermaid-layout.ts';
import { mermaidParser } from './mermaid-parser.ts';
import { mermaidRenderer } from './mermaid-renderer.ts';

const chart = (...lines: string[]) => ['flowchart TD', ...lines].join('\n  ').concat('\n');
const graphOf = (source: string) => {
  const outcome = mermaidParser.parse(source);
  expect(hasErrors(outcome)).toBe(false);
  return outcome.graph;
};
/** ノードと枠の色。色のないものは空 */
const paints = (source: string): Record<string, Paint> => {
  const { nodes, frames } = graphOf(source);
  return Object.fromEntries([...nodes, ...frames].map(({ id, paint = {} }) => [id, paint]));
};
const notes = (source: string) => unsupportedNotes(graphOf(source)).map(({ ja }) => ja);

/** 本物の Mermaid が描いた色。テーマの色のままなら、持たない。枠の色は、順番で決まる色を除く */
async function drawn(source: string): Promise<Record<string, Paint>> {
  const { svg } = await mermaidRenderer.render(source);
  const groups = svg.matchAll(
    /<g class="(?:node|cluster)[^"]*" data-id="([^"]+)"[^>]*>(.*?)<\/g>/g,
  );
  const plain = await mermaidRenderer.render(source.replace(/^ *(?:style|class) .*$/gm, ''));
  return Object.fromEntries(
    [...groups].map(([, id = '', body = '']) => {
      const attribute = (tag: string, name: string) =>
        new RegExp(`<${tag}\\b[^>]*? ${name}="([^"]*)"`).exec(body)?.[1];
      const isTheme = (value: string) =>
        value.startsWith('var(') || (body.includes('cluster-label') && plain.svg.includes(value));
      const found = [
        ['fill', attribute('(?:rect|circle|path|polygon)', 'fill')],
        ['stroke', attribute('(?:rect|circle|path|polygon)', 'stroke')],
        ['color', attribute('text', 'fill')],
      ].filter(([, value]) => value !== undefined && !isTheme(value));
      return [
        id,
        Object.fromEntries(
          found.map(([k, v]) => [k, v?.toLowerCase().replace('none', 'transparent')]),
        ),
      ];
    }),
  );
}

// @verifies SPEC-VIEW-026
describe('IT-COLOR ノードの色を、本文の指定から読む', () => {
  it.each([
    ['style', chart('A', 'style A fill:#abc,stroke:#123456,color:red')],
    ['class', chart('A', 'B', 'classDef x fill:#abc,stroke:#123456,color:red', 'class A,B x')],
    [':::', chart('A[a]:::x --> B', 'classDef x fill:#abc,stroke:#123456,color:red')],
  ])('%s で付けた塗り・線・文字の色を読む', (_name, source) => {
    expect(paints(source).A).toEqual({ fill: '#abc', stroke: '#123456', color: 'red' });
  });

  it('大文字と空白と !important は、Mermaid と同じく読む', () => {
    expect(paints(chart('A', 'style A FILL : RED , Stroke: #ABC !important'))).toEqual({
      A: { fill: 'red', stroke: '#abc', color: '#000000' },
    });
  });

  it('後のクラスが前のクラスより、style がクラスより優先される', () => {
    const source = chart(
      'A:::one',
      'B',
      'C',
      'classDef two fill:blue,color:white',
      'classDef one fill:red,stroke:green',
      'classDef default stroke:pink,color:navy',
      'class A two',
      'class B one',
      'style B fill:yellow',
    );
    expect(paints(source)).toEqual({
      A: { fill: 'blue', stroke: 'green', color: 'white' },
      B: { fill: 'yellow', stroke: 'green', color: 'navy' },
      C: { stroke: 'pink', color: 'navy' },
    });
  });

  it('塗りだけを指定すると、読める文字の色になる', () => {
    const { A, B, C, D } = paints(
      chart(
        'A & B & C & D',
        'style A fill:#000',
        'style B fill:#ffc',
        'style C fill:red',
        'style D fill:none',
      ),
    );
    expect([A?.color, B?.color, C?.color, D?.color]).toEqual([
      '#ffffff',
      undefined,
      '#000000',
      undefined,
    ]);
  });

  it('サブグラフとレーンの枠の色を読む', () => {
    const body = '\n  subgraph S[枠]\n    A\n  end\n  style S fill:#000,stroke:red\n';
    for (const header of ['flowchart TD', 'swimlane-beta'])
      expect(paints(header + body)).toEqual({
        A: {},
        S: { fill: '#000', stroke: 'red', color: '#ffffff' },
      });
  });

  it('色の指定のない図には、何も足さない', () => {
    const { nodes } = graphOf(chart('A --> B', 'classDef x fill:red'));
    for (const node of nodes) expect(node).not.toHaveProperty('paint');
  });
});

// @verifies SPEC-VIEW-026
describe('IT-COLORSAME 本物の Mermaid と同じ色になる', () => {
  it.each([
    [
      '個別とクラスの重なり',
      chart(
        'A[a]:::hot --> B((b))',
        'C{c}:::cold',
        'D[(d)]',
        'classDef default fill:#eee,color:#333',
        'classDef cold fill:blue,stroke:#00f',
        'classDef hot fill:#f00,stroke:#0f0,color:#00f',
        'class A,B cold',
        'class D hot',
        'style B fill:#abc',
        'style D stroke:purple',
        'style D stroke:orange',
      ),
    ],
    [
      '枠のクラスと style と矢印',
      chart(
        ...['subgraph S', '  A', 'end', 'subgraph T', '  B', 'end', 'subgraph U', '  C', 'end'],
        'classDef x fill:#123456,stroke:#654321',
        'class S,T,U x',
        'style S fill:#fedcba',
        'T --> C',
      ),
    ],
  ])('%s', async (_name, source) => {
    expect(paints(source)).toEqual(await drawn(source));
  });

  it('指定の順番と重なりを変えても、同じ色になる', async () => {
    const color = fc.constantFrom(
      'red',
      '#000',
      '#ffc',
      '#00ff0080',
      'none',
      'transparent',
      'nocolor',
      '#12',
    );
    const styles = fc
      .array(fc.tuple(fc.constantFrom('fill', 'stroke', 'color'), color), {
        minLength: 1,
        maxLength: 3,
      })
      .map((list) => list.map((d) => d.join(':')).join(','));
    const id = fc.constantFrom('A', 'B');
    const name = fc.constantFrom('one', 'two', 'missing');
    const line = fc.oneof(
      fc.tuple(id, styles).map(([n, s]) => `style ${n} ${s}`),
      fc.tuple(id, name).map(([n, c]) => `class ${n} ${c}`),
      fc
        .tuple(fc.constantFrom('one', 'two', 'default'), styles)
        .map(([c, s]) => `classDef ${c} ${s}`),
      fc.tuple(id, name).map(([n, c]) => `${n}:::${c}`),
    );
    await fc.assert(
      fc.asyncProperty(fc.array(line, { maxLength: 8 }), async (lines) => {
        const source = chart('A --> B', ...lines);
        expect(paints(source)).toEqual(await drawn(source));
      }),
      { numRuns: 300 },
    );
  });
});

// @verifies SPEC-VIEW-027
describe('IT-COLORNOTE 図に出せない指定は、使わずに知らせる', () => {
  it('色でない値は使わず、その前の指定を残す', () => {
    const source = chart(
      'A',
      'classDef x fill:red,stroke:blue,color:white',
      'class A x',
      'style A fill:nocolor,stroke:currentColor,color:#12',
    );
    expect(paints(source).A).toEqual({ fill: 'red', stroke: 'blue', color: 'white' });
    expect(notes(source)).toEqual([
      '色として使えない指定は、図に出ません: fill:nocolor, stroke:currentColor, color:#12',
    ]);
  });

  it('色のほかの見た目の指定は、名前を 1 回ずつ知らせる', () => {
    const source = chart(
      'A --> B',
      'classDef x fill:red,stroke-width:4px,opacity:0.5',
      'class A,B x',
      'style A stroke-width:2px,background-image:none',
    );
    expect(notes(source)).toEqual([
      '塗り・線・文字の色のほかの指定は、図に出ません: stroke-width, opacity, background-image',
    ]);
  });

  it('線の見た目の指定を知らせる', () => {
    expect(notes(chart('A --> B', 'linkStyle 0 stroke:red'))).toEqual([
      '矢印の色や太さ（linkStyle など）は、図に出ません',
    ]);
  });

  it('使っていないクラスの指定は、知らせない', () => {
    expect(notes(chart('A', 'classDef x opacity:0.5,fill:foo'))).toEqual([]);
  });

  it.each([
    'url(https://example.com/a.png)',
    'u\\72l',
    'var(--x)',
    'javascript:alert',
    'expression(1)',
  ])('外部を指すかもしれない値 %s は、図にも SVG にも入れない', (value) => {
    const source = chart('A[a]', `style A fill:${value}`);
    const { graph, problems } = mermaidParser.parse(source);
    expect(problems.length + unsupportedNotes(graph).length).toBeGreaterThan(0);
    expect(JSON.stringify(graph.nodes)).not.toContain('paint');
    expect(svgOf(source)).not.toContain(value.slice(0, 5));
  });
});

const svgOf = (source: string) => {
  const { graph } = mermaidParser.parse(source);
  const layout = mermaidLayout.layout(graph, {
    nodes: new Map(),
    edgeLabels: new Map(),
    frameTitles: new Map(graph.frames.map((f) => [f.id, { width: 40, height: 20 }])),
  });
  return toSvg(graph, layout, { fontFamily: 'x', edgeLabels: new Map() }).svg;
};

// @verifies SPEC-VIEW-026
describe('IT-COLORSVG 書き出す SVG にも色が出る', () => {
  it.each(['A[a]', 'A(a)', 'A{a}', 'A((a))', 'A[(a)]', 'A([a])'])('%s', (written) => {
    const svg = svgOf(chart(written, 'style A fill:#0a0b0c,stroke:#0d0e0f'));
    expect(svg).toMatch(/fill="#0a0b0c" stroke="#0d0e0f"/);
    expect(svg).toMatch(/<text [^>]*fill="#ffffff"[^>]*><tspan [^>]*>a</);
  });

  it('枠と題にも色が出る', () => {
    const svg = svgOf(chart('subgraph S[題]', '  A', 'end', 'style S fill:#0a0b0c,stroke:#0d0e0f'));
    expect(svg).toMatch(/fill="#0a0b0c" stroke="#0d0e0f"/);
    expect(svg).toMatch(/<text [^>]*fill="#ffffff"[^>]*><tspan [^>]*>題</);
  });
});

// @verifies SPEC-VIEW-026
describe('IT-COLORKEEP 図から変えても、ほかのノードの色を保つ', () => {
  it('ほかのノードの色が変わる書き換えは、見つけて断る', () => {
    const source = chart('A[a] --> B', 'style B fill:red');
    const before = graphOf(source);
    const op = { kind: 'setNodeShape', nodeId: 'A', shape: 'circle' } as const;
    const after = source.replace('A[a]', 'A((a))');
    expect(isExpectedEdit(before, graphOf(after), op)).toBe(true);
    expect(isExpectedEdit(before, graphOf(after.replace('red', 'blue')), op)).toBe(false);
  });
});
