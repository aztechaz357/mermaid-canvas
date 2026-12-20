import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hasErrors } from '../application/diagram-parser.ts';
import { toSvg } from '../application/diagram-svg.ts';
import { isExpectedEdit } from '../application/edit-check.ts';
import type { GraphSizes } from '../application/layout-engine.ts';
import { addedNoteId } from '../application/note-check.ts';
import { wrapLines } from '../application/note-shape.ts';
import { layoutDiagram } from '../application/sequence-layout.ts';
import type { AddNote } from '../domain/note-edit.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidLayout } from './mermaid-layout.ts';
import { mermaidParser } from './mermaid-parser.ts';

const write =
  (header: string) =>
  (...lines: string[]) =>
    [header, ...lines.map((l) => `  ${l}`), ''].join('\n');
const state = write('stateDiagram-v2');
const sequence = write('sequenceDiagram');
const classes = write('classDiagram');
const graphOf = (source: string) => mermaidParser.parse(source).graph;
const notesOf = (source: string) =>
  (graphOf(source).notes ?? []).map((n) => [n.side, n.targets.join(), n.label]);

/** 書き換えた本文。断られたら、その理由 */
function edit(source: string, op: GraphOperation): string {
  const before = graphOf(source);
  const plan = planEdit(source, before, op);
  if (!plan.ok) return plan.reason.ja;
  const result = applyEdits(source, plan.edits);
  const after = mermaidParser.parse(result);
  if (hasErrors(after) || !isExpectedEdit(before, after.graph, op))
    throw new Error(`思った図にならない\n${result}`);
  return result;
}
const add = (targets: string[], after?: string): AddNote => ({
  ...{ kind: 'addNote', targets, label: 'メモ: 1; 2' },
  ...(after === undefined ? {} : { after }),
});
const relabel = (noteId: string, label: string): GraphOperation => ({
  ...{ kind: 'relabelNote', noteId, label },
});
const remove = (noteIds: string[], nodeIds: string[] = []): GraphOperation => ({
  ...{ kind: 'remove', nodeIds, edgeIds: [], noteIds },
});

// @verifies SPEC-NOTE-001
describe('IT-NOTE メモを読み取る', () => {
  it('状態遷移図の、1 行と複数行のメモを読む', () => {
    const source = state(
      'A --> B',
      'note left of A : 一<br>二 #59;',
      'note right of B',
      '  三',
      '    四',
      'end note',
    );
    expect(notesOf(source)).toEqual([
      ['left', 'A', '一\n二 ;'],
      ['right', 'B', '三\n四'],
    ]);
  });

  it('枠の中の状態のメモは、同じ枠に入る', () => {
    const source = state('state S {', '  A', '}', 'note left of A : 中', 'note right of S : 外');
    expect(graphOf(source).notes?.map((n) => n.parent)).toEqual(['S', null]);
  });

  it('シーケンス図のメモを、付いた参加者と一緒に読む', () => {
    const source = sequence(
      'A->>B: 1',
      'Note over A,B: 両方',
      'Note left of A: 左',
      'alt x',
      '  note right of B: wrap: 右',
      'end',
    );
    expect(notesOf(source)).toEqual([
      ['over', 'A,B', '両方'],
      ['left', 'A', '左'],
      ['right', 'B', '右'],
    ]);
  });

  it('クラス図の、クラスへのメモと全体へのメモを読む', () => {
    expect(notesOf(classes('class A~T~', 'note for A "一\\n二"', 'note "全体"'))).toEqual([
      ['left', 'A', '一\n二'],
      ['left', '', '全体'],
    ]);
  });
});

