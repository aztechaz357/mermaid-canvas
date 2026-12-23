import { describe, expect, it } from 'vitest';
import { targetsAt } from '../application/code-target.ts';
import { mermaidParser } from './mermaid-parser.ts';

/** `^` の所にカーソルがあるときの、対応する要素と、コードで強調する文字。 */
const at = (marked: string) => {
  const offset = marked.indexOf('^');
  const source = marked.replace('^', '');
  const { graph } = mermaidParser.parse(source);
  const found = targetsAt(source, graph, offset);
  return found && [found.targets.map((t) => `${t.kind} ${t.id}`).join(','), textOf(source, found)];
};
const textOf = (source: string, { range }: { range: { start: number; end: number } }) =>
  source.slice(range.start, range.end);

// @verifies SPEC-VIEW-024
describe('UT-CODETARGET カーソルの位置に対応する要素', () => {
  it('1 行にいくつもあるときは、カーソルのある所で区別する', () => {
    const line = (text: string) => at(`flowchart TD\n${text}\n  C[丙]`);
    expect(line('  A[^甲] -->|x| B[乙]')).toEqual(['node A', 'A[甲]']);
    expect(line('  A[甲] --^>|x| B[乙]')).toEqual(['edge e:A>B', '-->|x|']);
    expect(line('  A[甲] -->|x^| B[乙]')).toEqual(['edge e:A>B', '-->|x|']);
    expect(line('  A[甲] -->|x| B[乙]^')).toEqual(['node B', 'B[乙]']);
    // 境目では、後ろのものにする
    expect(line('  A[甲]^-->B[乙]')).toEqual(['edge e:A>B', '-->']);
    // 字下げや間の空白では、いちばん近いもの
    expect(line('^  A[甲] --> B[乙]')).toEqual(['node A', 'A[甲]']);
    // 同じノードなら、名前を書いていない所でもよい
    expect(line('  A[甲] --> B[乙]\n  B^ --> C')).toEqual(['node B', 'B']);
  });

  it('1 つの矢印の記述が何本も兼ねるなら、すべて返す', () => {
    expect(at('flowchart TD\n  A -^-> B & C')).toEqual(['edge e:A>B,edge e:A>C', '-->']);
  });

  it('コメント・空行・要素のない行では、何も返さない', () => {
    for (const line of ['  %% A^ --> B', '^', '   ^  ', '  direction L^R'])
      expect(at(`flowchart TD\n  A --> B\n${line}\n  B --> C`), line).toBeNull();
    expect(at('flowchart T^D\n  A --> B')).toBeNull();
  });

  it('枠の見出しでは枠、中の行ではその行の要素を返す', () => {
    const inside = 'flowchart TD\n  subgraph S[題]\n    A --> B\n  end\n  S --> C';
    expect(at(inside.replace('題', '題^'))).toEqual(['frame S', 'subgraph S[題]']);
    expect(at(inside.replace('A -->', '^A -->'))).toEqual(['node A', 'A']);
    expect(at(inside.replace('end', 'e^nd'))).toBeNull();
    expect(at(inside.replace('S --> C', '^S --> C'))).toEqual(['frame S', 'S']);
  });

  it('状態遷移図とシーケンス図でも、名前と文を区別する', () => {
    const state = 'stateDiagram-v2\n  [*] --> s1\n  s1 --> s2 : 進む\n  note left of s1 : メモ';
    expect(at(state.replace('[*]', '[^*]'))).toEqual(['node root_start', '[*]']);
    expect(at(state.replace('進む', '進^む'))).toEqual(['edge e:s1>s2', 's1 --> s2 : 進む']);
    expect(at(state.replace('メモ', 'メ^モ'))).toEqual(['note note:1', 'note left of s1 : メモ']);
    const sequence =
      'sequenceDiagram\n  participant B as びー\n  alt 条件\n    A->>B: 送る\n  else 他\n    B->>A: 返す\n  end';
    expect(at(sequence.replace('びー', 'び^ー'))).toEqual(['node B', 'participant B as びー']);
    expect(at(sequence.replace('送る', '送^る'))).toEqual(['edge m:A>B', 'A->>B: 送る']);
    expect(at(sequence.replace('A->>B', '^A->>B'))).toEqual(['node A', 'A']);
    expect(at(sequence.replace('条件', '条^件'))).toEqual(['frame /0', 'alt 条件']);
    expect(at(sequence.replace('他', '他^'))).toEqual(['frame /0/1', 'else 他']);
  });

  it('クラス図と ER 図では、属性の行と箱を区別する', () => {
    const classes = 'classDiagram\n  A <|-- B : r\n  class A {\n    +x int\n\n    %% メモ\n  }';
    expect(at(classes.replace('+x int', '+x ^int'))).toEqual(['member m:A#1', '+x int']);
    expect(at(classes.replace('class A', 'cla^ss A'))?.[0]).toBe('node A');
    expect(at(classes.replace(': r', ': ^r'))).toEqual(['edge e:A>B', 'A <|-- B : r']);
    expect(at(classes.replace('int\n\n', 'int\n^\n'))).toBeNull();
    expect(at(classes.replace('メモ', '^メモ'))).toBeNull();
    const er = 'erDiagram\n  A ||--o{ B : has\n  A {\n    int id PK\n  }';
    expect(at(er.replace('has', 'h^as'))).toEqual(['edge e:A>B', 'A ||--o{ B : has']);
    expect(at(er.replace('int id', 'int ^id'))?.[1]).toBe('int id PK');
    expect(at(er.replace('A {', 'A ^{'))?.[0]).toBe('node A');
  });

  it('ほかの図でも、項目を区別する', () => {
    expect(at('mindmap\n  root((根))\n    枝^')).toEqual(['node n:枝', '枝']);
    expect(at('gantt\n  dateFormat YYYY-MM-DD\n  a :a1, 2024-^01-01, 3d')?.[0]).toBe('node t:a1');
    expect(at('timeline\n  2024 : 公開 : ^別')).toEqual(['node ev:1.2', ': 別']);
    expect(at('timeline\n  20^24 : 公開 : 別')).toEqual(['node per:1', '2024']);
    expect(at('journey\n  section 朝\n    起き^る: 3: 私')?.[0]).toBe('node t:1');
    const block = 'block-beta\n  a["箱"] b\n  block:g["枠"]\n    c\n  end\n  a -- "x" --> b';
    expect(at(block.replace('箱', '^箱'))).toEqual(['node a', 'a["箱"]']);
    expect(at(block.replace('枠', '^枠'))?.[0]).toBe('frame g');
    expect(at(block.replace('    c', '    c^'))).toEqual(['node c', 'c']);
    expect(at(block.replace('--> b', '--> ^b'))).toEqual(['node b', 'b']);
    const c4 =
      'C4Container\n  Person(u, "人")\n  System_Boundary(s, "境界") {\n    Container(c, "名")\n  }\n  Rel(u, c, "使う")';
    expect(at(c4.replace('名', '^名'))).toEqual(['node c', 'Container(c, "名")']);
    expect(at(c4.replace('境界', '^境界'))?.[0]).toBe('frame s');
    expect(at(c4.replace('使う', '^使う'))?.[0]).toBe('edge rel:u->c');
  });
});
