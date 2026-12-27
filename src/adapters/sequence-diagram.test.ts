import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hasErrors } from '../application/diagram-parser.ts';
import { isExpectedSequenceEdit } from '../application/sequence-edit-check.ts';
import type { MessageArrow } from '../domain/message-arrow.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import type { MessagePlace } from '../domain/sequence-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';
import { mermaidRenderer } from './mermaid-renderer.ts';

const ARROWS: readonly (readonly [MessageArrow, string])[] = [
  ['arrow', '->>'],
  ['dotted', '-->>'],
  ['line', '->'],
  ['dottedLine', '-->'],
  ['cross', '-x'],
  ['dottedCross', '--x'],
  ['open', '-)'],
  ['dottedOpen', '--)'],
];
const chart = (...lines: string[]) =>
  ['sequenceDiagram', ...lines.map((l) => `  ${l}`), ''].join('\n');
const graphOf = (source: string) => {
  const outcome = mermaidParser.parse(source);
  expect(outcome.problems.filter((p) => p.severity === 'error')).toEqual([]);
  return outcome.graph;
};
/** 画面と同じく、書き換えた本文を読み直し、操作で決まる図と違えば `null`。 */
function attempt(source: string, op: GraphOperation): string | null {
  const before = graphOf(source);
  const plan = planEdit(source, before, op);
  if (!plan.ok) {
    expect(plan.reason.en).not.toBe('');
    return null;
  }
  const result = applyEdits(source, plan.edits);
  const after = mermaidParser.parse(result);
  return !hasErrors(after) && isExpectedSequenceEdit(before, after.graph, op) ? result : null;
}
const rename = (nodeId: string, label: string) => ({ kind: 'renameLabel', nodeId, label }) as const;
const connect = (from: string, to: string) =>
  ({ kind: 'connect', from, to, label: '新; 規' }) as const;
const connectAt = (from: string, to: string, place: MessagePlace) =>
  ({ kind: 'connect', from, to, label: '新', place }) as const;
const removeNode = (...nodeIds: string[]) => ({ kind: 'remove', nodeIds, edgeIds: [] }) as const;
const edgeId = (source: string, index: number) => graphOf(source).edges[index]?.id ?? '';
const removeEdges = (source: string, ...indexes: number[]) =>
  ({ kind: 'remove', nodeIds: [], edgeIds: indexes.map((i) => edgeId(source, i)) }) as const;
const moveEdge = (source: string, index: number, by: -1 | 1) =>
  ({ kind: 'moveMessage', edgeId: edgeId(source, index), by }) as const;
const moveNode = (nodeId: string, to: number) => ({ kind: 'moveParticipant', nodeId, to }) as const;

// @verifies SPEC-SEQ-001 SPEC-SEQ-002
describe('IT-SQREAD シーケンス図を読む', () => {
  it('参加者を現れた順に、メッセージを本文の順に読む', () => {
    const graph = graphOf(
      chart('actor U as 利用者', 'U->>S: 開く', 'S-->>U: 画面<br>を返す', 'S->S: 待つ', 'S-->U:'),
    );
    expect(graph.nodes.map((n) => [n.id, n.label, n.shape])).toEqual([
      ['U', '利用者', 'actor'],
      ['S', 'S', 'rectangle'],
    ]);
    expect(graph.edges.map((e) => [e.from, e.to, e.label, e.kind])).toEqual([
      ['U', 'S', '開く', 'arrow'],
      ['S', 'U', '画面\nを返す', 'dotted'],
      ['S', 'S', '待つ', 'line'],
      ['S', 'U', '', 'dottedLine'],
    ]);
    expect(graph.sequence?.hidden).toEqual([]);
  });

  it('枠の中のメッセージも順に読み、まだ出せないものを挙げる', () => {
    const graph = graphOf(
      chart('A->>+B: 1', 'loop x', '  B<<->>A: 2', 'end', 'Note over A,B: m', 'B-->>-A: 3'),
    );
    expect(graph.edges.map((e) => e.label)).toEqual(['1', '2', '3']);
    expect(graph.sequence?.hidden).toEqual(['arrow']);
  });

  it('誤りは、場所と理由を返す', () => {
    const { problems } = mermaidParser.parse('sequenceDiagram\n  A->>B\n');
    expect(problems[0]).toMatchObject({ severity: 'error', message: expect.stringMatching(/./) });
  });
});