// @verifies SPEC-NOTE-002 SPEC-NOTE-003 SPEC-NOTE-004
describe('IT-NOTEEDIT メモを足し、変え、消す', () => {
  it.each([
    ['状態', state('A --> B'), add(['A']), ['note right of A : メモ#58; 1#59; 2']],
    ['クラス', classes('class A'), add(['A']), ['note for A "メモ: 1; 2"']],
    ['クラス図の全体', classes('class A'), add([]), ['note "メモ: 1; 2"']],
    ['参加者', sequence('A->>B: 1'), add(['A']), ['Note over A: メモ: 1#59; 2']],
  ])('%sに、メモを足す', (_name, source, op, lines) => {
    expect(edit(source, op)).toBe(source + lines.map((l) => `  ${l}\n`).join(''));
  });

  it('枠の中の状態にも、枠にも、メモを足せる', () => {
    const source = state('state S {', '  A', '}');
    for (const id of ['A', 'S']) {
      expect(edit(source, add([id]))).toBe(`${source}  note right of ${id} : メモ#58; 1#59; 2\n`);
    }
  });

  it('メッセージのすぐ下に、両方の参加者にかかるメモを足し、その ID を返す', () => {
    const source = sequence('alt x', '  A->>B: 1', '  B->>A: 2', 'end', 'Note over A: 後');
    const op = add(['A', 'B'], 'm:A>B');
    const result = edit(source, op);
    expect(result).toBe(
      sequence(
        ...['alt x', '  A->>B: 1', '  Note over A,B: メモ: 1#59; 2', '  B->>A: 2', 'end'],
        'Note over A: 後',
      ),
    );
    const [before, after] = [graphOf(source), graphOf(result)];
    const id = addedNoteId(before, after, op);
    expect(after.notes?.find((n) => n.id === id)?.label).toBe('メモ: 1; 2');
  });

  it.each([
    [
      '1 行のメモ',
      state('A', 'note left of A :  前'),
      state('A', 'note left of A :  後<br>a#59;b'),
    ],
    [
      '複数行のメモ',
      state('A', 'note left of A', '    前', '  中', 'end note'),
      state('A', 'note left of A', '    後', '    a#59;b', 'end note'),
    ],
    [
      '空の複数行のメモ',
      state('A', 'note left of A', 'end note'),
      state('A', 'note left of A', '  後', '  a#59;b', 'end note'),
    ],
    ['クラスのメモ', classes('note "前"'), classes('note "後<br>a;b"')],
    [
      'シーケンス図のメモ',
      sequence('Note over A: wrap: 前'),
      sequence('Note over A: wrap: 後<br>a#59;b'),
    ],
    ['シーケンス図の空のメモ', sequence('Note over A:'), sequence('Note over A: 後<br>a#59;b')],
  ])('%sの文字を、書き方を保って変える', (_name, source, expected) => {
    expect(edit(source, relabel('note:1', '後\na;b'))).toBe(expected);
  });

  it('改行コードが CRLF でも、同じように変える', () => {
    const source = state('A', 'note left of A', '  前', 'end note').replaceAll('\n', '\r\n');
    expect(edit(source, relabel('note:1', '甲\n\n乙'))).toBe(
      source.replace('前', '甲<br>\r\n    乙'),
    );
  });

  it('複数行のメモの終わりと読まれる文字も、そのまま出るように書く', () => {
    const source = state('A', 'note left of A', '  前', 'end note');
    expect(edit(source, relabel('note:1', 'x\nend note'))).toContain('#101;nd note\n');
  });

  it('変わっていなければ、書き換えない', () => {
    const source = state('A', 'note left of A', '  前 ', '   後', 'end note');
    expect(edit(source, relabel('note:1', '前\n後'))).toBe(source);
  });

  it('メモだけを消す。メモにしか現れない相手は残す', () => {
    expect(edit(state('A --> B', 'note left of A : 一'), remove(['note:1']))).toBe(
      state('A --> B'),
    );
    expect(edit(state('B', 'note left of A : 一'), remove(['note:1']))).toBe(state('B', 'A'));
    expect(edit(sequence('Note over A,B: 一', 'B->>A: 1'), remove(['note:1']))).toBe(
      sequence('participant A', 'participant B', 'B->>A: 1'),
    );
    const source = classes('class A', 'note for A "一"', 'note "二"');
    expect(edit(source, remove(['note:1']))).toBe(classes('class A', 'note "二"'));
    expect(edit(source, remove(['note:2'], ['A']))).toBe('classDiagram\n');
  });
});

// @verifies SPEC-NOTE-005
describe('IT-NOTENO 安全に書き換えられないメモは、理由を出す', () => {
  it.each([
    [
      'コメントの入った',
      state('A', 'note left of A', '  a', '  %% c', '  b', 'end note'),
      'コメント',
    ],
    ['HTML の入った', classes('note "<b>a</b>"'), 'HTML'],
    ['Markdown の', classes('note "`**a**`"'), 'Markdown'],
  ])('%sメモの文字は変えない', (_name, source, reason) => {
    expect(edit(source, relabel('note:1', 'x'))).toContain(reason);
  });

  it('空の文字、本文にない相手やメモ、フローチャートは断る', () => {
    const source = state('[*] --> A', 'note left of A : a');
    expect(edit(source, relabel('note:1', ' '))).toContain('空にはできません');
    expect(edit(source, relabel('note:9', 'x'))).toContain('本文にありません');
    expect(edit(source, remove(['note:9']))).toContain('本文にありません');
    expect(edit(source, add(['Z']))).toContain('本文にありません');
    expect(edit(source, add(['root_start']))).toContain('メモを付けられません');
    expect(edit('flowchart TD\n  A\n', add(['A']))).toContain('メモを書けません');
  });
});

