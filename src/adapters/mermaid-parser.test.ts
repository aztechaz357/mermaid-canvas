import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hasErrors } from '../application/diagram-parser.ts';
import type { Range } from '../domain/graph.ts';
import { mermaidParser } from './mermaid-parser.ts';

function read(source: string) {
  const outcome = mermaidParser.parse(source);
  const text = (range: Range | null | undefined) =>
    range ? source.slice(range.start, range.end) : null;
  const labelText = (id: string) => {
    const place = node(id).labelPlace;
    return place.kind === 'written' ? text(place.range) : null;
  };
  const node = (id: string) => {
    const found = outcome.graph.nodes.find((n) => n.id === id);
    if (!found) throw new Error(`ノード ${id} がない`);
    return found;
  };
  return { ...outcome, text, node, labelText };
}

// @verifies SPEC-VIEW-002
describe('IT-PARSE ノード', () => {
  it.each([
    ['A[開始]', 'rectangle', '開始'],
    ['A(開始)', 'rounded', '開始'],
    ['A{開始}', 'diamond', '開始'],
    ['A((開始))', 'circle', '開始'],
    ['A[(開始)]', 'cylinder', '開始'],
    ['A([開始])', 'other', '開始'],
    ['A', 'rectangle', 'A'],
  ])('%s の形とラベルを読む', (written, shape, label) => {
    const { node } = read(`flowchart TD\n  ${written}\n`);
    expect(node('A')).toMatchObject({ shape, label });
  });

  it('ID・全体・ラベルの、本文中の位置が分かる', () => {
    const { node, text, labelText } = read(
      '---\ntitle: 例\n---\nflowchart TD\n  %% メモ\n  A[開始] --> B\n',
    );
    const a = node('A');
    expect(labelText('A')).toBe('開始');
    expect(text(a.mentions[0]?.range)).toBe('A[開始]');
    expect(text(a.mentions[0]?.idRange)).toBe('A');
    expect(node('B').labelPlace).toEqual({
      kind: 'absent',
      insertAt: node('B').mentions[0]?.idRange.end,
    });
  });

  it('引用符つきのラベルは、範囲に引用符を含み、文字には含まない', () => {
    const { node, labelText } = read('flowchart TD\n  A["x (y)"]\n');
    expect(node('A').label).toBe('x (y)');
    expect(labelText('A')).toBe('"x (y)"');
  });

  it('何度も現れるノードは 1 つにまとめ、後に書いたラベルを使う', () => {
    const { graph, node, text, labelText } = read(
      'flowchart TD\n  A[前] --> B\n  B --> A\n  A[後]\n',
    );
    expect(graph.nodes.map((n) => n.id)).toEqual(['A', 'B']);
    expect(node('A').mentions.map((m) => text(m.range))).toEqual(['A[前]', 'A', 'A[後]']);
    expect(node('A').label).toBe('後');
    expect(labelText('A')).toBe('後');
  });

  it('@{ } の中に書いたラベルは、読めるが書き換えられない', () => {
    const { node } = read('flowchart TD\n  A[前]\n  A@{ label: "後" }\n');
    expect(node('A')).toMatchObject({ label: '後', labelPlace: { kind: 'locked' } });
  });
});