// @verifies SPEC-SEQ-003 SPEC-SEQ-006
describe('IT-SQEDIT 参加者とメッセージを足し、文字を変える', () => {
  it.each([
    ['as の文字を変える', ['participant A as 旧', 'A->>B: x'], ['participant A as 新', 'A->>B: x']],
    ['宣言に as を足す', ['actor A', 'A->>B: x'], ['actor A as 新', 'A->>B: x']],
    [
      '宣言がなければ、はじめに現れた行の次に足す',
      ['B->>A: x', 'A->>B: y'],
      ['B->>A: x', 'participant A as 新', 'A->>B: y'],
    ],
  ])('%s', (_name, before, after) => {
    expect(attempt(chart(...before), rename('A', '新'))).toBe(chart(...after));
  });

  it.each([
    ['変える', 'A->>B: 旧', '新; #1', 'A->>B: 新#59; #35;1'],
    ['足す', 'A->>B:', '新', 'A->>B: 新'],
    ['消す', 'A->>B: 旧', '', 'A->>B:'],
    ['折り返しの指定は残す', 'A->>B: wrap: 旧', '新', 'A->>B: wrap: 新'],
  ])('メッセージの文字を%s', (_name, before, label, after) => {
    const source = chart(before);
    const op = { kind: 'relabelEdge', edgeId: edgeId(source, 0), label } as const;
    expect(attempt(source, op)).toBe(chart(after));
  });

  it('参加者と人を、右端に足す', () => {
    const add = (shape: 'rectangle' | 'actor') =>
      ({ kind: 'addNode', nodeId: 'N1', label: '新', shape }) as const;
    const source = chart('A->>B: x');
    expect(attempt(source, add('rectangle'))).toBe(chart('A->>B: x', 'participant N1 as 新'));
    expect(attempt('sequenceDiagram\n', add('actor'))).toBe(chart('actor N1 as 新'));
  });

  it('メッセージを、最後に足す。自分自身にも送れる', () => {
    const source = chart('A->>B: x', 'loop y', 'end');
    expect(attempt(source, connect('B', 'A'))).toBe(
      chart('A->>B: x', 'loop y', 'end', 'B->>A: 新#59; 規'),
    );
    expect(attempt(chart('participant A'), connect('A', 'A'))).toBe(
      chart('participant A', 'A->>A: 新#59; 規'),
    );
  });

  it.each([
    ['空の名前', rename('A', ' ')],
    ['位置', { kind: 'moveNode', nodeId: 'A', to: { x: 1, y: 1 } } as const],
    ['参加者にない形', { kind: 'addNode', nodeId: 'N1', label: 'x', shape: 'circle' } as const],
    ['本文にない相手', connect('A', 'Z')],
  ])('%s は断る', (_name, op) => {
    expect(attempt(chart('A->>B: x'), op)).toBeNull();
  });
});

// @verifies SPEC-SEQ-006 SPEC-SEQ-022
describe('IT-SQINSERT メッセージを途中に足す', () => {
  const placeOf = (source: string, find: string, side: 'after' | 'into' = 'after') => {
    const graph = graphOf(source);
    const s = graph.sequence?.statements.find((s) =>
      source.slice(s.range.start, s.range.end).startsWith(find),
    );
    return { id: s?.edgeId ?? s?.note?.id ?? s?.key ?? '', side };
  };

  it('はじめのメッセージの前に足す', () => {
    const source = chart('autonumber', 'participant A', 'participant B', '%% メモ', 'A->>B: 1');
    expect(attempt(source, connectAt('B', 'A', 'top'))).toBe(
      chart('autonumber', 'participant A', 'participant B', '%% メモ', 'B->>A: 新', 'A->>B: 1'),
    );
    expect(attempt(chart('participant A'), connectAt('A', 'A', 'top'))).toBe(
      chart('participant A', 'A->>A: 新'),
    );
  });

  it('メッセージとメモのすぐ下に足す', () => {
    const source = chart('A->>B: 1', 'Note over A: m', '%% メモ', 'A->>B: 2');
    expect(attempt(source, connectAt('B', 'A', placeOf(source, 'A->>B: 1')))).toBe(
      chart('A->>B: 1', 'B->>A: 新', 'Note over A: m', '%% メモ', 'A->>B: 2'),
    );
    expect(attempt(source, connectAt('B', 'A', placeOf(source, 'Note')))).toBe(
      chart('A->>B: 1', 'Note over A: m', 'B->>A: 新', '%% メモ', 'A->>B: 2'),
    );
  });

  it('直後に書いた活性の始まりと終わりは、もとのメッセージに付けたままにする', () => {
    const source = chart('A->>B: 1', 'activate B', 'B->>A: 2', 'deactivate B', 'A->>B: 3');
    expect(attempt(source, connectAt('B', 'A', placeOf(source, 'A->>B: 1')))).toBe(
      chart('A->>B: 1', 'activate B', 'B->>A: 新', 'B->>A: 2', 'deactivate B', 'A->>B: 3'),
    );
    expect(attempt(source, connectAt('A', 'B', placeOf(source, 'B->>A: 2')))).toBe(
      chart('A->>B: 1', 'activate B', 'B->>A: 2', 'deactivate B', 'A->>B: 新', 'A->>B: 3'),
    );
  });

  it('枠と区切りの中のはじめと、枠の後に足す', () => {
    const source = chart('alt x', '  A->>B: 1', 'else y', '  A->>B: 2', 'end', 'A->>B: 3');
    expect(attempt(source, connectAt('A', 'B', placeOf(source, 'alt', 'into')))).toBe(
      source.replace('    A->>B: 1', '    A->>B: 新\n    A->>B: 1'),
    );
    expect(attempt(source, connectAt('B', 'A', placeOf(source, 'else', 'into')))).toBe(
      source.replace('    A->>B: 2', '    B->>A: 新\n    A->>B: 2'),
    );
    expect(attempt(source, connectAt('B', 'A', placeOf(source, 'alt')))).toBe(
      source.replace('  A->>B: 3', '  B->>A: 新\n  A->>B: 3'),
    );
    const empty = chart('A->>B: 1', 'loop x', 'end', 'A->>B: 2');
    expect(attempt(empty, connectAt('B', 'A', placeOf(empty, 'loop', 'into')))).toBe(
      chart('A->>B: 1', 'loop x', '  B->>A: 新', 'end', 'A->>B: 2'),
    );
  });

  it('後で現れる参加者へ送るときは、先に宣言して並びを保つ', () => {
    const source = chart('A->>B: 1', 'B->>C: 2', 'C->>D: 3');
    expect(attempt(source, connectAt('A', 'D', placeOf(source, 'A->>B: 1')))).toBe(
      chart('A->>B: 1', 'participant C', 'participant D', 'A->>D: 新', 'B->>C: 2', 'C->>D: 3'),
    );
    expect(attempt(source, connectAt('A', 'C', placeOf(source, 'A->>B: 1')))).toBe(
      chart('A->>B: 1', 'A->>C: 新', 'B->>C: 2', 'C->>D: 3'),
    );
  });

  it('CRLF を保つ', () => {
    const source = chart('A->>B: 1', 'A->>B: 2').replaceAll('\n', '\r\n');
    expect(attempt(source, connectAt('B', 'A', placeOf(source, 'A->>B: 1')))).toBe(
      chart('A->>B: 1', 'B->>A: 新', 'A->>B: 2').replaceAll('\n', '\r\n'),
    );
  });

  it('本文にない場所と、囲みの中の宣言より前は断る', () => {
    const source = chart(
      'A->>B: 1',
      'box x',
      '  participant C',
      '  participant D',
      'end',
      'B->>C: 2',
    );
    expect(attempt(source, connectAt('A', 'B', { id: 'ない', side: 'after' }))).toBeNull();
    expect(attempt(source, connectAt('A', 'D', placeOf(source, 'A->>B: 1')))).toBeNull();
  });
});