// @verifies SPEC-NOTE-002 SPEC-NOTE-003 SPEC-NOTE-004 SPEC-NOTE-005
describe('IT-NOTEPBT どんな本文でも、操作したメモだけが変わる', () => {
  const id = fc.constantFrom('A', 'B', 'C');
  const word = fc.constantFrom('字', 'x y', 'a<br>b', '#35;');
  const linesOf = (...line: fc.Arbitrary<string[]>[]) =>
    fc.array(fc.oneof(...line), { minLength: 1, maxLength: 6 }).map((l) => l.flat());
  const two = fc.tuple(id, id, word);
  const source = fc
    .tuple(
      fc.oneof(
        linesOf(
          two.map(([a, b, t]) => [`${a} --> ${b} : ${t}`]),
          two.map(([a, , t]) => [`note left of ${a} : ${t}`]),
          two.map(([a, b, t]) => [`note right of ${a}`, `  ${t}`, `  ${b}`, 'end note']),
          two.map(([a, b, t]) => ['state S {', `  ${a} : ${t}`, `  note left of ${b} : ${t}`, '}']),
        ).map((l) => state(...l)),
        linesOf(
          two.map(([a, b, t]) => [`${a}->>${b}: ${t}`]),
          two.map(([a, b, t]) => [`Note over ${a},${b}: ${t}`]),
          two.map(([a, b, t]) => [
            'loop',
            `  ${a}-->>${b}: ${t}`,
            `  Note left of ${a}: ${t}`,
            'end',
          ]),
        ).map((l) => sequence(...l)),
        linesOf(
          two.map(([a, b]) => [`${a} --> ${b}`]),
          two.map(([a, , t]) => [`note for ${a} "${t}"`]),
          two.map(([a, , t]) => [`class ${a}`, `note "${t}"`]),
          two.map(([a, , t]) => ['namespace P {', `  class ${a}`, `  note for ${a} "${t}"`, '}']),
        ).map((l) => classes(...l)),
      ),
      fc.constantFrom('\n', '\r\n'),
    )
    .map(([s, eol]) => s.replaceAll('\n', eol));
  const label = fc.string({
    unit: fc.constantFrom(
      'あ',
      'a',
      ' ',
      '"',
      ';',
      '}',
      '%%',
      '#',
      ':',
      '`',
      '\n',
      'end note',
      '<',
    ),
    maxLength: 8,
  });

  it('書き換えた本文を読み直すと、操作で決まる図と一致する', async () => {
    let accepted = 0;
    let mismatched = 0;
    await fc.assert(
      fc.property(source, fc.nat(), fc.nat(2), label, (text, n, kind, written) => {
        const before = mermaidParser.parse(text);
        fc.pre(!hasErrors(before));
        const { graph } = before;
        const note = graph.notes?.[n % Math.max(1, graph.notes.length)];
        const node = graph.nodes[n % Math.max(1, graph.nodes.length)];
        const edge = graph.sequence && graph.edges[n % Math.max(1, graph.edges.length)];
        const ops: (GraphOperation | undefined)[] = [
          note && relabel(note.id, written),
          note && remove([note.id]),
          edge
            ? {
                kind: 'addNote',
                targets: [...new Set([edge.from, edge.to])],
                after: edge.id,
                label: written,
              }
            : node && { kind: 'addNote', targets: [node.id], label: written },
        ];
        const op = ops[kind];
        fc.pre(op !== undefined);
        const plan = planEdit(text, graph, op);
        if (!plan.ok) return;
        const after = mermaidParser.parse(applyEdits(text, plan.edits));
        accepted++;
        if (hasErrors(after) || !isExpectedEdit(graph, after.graph, op)) {
          if (op.kind !== 'remove' || !graph.state) throw new Error(JSON.stringify([text, op]));
          mismatched++;
        }
      }),
      { numRuns: 2000 },
    );
    expect(accepted).toBeGreaterThan(800);
    // 一致しないものは画面で断る。ほとんどは、そのまま書き換えられること
    expect(mismatched / accepted).toBeLessThan(0.05);
  });
});

// @verifies SPEC-NOTE-001
describe('UT-NOTEWRAP 長いメモの折り返し', () => {
  const wrap = (text: string) => wrapLines(text, 6, (s) => s.length);

  it.each([
    ['短い', '短い'],
    ['一二三四五六七八', '一二三四五六\n七八'],
    ['ab cd efg', 'ab cd\nefg'],
    ['abcdefgh', 'abcdef\ngh'],
    ['一二三四五六。七', '一二三四五六。\n七'],
    ['改\n\n行', '改\n\n行'],
  ])('%j を %j にする', (written, expected) => {
    expect(wrap(written)).toBe(expected);
  });
});