// @verifies SPEC-VIEW-003
describe('IT-PARSE ラベルの文字', () => {
  it.each([
    ['A["a#quot;b"]', 'a"b'],
    ['A["#35;1 #amp; #lt;b#gt;"]', '#1 & <b>'],
    ['A["上\\n下"]', '上\n下'],
    ['A["C:\\New"]', 'C:\\New'],
    ['A["1 行目<br>2 行目<br/>3 行目"]', '1 行目\n2 行目\n3 行目'],
  ])('%s は、図に出る文字 %j として読む', (written, label) => {
    const { node } = read(`flowchart TD\n  ${written}\n`);
    expect(node('A')).toMatchObject({ label, labelPlace: { kind: 'written' } });
  });

  it('矢印のラベルも、図に出る文字として読む', () => {
    const { graph } = read('flowchart TD\n  A -->|"a#quot;<br>b"| B\n');
    expect(graph.edges[0]?.label).toBe('a"\nb');
  });

  it.each([
    ['A["<b>太字</b>"]'],
    ['A["`**太字**`"]'],
    ['A@{ shape: diam }'],
    ['A@{ shape: diam, label: "x" }'],
  ])('%s のラベルは、理由をつけて書き換えを止める', (written) => {
    const { node } = read(`flowchart TD\n  ${written}\n`);
    expect(node('A').labelPlace).toEqual({
      kind: 'locked',
      reason: { en: expect.stringMatching(/./), ja: expect.stringMatching(/./) },
    });
  });
});

// @verifies SPEC-VIEW-002
describe('IT-PARSE 矢印', () => {
  it('つなぐ先・ラベルと、前後の空白を除いた位置を読む', () => {
    const { graph, text } = read('flowchart TD\n  A --> B -->|はい| C\n');
    expect(graph.edges).toMatchObject([
      { from: 'A', to: 'B', label: '', kind: 'arrow' },
      { from: 'B', to: 'C', label: 'はい', kind: 'arrow' },
    ]);
    expect(graph.edges.map((e) => text(e.arrowRange))).toEqual(['-->', '-->|はい|']);
  });

  it('& で書いた矢印と、同じ組の重複した矢印を、別の ID で区別する', () => {
    const { graph } = read('flowchart TD\n  A --> B & C\n  A --> B\n');
    expect(graph.edges.map((e) => `${e.from}>${e.to}`)).toEqual(['A>B', 'A>C', 'A>B']);
    expect(new Set(graph.edges.map((e) => e.id)).size).toBe(3);
  });

  // @verifies SPEC-EDIT-017
  it.each([
    ['---->', 'arrow'],
    ['-- 字 ---', 'line'],
    ['-.->', 'dotted'],
    ['-.-', 'dottedLine'],
    ['==>|字|', 'thick'],
    ['===', 'thickLine'],
    ['--x', 'other'],
    ['<-->', 'other'],
    ['~~~', 'other'],
  ])('%s の種類を読む', (arrow, kind) => {
    const { graph } = read(`flowchart TD\n  A ${arrow} B\n`);
    expect(graph.edges).toMatchObject([{ from: 'A', to: 'B', kind }]);
  });
});