// @verifies SPEC-SEQ-024 SPEC-SEQ-006
describe('IT-SQSELF 自分へのメッセージと、活性を足す', () => {
  const place = (source: string, label: string): MessagePlace => ({
    id: graphOf(source).edges.find((e) => e.label === label)?.id ?? 'ない',
    side: 'after',
  });
  const pull = (id: string, from: MessagePlace | null, until: MessagePlace | null) =>
    ({
      ...({ kind: 'connect', from: id, to: id, label: '新', until } as const),
      ...(from ? { place: from } : {}),
    }) as const;
  const refusal = (source: string, op: GraphOperation) => {
    const plan = planEdit(source, graphOf(source), op);
    return plan.ok ? null : plan.reason.ja;
  };

  it('活性の途中なら、重なる活性も足す', () => {
    const source = chart('A->>+I: 1', '%% メモ', 'I-->>-A: 2');
    const at = place(source, '1');
    expect(attempt(source, pull('I', at, at))).toBe(
      chart('A->>+I: 1', 'I->>+I: 新', 'deactivate I', '%% メモ', 'I-->>-A: 2'),
    );
  });

  it('間にあるメッセージ・メモ・枠を、囲むように付ける', () => {
    const source = chart(
      ...['A->>+I: 1', 'I->>B: 2', 'Note over I: m', 'loop x', '  I->>+I: 3', '  I->>-B: 4', 'end'],
      ...['B->>I: 5', 'I-->>-A: 6'],
    ).replaceAll('\n', '\r\n');
    expect(attempt(source, pull('I', place(source, '1'), place(source, '5')))).toBe(
      source
        .replace('  I->>B: 2', '  I->>+I: 新\r\n  I->>B: 2')
        .replace('B->>I: 5\r\n', 'B->>I: 5\r\n  deactivate I\r\n'),
    );
  });

  it('枠の中だけでも足し、字下げをそろえる', () => {
    const source = chart('activate I', 'loop x', '  I->>B: 1', '  I->>B: 2', 'end', 'deactivate I');
    expect(attempt(source, pull('I', place(source, '1'), place(source, '2')))).toBe(
      chart(
        ...['activate I', 'loop x', '  I->>B: 1', '  I->>+I: 新', '  I->>B: 2', '  deactivate I'],
        ...['end', 'deactivate I'],
      ),
    );
  });

  it('活性のない所と、終わりのない活性の中でも、活性を足す', () => {
    const source = chart('A->>+I: 1', 'I-->>-A: 2', 'A->>I: 3', 'I->>A: 4');
    expect(attempt(source, pull('I', place(source, '2'), place(source, '3')))).toBe(
      chart('A->>+I: 1', 'I-->>-A: 2', 'I->>+I: 新', 'A->>I: 3', 'deactivate I', 'I->>A: 4'),
    );
    expect(attempt(source, pull('A', 'top', place(source, '2')))).toBe(
      chart(...['A->>+A: 新', 'A->>+I: 1', 'I-->>-A: 2', 'deactivate A', 'A->>I: 3', 'I->>A: 4']),
    );
    const open = chart('A->>+I: 1', 'I->>A: 2', 'A->>I: 3');
    expect(attempt(open, pull('I', place(open, '1'), place(open, '2')))).toBe(
      chart('A->>+I: 1', 'I->>+I: 新', 'I->>A: 2', 'deactivate I', 'A->>I: 3'),
    );
  });

  it('最後のメッセージより下で離すと、本文の最後で活性を終える', () => {
    const source = chart('A->>I: 1', 'I->>A: 2', '%% メモ');
    expect(attempt(source, pull('I', place(source, '1'), null))).toBe(
      chart('A->>I: 1', 'I->>+I: 新', 'I->>A: 2', 'deactivate I', '%% メモ'),
    );
    const added = chart('A->>I: 1', 'I->>A: 2', 'I->>+I: 新', 'deactivate I', '%% メモ');
    expect(attempt(source, pull('I', null, null))).toBe(added);
    expect(attempt(source, pull('I', place(source, '2'), null))).toBe(added);
    const empty = chart('participant I');
    expect(attempt(empty, pull('I', null, null))).toBe(
      chart('participant I', 'I->>+I: 新', 'deactivate I'),
    );
    const crlf = source.replaceAll('\n', '\r\n');
    expect(attempt(crlf, pull('I', null, null))).toBe(added.replaceAll('\n', '\r\n'));
  });

  it('外側の活性が先に終わる、間で始まった活性が残る、枠の境目をまたぐときは、理由を出して断る', () => {
    const outer = chart('A->>+I: 1', 'I-->>-A: 2', 'A->>I: 3');
    expect(refusal(outer, pull('I', place(outer, '1'), place(outer, '3')))).toContain('活性');
    expect(refusal(outer, pull('I', place(outer, '1'), null))).toContain('活性');
    const inner = chart('A->>+I: 1', 'A->>+I: 2', 'I->>-A: 3', 'I->>-A: 4');
    expect(refusal(inner, pull('I', place(inner, '1'), place(inner, '2')))).toContain('活性');
    const framed = chart('A->>+I: 1', 'loop x', '  I->>A: 2', 'end', 'I-->>-A: 3');
    expect(refusal(framed, pull('I', place(framed, '1'), place(framed, '2')))).toContain('枠');
    const plain = chart('A->>I: 1', 'loop x', '  I->>A: 2', 'end', 'I-->>A: 3');
    expect(refusal(plain, pull('I', place(plain, '1'), place(plain, '2')))).toContain('枠');
    expect(refusal(plain, pull('I', place(plain, '2'), null))).toContain('枠');
    expect(refusal(outer, pull('I', place(outer, '1'), place(outer, 'ない')))).not.toBeNull();
  });
});

