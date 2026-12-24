import { parseFlowchart } from '@mermaid-js/diagram-flowchart/language';
import * as fc from 'fast-check';

const name = fc.constantFrom('A', 'B', 'C', 'D', 'E');
const mention = fc
  .tuple(name, fc.constantFrom('', '', '', '[x]', '{y}', '([z/])', '(("`m`"))', ':::hot'))
  .map(([id, rest]) => id + rest);
const group = fc.array(mention, { minLength: 1, maxLength: 3 }).map((m) => m.join(' & '));
const link = fc.constantFrom(' --> ', ' -->|字| ', ' -- 字 --> ', '-.->', ' ==> ');
const chain = fc
  .tuple(group, fc.array(fc.tuple(link, group), { maxLength: 3 }))
  .map(([first, rest]) => first + rest.flat().join(''));
const statement = fc.oneof(
  { weight: 5, arbitrary: chain },
  { weight: 1, arbitrary: fc.tuple(chain, chain).map((c) => c.join('; ')) },
  { weight: 1, arbitrary: name.map((n) => `${n}@{ x: 5, y: 6 }`) },
  { weight: 1, arbitrary: fc.tuple(name, name).map(([a, b]) => `class ${a},${b} hot`) },
  { weight: 1, arbitrary: name.map((n) => `style ${n} fill:#f9f`) },
  { weight: 1, arbitrary: name.map((n) => `click ${n} "https://example.com"`) },
  {
    weight: 1,
    arbitrary: fc.tuple(chain, chain).map(([a, b]) => `subgraph S\n    ${a}\n    ${b}\n  end`),
  },
  { weight: 1, arbitrary: fc.constant('%% A --> B') },
);
/** でたらめなフローチャート。`frames` は、サブグラフの数の上限 */
export const flowcharts = (frames: number) =>
  fc
    .record({
      body: fc.array(statement, { minLength: 1, maxLength: 5 }),
      eol: fc.constantFrom('\n', '\r\n'),
      styled: fc.array(fc.nat(), { maxLength: 3 }),
    })
    .map(({ body, eol, styled }) => {
      let seen = 0;
      const lines = body.flatMap((s) => {
        if (!s.startsWith('subgraph')) return [s];
        seen++;
        return seen > frames ? [] : [s.replace('subgraph S', `subgraph S${seen}`)];
      });
      const source = ['flowchart TD', ...lines.map((s) => `  ${s}`), ''].join('\n');
      const count = parseFlowchart(source).model.edges.length;
      const styles = count
        ? styled.map((n) => `  linkStyle ${n % count} stroke:#00${n % 10}\n`)
        : [];
      return (source + styles.join('')).replaceAll('\n', eol);
    });

/** 図のモデルに入っていないものも含めた、Mermaid から見た中身。 */
export function facts(source: string) {
  const { model } = parseFlowchart(source);
  return {
    edges: model.edges.map((e) => [e.start, e.end, e.text, e.stroke, e.style]),
    types: model.edges.map((e) => e.type),
    vertices: model.vertices.map((v) => [v.id, v.text, v.type, v.classes, v.styles, v.pin]),
    members: model.subgraphs.map((s) => [s.id, [...s.nodes].sort()] as const),
  };
}
export const sorted = (rows: readonly unknown[]) => rows.map((r) => JSON.stringify(r)).sort();