// @verifies SPEC-VIEW-002 SPEC-VIEW-006
describe('IT-PARSE 図の全体', () => {
  it.each([
    ['flowchart TD', 'TB'],
    ['flowchart TB', 'TB'],
    ['flowchart LR', 'LR'],
    ['graph RL', 'RL'],
    ['flowchart BT', 'BT'],
  ])('%s の向きは %s', (header, direction) => {
    expect(read(`${header}\n  A --> B\n`).graph.direction).toBe(direction);
  });

  it('未対応の構文があっても、誤りにせずノードと矢印を読む', () => {
    const { graph, problems } = read(
      [
        'flowchart TD',
        '  A[開始] --> B',
        '  subgraph S [まとまり]',
        '    C --> D',
        '  end',
        '  S --> A',
        '  style A fill:#f9f',
        '  classDef hot fill:red',
        '  class B hot',
        '  click A "https://example.com"',
        '  linkStyle 0 stroke:red',
      ].join('\n'),
    );
    expect(problems).toEqual([]);
    expect(graph.nodes.map((n) => n.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(graph.frames).toEqual([
      {
        id: 'S',
        kind: 'subgraph',
        title: 'まとまり',
        parent: null,
        nodeIds: expect.arrayContaining(['C', 'D']),
        direction: null,
        place: expect.anything(),
      },
    ]);
    expect(graph.edges.map((e) => `${e.from}>${e.to}`)).toEqual(['A>B', 'C>D', 'S>A']);
  });
});

// @verifies SPEC-VIEW-012
describe('IT-PARSE 誤り', () => {
  it('位置と理由を返し、読めた部分の図も返す', () => {
    const source = 'flowchart TD\n  A --> B\n  C[閉じ忘れ\n  D --> E\n';
    const outcome = read(source);
    expect(hasErrors(outcome)).toBe(true);
    expect(outcome.problems[0]?.message).not.toBe('');
    expect(outcome.text(outcome.problems[0]?.range)).toBe('[');
    expect(outcome.graph.nodes.map((n) => n.id)).toEqual(expect.arrayContaining(['A', 'B']));
  });

  it.each(['', 'gitGraph\n  commit\n'])('フローチャートでない本文 %j は誤りになる', (s) => {
    expect(hasErrors(read(s))).toBe(true);
  });

  it('正しい本文には誤りがない', () => {
    expect(hasErrors(read('flowchart TD\n  A --> B\n'))).toBe(false);
  });
});

// @verifies SPEC-VIEW-002
describe('IT-PARSE 位置の性質（Mermaid の更新で意味が変わったら失敗する）', () => {
  const label = fc.string({
    unit: fc.constantFrom(...'あいカ漢字abXY019', '😀'),
    minLength: 1,
    maxLength: 8,
  });
  const line = fc.record({
    from: fc.nat(5),
    to: fc.nat(5),
    label,
    brackets: fc.constantFrom(['[', ']'], ['(', ')'], ['{', '}'], ['["', '"]']),
    indent: fc.constantFrom('', '  ', '\t'),
    eol: fc.constantFrom('\n', '\r\n', '\n%% メモ\n', ';\n'),
  });

  it('どの範囲も、書いたとおりの文字を指す', async () => {
    await fc.assert(
      fc.property(fc.array(line, { minLength: 1, maxLength: 8 }), (lines) => {
        const source = `flowchart TD\n${lines
          .map((l) => `${l.indent}N${l.from}${l.brackets.join(l.label)} --> N${l.to}${l.eol}`)
          .join('')}`;
        const { graph, problems, text, labelText } = read(source);
        expect(problems).toEqual([]);
        expect(graph.edges.map((e) => `${e.from}>${e.to}`)).toEqual(
          lines.map((l) => `N${l.from}>N${l.to}`),
        );
        for (const e of graph.edges) expect(text(e.arrowRange)).toBe('-->');
        for (const n of graph.nodes) {
          for (const m of n.mentions) expect(text(m.idRange)).toBe(n.id);
          const last = lines.findLast((l) => `N${l.from}` === n.id);
          expect(n.label).toBe(last?.label ?? n.id);
          expect(labelText(n.id)?.replaceAll('"', '') ?? null).toBe(last?.label ?? null);
        }
      }),
    );
  });
});

// @verifies SPEC-VIEW-016
describe('IT-SUBGRAPH サブグラフの枠', () => {
  const framesOf = (...lines: string[]) =>
    mermaidParser.parse(['flowchart TD', ...lines].join('\n')).graph.frames;

  it('入れ子は、外側から書かれた順に並べ、題と向きを読む', () => {
    const frames = framesOf(
      'subgraph A["外<br>側"]',
      'subgraph B',
      'direction RL',
      'x --> y',
      'end',
      'z',
      'end',
      'subgraph C [三]',
      'w',
      'end',
    );
    expect(frames.map((f) => [f.id, f.title, f.parent, f.nodeIds.toSorted(), f.direction])).toEqual(
      [
        ['A', '外\n側', null, ['z'], null],
        ['B', 'B', 'A', ['x', 'y'], 'RL'],
        ['C', '三', null, ['w'], null],
      ],
    );
  });

  it('2 つの枠に書かれたノードは、片方だけに入る', () => {
    const frames = framesOf('subgraph A', 'x', 'end', 'subgraph B', 'x', 'y', 'end');
    expect(frames.flatMap((f) => f.nodeIds).sort()).toEqual(['x', 'y']);
  });
});