// @verifies SPEC-SEQ-004 SPEC-SEQ-006
describe('IT-SQMOVE 順番を変える', () => {
  it('メッセージを、上と下へ 1 つ動かす', () => {
    const source = chart('A->>B: 1', '%% メモ', 'A->>B: 2', 'A->>B: 3');
    expect(attempt(source, moveEdge(source, 1, -1))).toBe(
      chart('A->>B: 2', 'A->>B: 1', '%% メモ', 'A->>B: 3'),
    );
    expect(attempt(source, moveEdge(source, 1, 1))).toBe(
      chart('A->>B: 1', '%% メモ', 'A->>B: 3', 'A->>B: 2'),
    );
  });

  it('参加者の並びが変わるときは、先に宣言を足して保つ', () => {
    const source = chart('A->>B: 1', 'C->>A: 2');
    expect(attempt(source, moveEdge(source, 1, -1))).toBe(
      chart('participant A', 'participant B', 'participant C', 'C->>A: 2', 'A->>B: 1'),
    );
    expect(attempt(source, moveEdge(source, 0, 1))).toBe(
      chart('participant A', 'participant B', 'participant C', 'C->>A: 2', 'A->>B: 1'),
    );
  });

  it('loop などは、まとめて飛び越える', () => {
    const source = chart('A->>B: 1', 'loop x', '  A->>B: 2', 'end');
    expect(attempt(source, moveEdge(source, 0, 1))).toBe(
      chart('loop x', '  A->>B: 2', 'end', 'A->>B: 1'),
    );
  });

  it.each([
    ['先頭より上', chart('A->>B: 1', 'A->>B: 2'), 0, -1],
    ['枠の外', chart('A->>B: 1', 'loop x', '  A->>B: 2', 'end'), 1, -1],
    ['活性の始まりより前', chart('A->>+B: 1', 'B-->>-A: 2'), 1, -1],
  ] as const)('%s へは動かさない', (_name, source, index, by) => {
    expect(attempt(source, moveEdge(source, index, by))).toBeNull();
  });

  it('宣言が並んでいれば、行を入れ替える', () => {
    const source = chart('participant A as 甲', 'actor B', '%% メモ', 'participant C', 'A->>C: x');
    expect(attempt(source, moveNode('C', 0))).toBe(
      chart('participant C', 'participant A as 甲', '%% メモ', 'actor B', 'A->>C: x'),
    );
  });

  it.each([
    [
      ['participant A as 甲', 'actor A as 人', 'participant C'],
      1,
      ['participant C', 'participant A as 甲', 'actor A as 人'],
    ],
    [
      ['participant A as 甲', '%% メモ', 'participant B', 'actor A as 人', 'participant C'],
      2,
      ['participant B', '%% メモ', 'participant C', 'participant A as 甲', 'actor A as 人'],
    ],
    [
      ['participant A as 甲', 'participant C', 'A->>C: x', 'actor A as 人'],
      1,
      ['participant C', 'participant A as 甲', 'A->>C: x', 'actor A as 人'],
    ],
    [
      ['participant A as 甲; actor A as 人; participant C'],
      1,
      ['participant C; participant A as 甲', 'actor A as 人'],
    ],
  ])('同じ参加者の宣言が %j と重なっても、宣言の順を保つ', (lines, to, expected) => {
    for (const eol of ['\n', '\r\n']) {
      const write = (code: readonly string[]) => chart(...code).replaceAll('\n', eol);
      expect(attempt(write(lines), moveNode('A', to))).toBe(write(expected));
    }
  });

  it('間のメッセージで使っている参加者は、先頭でまとめて宣言する', () => {
    const source = chart('participant A as 甲', 'A->>A: x', 'participant B', 'participant C');
    expect(attempt(source, moveNode('A', 2))).toBe(
      chart('participant B', 'participant C', 'participant A as 甲', 'A->>A: x'),
    );
  });

  it('宣言がなければ、先頭に足す。後ろの宣言は先頭に移す', () => {
    const source = chart('%% メモ', 'A->>B: x', 'participant B as 乙');
    expect(attempt(source, moveNode('B', 0))).toBe(
      chart('%% メモ', 'participant B as 乙', 'participant A', 'A->>B: x'),
    );
  });
});

