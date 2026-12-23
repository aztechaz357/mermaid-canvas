import { describe, expect, it } from 'vitest';
import { codeRanges, type Target } from '../application/code-ranges.ts';
import { mermaidParser } from './mermaid-parser.ts';

/** 選んだものに対応する、本文の文字。 */
const codeOf = (source: string, ...targets: Target[]) => {
  const { graph } = mermaidParser.parse(source);
  return codeRanges(source, graph, targets).map(({ start, end }) => source.slice(start, end));
};
const node = (id: string): Target => ({ kind: 'node', id });
const edge = (id: string): Target => ({ kind: 'edge', id });
const frame = (id: string): Target => ({ kind: 'frame', id });

// @verifies SPEC-VIEW-021 SPEC-VIEW-022
describe('UT-CODERANGE 選んだものに対応する本文の範囲', () => {
  it('フローチャートでは、名前を書いた所、矢印、枠の見出しを返す', () => {
    const source =
      'flowchart TD\n  A --> B & C\n  A[甲] -->|x| B\n  subgraph S[題]\n    D\n  end\n  A@{ x: 1, y: 2 }';
    expect(codeOf(source, node('A'))).toEqual(['A[甲]']);
    expect(codeOf(source, edge('e:A>B#2'))).toEqual(['-->|x|']);
    expect(codeOf(source, frame('S'))).toEqual(['subgraph S[題]']);
    // 名前を書いていなければ、はじめに現れた所
    const [b] = codeRanges(source, mermaidParser.parse(source).graph, [node('B')]);
    expect(b).toEqual({ start: source.indexOf('B'), end: source.indexOf('B') + 1 });
  });

  it('同じ名前でも、ID と出現の順で区別する', () => {
    const source = 'flowchart TD\n  A[同じ] --> B[同じ]\n  A --> B';
    expect(codeOf(source, node('B'))).toEqual(['B[同じ]']);
    const { graph } = mermaidParser.parse(source);
    const [first, second] = ['e:A>B', 'e:A>B#2'].map(
      (id) => codeRanges(source, graph, [edge(id)])[0],
    );
    expect(first?.start).toBe(source.indexOf('-->'));
    expect(second?.start).toBe(source.lastIndexOf('-->'));
  });

  it('いくつも選んだら、最後に選んだものを先頭にして返す', () => {
    const source = 'flowchart TD\n  A[甲] --> B[乙]';
    expect(codeOf(source, node('A'), edge('e:A>B'), node('B'))).toEqual(['B[乙]', '-->', 'A[甲]']);
    expect(codeOf(source, node('ない'))).toEqual([]);
    expect(codeOf(source)).toEqual([]);
  });

  it('状態遷移図とシーケンス図では、文の全体か、枠の見出しを返す', () => {
    const state =
      'stateDiagram-v2\n  [*] --> s1\n  s1 : 待ち\n  s1 --> s2 : 進む\n  state N {\n    x --> y\n  }\n  note left of s1 : メモ';
    expect(codeOf(state, node('s1'))).toEqual(['s1 : 待ち']);
    expect(codeOf(state, edge('e:s1>s2'))).toEqual(['s1 --> s2 : 進む']);
    expect(codeOf(state, frame('N'))).toEqual(['state N {']);
    expect(codeOf(state, { kind: 'note', id: 'note:1' })).toEqual(['note left of s1 : メモ']);
    const sequence =
      'sequenceDiagram\n  A->>B: hi\n  participant B as びー\n  alt x\n    A->>B: a\n  else y\n    B->>A: b\n  end';
    expect(codeOf(sequence, node('A'))).toEqual(['A']);
    expect(codeOf(sequence, node('B'))).toEqual(['participant B as びー']);
    expect(codeOf(sequence, edge('m:A>B#2'))).toEqual(['A->>B: a']);
    expect(codeOf(sequence, frame('/0'), frame('/0/1'))).toEqual(['else y', 'alt x']);
  });

  it('クラス図と ER 図では、中身を書いた文を返し、属性はその行だけを返す', () => {
    const classes = 'classDiagram\n  A <|-- B : r\n  class A {\n    +x int\n  }\n  A : +z';
    expect(codeOf(classes, node('A'))).toEqual(['class A {\n    +x int\n  }']);
    expect(codeOf(classes, node('B'))).toEqual(['B']);
    expect(codeOf(classes, edge('e:A>B'))).toEqual(['A <|-- B : r']);
    const { graph } = mermaidParser.parse(classes);
    const members = graph.nodes.flatMap((n) => n.classBox?.attributes ?? []);
    expect(members.flatMap(({ id }) => codeOf(classes, { kind: 'member', id }))).toEqual([
      '+x int',
      'A : +z',
    ]);
    const er = 'erDiagram\n  A ||--o{ B : has\n  A {\n    int id PK\n  }\n  B["表示"]';
    expect(codeOf(er, node('A'))).toEqual(['A {\n    int id PK\n  }']);
    expect(codeOf(er, node('B'))).toEqual(['B["表示"]']);
    expect(codeOf(er, edge('e:A>B'))).toEqual(['A ||--o{ B : has']);
    const row = mermaidParser.parse(er).graph.nodes[0]?.attributeRows?.[0]?.id ?? '';
    expect(codeOf(er, { kind: 'member', id: row })).toEqual(['int id PK']);
  });

  it('ほかの図でも、項目を書いた所を返す', () => {
    expect(codeOf('mindmap\n  root((根))\n    枝', node('n:root'))).toEqual(['root((根))']);
    const gantt = 'gantt\n  dateFormat YYYY-MM-DD\n  a :a1, 2024-01-01, 3d';
    expect(codeOf(gantt, node('t:a1'))).toEqual(['a :a1, 2024-01-01, 3d']);
    const timeline = 'timeline\n  2024 : 公開 : 別';
    expect(codeOf(timeline, node('per:1'))).toEqual(['2024']);
    expect(codeOf(timeline, node('ev:1.1'))).toEqual([': 公開']);
    const journey = 'journey\n  section 朝\n    起きる: 3: 私';
    expect(codeOf(journey, node('t:1'))).toEqual(['起きる: 3: 私']);
    const block = 'block-beta\n  a["箱"] b\n  block:g["枠"]\n    c\n  end\n  a -- "x" --> b';
    expect(codeOf(block, node('a'))).toEqual(['a["箱"]']);
    expect(codeOf(block, edge('edge:a->b'))).toEqual(['-- "x" -->']);
    expect(codeOf(block, frame('g'))).toEqual(['block:g["枠"]']);
    const c4 =
      'C4Container\n  Person(u, "人")\n  System_Boundary(s, "境界") {\n    Container(c, "名")\n  }\n  Rel(u, c, "使う")';
    expect(codeOf(c4, node('u'))).toEqual(['Person(u, "人")']);
    expect(codeOf(c4, edge('rel:u->c'))).toEqual(['Rel(u, c, "使う")']);
    expect(codeOf(c4, frame('s'))).toEqual(['System_Boundary(s, "境界") {']);
  });
});