// @verifies SPEC-NOTE-001 SPEC-NOTE-006
describe('IT-NOTEVIEW メモの置き場所と、書き出し', () => {
  const draw = (source: string) => {
    const graph = graphOf(source);
    const sizes: GraphSizes = {
      nodes: new Map(graph.nodes.map((n) => [n.id, { width: 100, height: 40 }])),
      edgeLabels: new Map(),
      frameTitles: new Map(),
      notes: new Map(
        (graph.notes ?? []).map((n) => [
          n.id,
          { width: n.label.length * 14, height: 20, text: n.label },
        ]),
      ),
    };
    const layout = layoutDiagram(mermaidLayout, graph, sizes);
    const { svg } = toSvg(graph, layout, { fontFamily: 'sans-serif', edgeLabels: new Map() });
    const note = (i: number) => {
      const found = layout.notes?.get(graph.notes?.[i]?.id ?? '');
      if (!found) throw new Error('メモがない');
      return found;
    };
    const node = (id: string) => layout.nodes.get(id) ?? { x: 0, y: 0, width: 0, height: 0 };
    return { layout, svg, note, node };
  };
  const bottom = (b: { y: number; height: number }) => b.y + b.height;
  const middle = (b: { x: number; width: number }) => b.x + b.width / 2;

  it('状態のメモを、書いた側に応じて流れの前か後に置き、点線でつなぐ', () => {
    const { note, node, svg } = draw(state('A', 'note left of A : 前', 'note right of A : 後'));
    const [before, after] = [note(0), note(1)];
    expect(bottom(before.box)).toBeLessThan(node('A').y);
    expect(after.box.y).toBeGreaterThan(bottom(node('A')));
    expect(before.box.height).toBe(50);
    expect(before.line?.points.at(0)?.y).toBeCloseTo(bottom(before.box));
    expect(before.line?.points.at(-1)?.y).toBeCloseTo(node('A').y);
    expect(svg).toContain('#fff5ad');
    expect(svg.match(/stroke-dasharray="5"/g)).toHaveLength(2);
    expect(svg).toContain('>前</tspan>');
  });

  it('全体へのメモは、線でつながない', () => {
    const { note } = draw(classes('class A', 'note for A "一"', 'note "二"'));
    expect([note(0).line === null, note(1).line === null]).toEqual([false, true]);
    expect(note(0).box.height).toBe(32);
  });

  it('シーケンス図のメモを、メッセージの間に、参加者に合わせて置く', () => {
    const long = '長'.repeat(20);
    const { note, node, layout } = draw(
      sequence(
        'A->>B: 1',
        'Note over A,B: 両方',
        `Note right of A: ${long}`,
        `Note left of A: ${long}`,
        `Note over B: ${long}`,
        'B->>C: 2',
      ),
    );
    const boxes = [0, 1, 2, 3].map((i) => note(i).box);
    const lines = [...layout.edges.values()].map((e) => e.points[0]?.y ?? 0);
    const tops = [lines[0] ?? 0, ...boxes.map((b) => b.y), lines[1] ?? 0];
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    boxes.slice(1).forEach((b, i) => {
      expect(b.y).toBeGreaterThan(bottom(boxes[i] ?? b));
    });
    const [both, right, left, over] = boxes;
    if (!both || !right || !left || !over) throw new Error('メモがない');
    const centers = ['A', 'B', 'C'].map((id) => middle(node(id)));
    const [a = 0, b = 0, c = 0] = centers;
    expect(both.x).toBe(a - 25);
    expect(both.x + both.width).toBe(b + 25);
    expect(right.x).toBe(a + 25);
    expect(right.x + right.width).toBeLessThan(b);
    expect(left.x + left.width).toBe(a - 25);
    expect(left.x).toBeGreaterThanOrEqual(0);
    expect(middle(over)).toBe(b);
    expect(over.x).toBeGreaterThan(a);
    expect(over.x + over.width).toBeLessThan(c);
  });

  it('枠の中のメモも、枠に収める', () => {
    const { note, layout } = draw(
      sequence(
        'alt x',
        '  A->>B: 1',
        `  Note left of A: ${'長'.repeat(9)}`,
        '  Note right of B: 右',
        'end',
      ),
    );
    const frame = layout.sequence?.frames[0]?.box;
    if (!frame) throw new Error('枠がない');
    expect(frame.x).toBeGreaterThanOrEqual(0);
    for (const { box } of [note(0), note(1)]) {
      expect(box.x).toBeGreaterThan(frame.x);
      expect(box.x + box.width).toBeLessThan(frame.x + frame.width);
      expect(bottom(box)).toBeLessThan(bottom(frame));
    }
  });
});