// @verifies SPEC-SEQ-005 SPEC-SEQ-006
describe('IT-SQDELETE 参加者とメッセージを消す', () => {
  it.each([
    [
      '宣言・メッセージ・メモも消す',
      ['participant A as 甲', 'B->>A: 1', 'B->>C: 2', 'Note left of A: m'],
      ['B->>C: 2'],
    ],
    ['ほかに書かれていない相手は残す', ['A->>B: 1', '%% メモ'], ['participant B', '%% メモ']],
    [
      '2 人にかかるメモは、残る人に付ける',
      ['C->>B: 1', 'Note over A,B: m'],
      ['C->>B: 1', 'Note over B: m'],
    ],
  ])('参加者を消す: %s', (_name, before, after) => {
    expect(attempt(chart(...before), removeNode('A'))).toBe(chart(...after));
  });

  it('メッセージを消しても、参加者とその並びは残る', () => {
    const source = chart('A->>B: 1', 'B->>C: 2');
    expect(attempt(source, removeEdges(source, 0))).toBe(
      chart('participant A', 'participant B', 'B->>C: 2'),
    );
    expect(attempt(source, removeEdges(source, 1))).toBe(chart('A->>B: 1', 'participant C'));
  });

  it('活性の始まりだけを消すことはできず、終わりと一緒なら消せる', () => {
    const source = chart('participant A', 'participant B', 'A->>+B: 1', 'B-->>-A: 2');
    expect(attempt(source, removeEdges(source, 0))).toBeNull();
    expect(attempt(source, removeEdges(source, 1))).toBeNull();
    expect(attempt(source, removeEdges(source, 0, 1))).toBe(
      chart('participant A', 'participant B'),
    );
  });
});

// @verifies SPEC-SEQ-006
describe('IT-SQARROW メッセージの矢印の種類', () => {
  const setArrow = (source: string, index: number, arrow: MessageArrow) =>
    attempt(source, { kind: 'setMessageArrow', edgeId: edgeId(source, index), arrow });

  // @verifies SPEC-SEQ-015
  it.each(ARROWS)('%s の矢印 %s を読む', (kind, sign) => {
    const { edges, sequence } = graphOf(chart(`A${sign}+B: x`, `B ${sign}- B: y`));
    expect(edges.map((e) => e.kind)).toEqual([kind, kind]);
    expect(sequence?.hidden).toEqual([]);
  });

  // @verifies SPEC-SEQ-016
  it('活性の + と -、文字、番号、枠、コメントを残して、記号だけを変える', () => {
    const code = (first: string, last: string) =>
      chart(
        'autonumber',
        'alt ある',
        `  A${first}+B: ->> #35;1<br>x`,
        '  %% メモ ->>',
        'else ない',
        `  B  ${last}-  A : `,
        'end',
        'A->>A: 自分',
      ).replaceAll('\n', '\r\n');
    for (const [kind, sign] of ARROWS) {
      expect(setArrow(code('->>', '--)'), 0, kind)).toBe(code(sign, '--)'));
      expect(setArrow(code('->>', '--)'), 1, kind)).toBe(code('->>', sign));
      expect(setArrow(chart('A-xA: 自分'), 0, kind)).toBe(chart(`A${sign}A: 自分`));
    }
  });

  // @verifies SPEC-SEQ-016
  it('図から選べない種類からも変えられ、中央の丸は残す', () => {
    expect(setArrow(chart('A<<-->>B: x'), 0, 'open')).toBe(chart('A-)B: x'));
    expect(setArrow(chart('A-|\\B: x'), 0, 'dotted')).toBe(chart('A-->>B: x'));
    expect(setArrow(chart('A()->>()B: x', 'A->>B: y'), 0, 'cross')).toBe(
      chart('A()-x()B: x', 'A->>B: y'),
    );
    expect(graphOf(chart('A<<->>B: x', 'A->>B: y')).edges.map((e) => e.isOtherArrow)).toEqual([
      true,
      undefined,
    ]);
  });

  // @verifies SPEC-SEQ-016
  it('ないメッセージと、ほかの図種は断る', () => {
    const code = chart('A->>B: x');
    const op = { kind: 'setMessageArrow', edgeId: 'なし', arrow: 'cross' } as const;
    expect(planEdit(code, graphOf(code), op).ok).toBe(false);
    const flow = 'flowchart LR\n  A --> B';
    const { graph } = mermaidParser.parse(flow);
    const edgeIdOfFlow = graph.edges[0]?.id ?? '';
    expect(planEdit(flow, graph, { ...op, edgeId: edgeIdOfFlow }).ok).toBe(false);
  });
});

// @verifies SPEC-SEQ-006
describe('IT-SQANY どんな図でも、操作したところだけが変わる', () => {
  const id = fc.constantFrom('A', 'B', 'C', 'D');
  const label = fc.oneof(
    fc.string({ unit: 'grapheme', maxLength: 8 }),
    fc.string({ unit: fc.constantFrom(...'a;:#&<>"`%$\\n {}()[]*-+|\n'), maxLength: 10 }),
    fc.constantFrom('end', '->>', 'wrap:', 'nowrap: x', 'as', 'a as b', '%%{', '#quot;', '@{a}'),
  );
  const message = (arrows: string[]) =>
    fc
      .tuple(id, fc.constantFrom(...arrows), id, fc.constantFrom('x', '待つ', ''))
      .map(([a, arrow, b, t]) => `${a}${arrow}${b}: ${t}`.trim());
  const simple = message(['->>', '-->>', '->', '-x', '--)', '<<->>', '->>()']);
  const line = fc.oneof(
    { weight: 6, arbitrary: simple },
    fc.tuple(id, fc.constantFrom('', ' as 甲')).map(([a, t]) => `participant ${a}${t}`),
    id.map((a) => `actor ${a} as 人`),
    fc.tuple(id, id).map(([a, b]) => `Note over ${a},${b}: m`),
    id.map((a) => `Note left of ${a}: m`),
    fc.constantFrom('%% コメント', '', 'autonumber', 'title 題'),
    fc.tuple(id, id).map(([a, b]) => `${a}->>+${b}: s\n  ${b}-->>-${a}: e`),
    id.map((a) => `activate ${a}\n  deactivate ${a}`),
    fc.tuple(simple, simple).map(([a, b]) => `alt x\n    ${a}\n  else y\n    ${b}\n  end`),
    simple.map((a) => `loop x\n    ${a}\n  end`),
    simple.map((a) => `par a\n    opt b; ${a}\n    end\n  and c\n  end`),
    simple.map((a) => `rect rgb(1, 2, 3)\n ${a}\n  end`),
    fc
      .constantFrom('', ' 組', ' Aqua', ' red 組')
      .chain((t) =>
        id.map((a) => `box${t}\n    participant ${a}\n    %% コメント\n    participant D\n  end`),
      ),
  );
  const source = fc
    .tuple(fc.array(line, { minLength: 1, maxLength: 8 }), fc.constantFrom('\n', '\r\n'))
    .map(([lines, eol]) => chart(...lines).replaceAll('\n', eol));

  it('書き換えた本文を読み直すと、操作で決まる図と一致する', async () => {
    let accepted = 0;
    let refused = 0;
    await fc.assert(
      fc.property(source, fc.nat(), fc.nat(), fc.nat(19), label, (text, n, m, kind, written) => {
        const before = mermaidParser.parse(text);
        fc.pre(!hasErrors(before));
        const { graph } = before;
        const node = graph.nodes[n % graph.nodes.length];
        const other = graph.nodes[m % graph.nodes.length];
        const edge = graph.edges[n % graph.edges.length];
        if (!node || !other) return;
        const frames = graph.sequence?.statements.filter((s) => s.frame) ?? [];
        const frameId = frames[m % frames.length]?.key;
        const frameOp = (op: 'removeFrame' | 'relabelFrame') =>
          frameId ? ({ kind: op, frameId, label: written } as GraphOperation) : null;
        const places: MessagePlace[] = [
          'top',
          ...(graph.sequence?.statements ?? []).flatMap((s): MessagePlace[] => {
            const id = s.edgeId ?? s.note?.id;
            if (id) return [{ id, side: 'after' }];
            if (!s.key || s.frame?.word === 'box' || s.frame?.word === 'title') return [];
            const into = { id: s.key, side: 'into' } as const;
            return s.kind === 'block' ? [into, { id: s.key, side: 'after' }] : [into];
          }),
        ];
        const ops: (GraphOperation | null)[] = [
          rename(node.id, written),
          { kind: 'addNode', nodeId: 'N1', label: written, shape: 'rectangle' },
          connect(node.id, other.id),
          edge ? { kind: 'relabelEdge', edgeId: edge.id, label: written } : null,
          removeNode(node.id),
          edge ? { kind: 'remove', nodeIds: [], edgeIds: [edge.id] } : null,
          edge ? { kind: 'moveMessage', edgeId: edge.id, by: m % 2 ? 1 : -1 } : null,
          moveNode(node.id, m % graph.nodes.length),
          ...(['alt', 'opt', 'loop'] as const).map((word, i) => ({
            kind: 'wrapMessages' as const,
            edgeIds: graph.edges
              .slice(n % (graph.edges.length + 1))
              .slice(0, (m % 3) + i + 1)
              .map((e) => e.id),
            word,
            title: written,
          })),
          edge ? { kind: 'splitFrame', edgeId: edge.id, title: written } : null,
          frameOp('removeFrame'),
          frameOp('relabelFrame'),
          ...(['start', 'end', null] as const).map((activation) =>
            edge ? ({ kind: 'setActivation', edgeId: edge.id, activation } as const) : null,
          ),
          edge
            ? { kind: 'setMessageArrow', edgeId: edge.id, arrow: ARROWS[m % 8]?.[0] ?? 'arrow' }
            : null,
          connectAt(node.id, other.id, places[(n + m) % places.length] ?? 'top'),
          {
            ...connectAt(node.id, node.id, places[n % places.length] ?? 'top'),
            until: places[(n % places.length) + (m % 3)] ?? null,
          },
        ];
        const op = ops[kind];
        if (!op) return;
        const plan = planEdit(text, graph, op);
        if (!plan.ok) return;
        const result = applyEdits(text, plan.edits);
        const after = mermaidParser.parse(result);
        if (hasErrors(after) || !isExpectedSequenceEdit(graph, after.graph, op)) {
          refused++;
          // 活性の始まりと終わりの片方だけを動かす操作は、読み直した後で断る。`()` の後ろに活性は書けない
          // 矢印の種類の変更（17）は、断ることがない
          if (/activate|[+]|\(\)/.test(text) && kind >= 4 && kind < 17) return;
          throw new Error(`${JSON.stringify(op)}\n${text}\n=>\n${result}`);
        }
        accepted++;
        expect(result.match(/%% コメント/g)).toEqual(text.match(/%% コメント/g));
        expect(result.replaceAll('\r\n', '').includes('\n')).toBe(
          text.replaceAll('\r\n', '').includes('\n'),
        );
      }),
      { numRuns: 2000 },
    );
    expect(refused / accepted).toBeLessThan(0.2);
  });
});

// @verifies SPEC-SEQ-009
describe('IT-SQNUM メッセージの番号', () => {
  const numbers = (source: string) => graphOf(source).edges.map((e) => e.number ?? '');

  it.each([
    [
      ['A->>B: 1', 'B->>A: 2'],
      ['', ''],
    ],
    [
      ['autonumber', 'A->>B: 1', 'loop x', '  B->>B: 2', 'end', 'B->>A: 3'],
      ['1', '2', '3'],
    ],
    [
      ['autonumber 10 5', 'A->>B: 1', 'B->>A: 2'],
      ['10', '15'],
    ],
    [
      ['autonumber 1.5 0.1', 'A->>B: 1', 'B->>A: 2'],
      ['1.5', '1.6'],
    ],
    [
      [
        'A->>B: 1',
        'autonumber',
        'B->>A: 2',
        'autonumber off',
        'A->>B: 3',
        'autonumber',
        'A->>B: 4',
      ],
      ['', '2', '', '4'],
    ],
    [
      ['autonumber 10 5', 'A->>B: 1', 'autonumber 3', 'A->>B: 2', 'A->>B: 3'],
      ['10', '3', '4'],
    ],
  ])('%j の番号が、本物の Mermaid と同じになる', async (lines, expected) => {
    const source = chart(...lines);
    expect(numbers(source)).toEqual(expected);
    const { svg } = await mermaidRenderer.render(source);
    const drawn = [...svg.matchAll(/class="sequenceNumber"[^>]*>([^<]*)</g)].map((m) => m[1]);
    expect(drawn).toEqual(expected.filter((n) => n !== ''));
  });

  it('メッセージを消すと、番号を付け直す', () => {
    const source = chart('autonumber', 'A->>B: 1', 'B->>A: 2', 'A->>B: 3');
    expect(numbers(attempt(source, removeEdges(source, 1)) ?? '')).toEqual(['1', '2']);
  });

  it('番号は、まだ出せないものに挙げない', () => {
    expect(graphOf(chart('autonumber', 'A->>B: 1')).sequence?.hidden).toEqual([]);
  });
});

// @verifies SPEC-SEQ-010 SPEC-SEQ-011 SPEC-SEQ-006
describe('IT-SQACT 活性の始まりと終わり', () => {
  const set = (source: string, index: number, activation: 'start' | 'end' | null) =>
    ({ kind: 'setActivation', edgeId: edgeId(source, index), activation }) as const;

  it.each([
    ['始まりを付ける', ['A->>B: 1'], 0, 'start', ['A->>+B: 1']],
    ['終わりを付ける', ['A->>+B: 1', 'B-->>A: 2'], 1, 'end', ['A->>+B: 1', 'B-->>-A: 2']],
    ['始まりを外す', ['A->>+B: 1'], 0, null, ['A->>B: 1']],
    [
      '始まりを外すと、組の終わりの行も消す',
      ['A->>+A: 1', 'A->>B: 2', '%% メモ', 'deactivate A', 'B->>A: 3'],
      0,
      null,
      ['A->>A: 1', 'A->>B: 2', '%% メモ', 'B->>A: 3'],
    ],
    [
      '始まりを外すと、組の終わりの - も外す',
      ['A->>+B: 1', 'B-->>-A: 2'],
      0,
      null,
      ['A->>B: 1', 'B-->>A: 2'],
    ],
    [
      '重なった内側だけを外す',
      ['A->>+B: 1', 'B->>+B: 2', 'deactivate B', 'B-->>-A: 3'],
      1,
      null,
      ['A->>+B: 1', 'B->>B: 2', 'B-->>-A: 3'],
    ],
    [
      '重なった外側だけを外す',
      ['A->>+B: 1', 'B->>+B: 2', 'deactivate B', 'B-->>-A: 3'],
      0,
      null,
      ['A->>B: 1', 'B->>+B: 2', 'deactivate B', 'B-->>A: 3'],
    ],
    ['終わりを外す', ['activate B', 'B--)-A: 2'], 0, null, ['activate B', 'B--)A: 2']],
    ['離れた + も外す', ['A ->> + B: 1'], 0, null, ['A ->> B: 1']],
    [
      '終わりを始まりに変える',
      ['activate B', 'B->>-A: 1', 'activate B', 'deactivate B'],
      0,
      'start',
      ['activate B', 'B->>+A: 1', 'activate B', 'deactivate B'],
    ],
    ['同じなら変えない', ['A->>+B: 1'], 0, 'start', ['A->>+B: 1']],
  ] as const)('%s', (_name, lines, index, activation, expected) => {
    const source = chart(...lines);
    expect(attempt(source, set(source, index, activation))).toBe(chart(...expected));
  });

  it.each([
    ['始まっていない活性を終える', ['A->>B: 1'], (s: string) => set(s, 0, 'end')],
    [
      '始まりを、終わりより下へ動かす',
      ['A->>+B: 1', 'B->>-A: 2'],
      (s: string) => moveEdge(s, 0, 1),
    ],
    ['終わりだけを消す', ['A->>+B: 1', 'B->>-A: 2'], (s: string) => removeEdges(s, 1)],
  ])('%s操作は、活性のことだと分かる理由で断る', (_name, lines, operation) => {
    const source = chart(...lines);
    const plan = planEdit(source, graphOf(source), operation(source));
    expect(plan).toMatchObject({ ok: false, reason: { ja: expect.stringContaining('活性') } });
  });

  it('始まりと終わりの間を動かしても、活性は変わらない', () => {
    const source = chart('A->>+B: 1', 'B->>B: 2', 'B-->>-A: 3', 'A->>B: 4');
    expect(attempt(source, moveEdge(source, 3, -1))).toBe(
      chart('A->>+B: 1', 'B->>B: 2', 'A->>B: 4', 'B-->>-A: 3'),
    );
  });

  it('終わりのない活性だけを、出せないものとして知らせる', () => {
    expect(graphOf(chart('A->>+B: 1', 'B-->>-A: 2')).sequence?.hidden).toEqual([]);
    expect(graphOf(chart('activate A', 'A->>B: 1')).sequence?.hidden).toEqual(['activation']);
  });
});

// @verifies SPEC-SEQ-012
describe('IT-SQFRAME 枠を読む', () => {
  const framesOf = (source: string) =>
    (graphOf(source).sequence?.statements ?? []).flatMap((s) =>
      s.frame ? [[s.frame.word, s.frame.title]] : [],
    );

  it('枠と区切りの種類と文字を、入れ子も含めて順に読む', () => {
    const source = chart(
      'alt 在庫 #35; あり; %% メモ',
      '  A->>B: 1',
      'else',
      '  loop  毎日  ',
      '    B->>B: 2',
      '  end',
      'end',
      'rect rgb(200, 220, 255)',
      '  A->>B: 3',
      'end',
    );
    expect(framesOf(source)).toEqual([
      ['alt', '在庫 # あり'],
      ['else', ''],
      ['loop', '毎日'],
      ['rect', 'rgb(200, 220, 255)'],
    ]);
  });

  it('枠は、まだ出せないものに挙げない', () => {
    expect(graphOf(chart('opt x', 'A->>B: 1', 'end')).sequence?.hidden).toEqual([]);
  });
});

// @verifies SPEC-SEQ-013 SPEC-SEQ-006
describe('IT-SQWRAP 枠で囲み、区切り、外す', () => {
  const all = (source: string, ...indexes: number[]) => indexes.map((i) => edgeId(source, i));
  const wrap = (source: string, word: 'alt' | 'opt' | 'loop', ...indexes: number[]) =>
    ({ kind: 'wrapMessages', edgeIds: all(source, ...indexes), word, title: '条件' }) as const;
  const keyOf = (source: string, index: number) =>
    graphOf(source).sequence?.statements.filter((s) => s.frame)[index]?.key ?? '';

  it.each([
    ['1 つを囲む', ['A->>B: 1', 'B->>A: 2'], [1], ['A->>B: 1', 'loop 条件', '  B->>A: 2', 'end']],
    [
      '間のメモも一緒に囲む',
      ['A->>B: 1', 'Note over A: m', 'B->>A: 2'],
      [0, 1],
      ['loop 条件', '  A->>B: 1', '  Note over A: m', '  B->>A: 2', 'end'],
    ],
    [
      '枠の中で囲む',
      ['alt x', '  A->>B: 1', '  B->>A: 2', 'end'],
      [0],
      ['alt x', '  loop 条件', '    A->>B: 1', '  end', '  B->>A: 2', 'end'],
    ],
    [
      '枠ごと囲む',
      ['opt x', '  A->>B: 1', 'end', 'B->>A: 2'],
      [0, 1],
      ['loop 条件', '  opt x', '    A->>B: 1', '  end', '  B->>A: 2', 'end'],
    ],
  ])('%s', (_name, lines, indexes, expected) => {
    const source = chart(...lines);
    expect(attempt(source, wrap(source, 'loop', ...indexes))).toBe(chart(...expected));
  });

  it('離れたメッセージは、囲めない理由を返す', () => {
    const source = chart('A->>B: 1', 'B->>A: 2', 'A->>B: 3');
    const plan = planEdit(source, graphOf(source), wrap(source, 'alt', 0, 2));
    expect(plan).toMatchObject({ ok: false, reason: { ja: expect.stringContaining('続いた') } });
  });

  it.each([
    ['alt', 'else'],
    ['par', 'and'],
    ['critical', 'option'],
  ])('%s の中のメッセージの前に、%s の区切りを入れる', (word, divider) => {
    const source = chart(`${word} x`, '  A->>B: 1', '  B->>A: 2', 'end');
    const op = { kind: 'splitFrame', edgeId: edgeId(source, 1), title: '条件' } as const;
    expect(attempt(source, op)).toBe(
      chart(`${word} x`, '  A->>B: 1', `${divider} 条件`, '  B->>A: 2', 'end'),
    );
  });

  it('loop の中は区切れない', () => {
    const source = chart('loop x', '  A->>B: 1', 'end');
    expect(
      attempt(source, { kind: 'splitFrame', edgeId: edgeId(source, 0), title: 'y' }),
    ).toBeNull();
  });

  it('枠を外すと、区切りもなくなり、中身は順に残る', () => {
    const source = chart(
      'alt x',
      '  A->>B: 1',
      'else y',
      '  %% メモ',
      '  B->>A: 2',
      'end',
      'A->>B: 3',
    );
    expect(attempt(source, { kind: 'removeFrame', frameId: keyOf(source, 0) })).toBe(
      chart('A->>B: 1', '%% メモ', 'B->>A: 2', 'A->>B: 3'),
    );
  });

  it('区切りだけを外す', () => {
    const source = chart('alt x', '  A->>B: 1', 'else y', '  B->>A: 2', 'end');
    expect(attempt(source, { kind: 'removeFrame', frameId: keyOf(source, 1) })).toBe(
      chart('alt x', '  A->>B: 1', '  B->>A: 2', 'end'),
    );
  });

  it.each([
    ['変える', 'loop 旧', '新; 規', 'loop 新#59; 規'],
    ['足す', 'loop', '新', 'loop 新'],
    ['消す', 'loop 旧', '', 'loop'],
  ])('枠の文字を%s', (_name, before, label, expected) => {
    const source = chart(before, '  A->>B: 1', 'end');
    expect(attempt(source, { kind: 'relabelFrame', frameId: keyOf(source, 0), label })).toBe(
      chart(expected, '  A->>B: 1', 'end'),
    );
  });
});
