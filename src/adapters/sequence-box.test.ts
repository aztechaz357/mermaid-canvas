import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hasErrors } from '../application/diagram-parser.ts';
import { isExpectedEdit } from '../application/edit-check.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { stepParticipant, TITLE_KEY } from '../domain/sequence-box.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

const chart = (...lines: string[]) => ['sequenceDiagram', ...lines.map((l) => `  ${l}`)].join('\n');
const read = (source: string) => {
  const outcome = mermaidParser.parse(source);
  expect(hasErrors(outcome)).toBe(false);
  return outcome.graph;
};
/** 操作した後の本文。断られたら `断る: 理由` */
function attempt(source: string, op: GraphOperation): string {
  const { graph } = mermaidParser.parse(source);
  const plan = planEdit(source, graph, op);
  if (!plan.ok) return `断る: ${plan.reason.ja}`;
  const after = applyEdits(source, plan.edits);
  const outcome = mermaidParser.parse(after);
  if (hasErrors(outcome)) return `誤り: ${after}`;
  return isExpectedEdit(graph, outcome.graph, op) ? after : `違う図: ${after}`;
}
const box = (source: string, ...nodeIds: string[]) =>
  attempt(source, { kind: 'boxParticipants', nodeIds, title: '社内' });
/** `box` は入る囲みの番号。省けば今の所属のまま、`null` なら囲みの外 */
const move = (source: string, nodeId: string, to: number, box?: number | null) => {
  const boxKey = typeof box === 'number' ? keyOf(source, box) : box;
  return attempt(source, {
    ...{ kind: 'moveParticipant', nodeId, to },
    ...(boxKey === undefined ? {} : { boxKey }),
  });
};
const keyOf = (source: string, index: number) => read(source).sequence?.boxes[index]?.key ?? '';
const relabel = (source: string, frameId: string, label: string) =>
  attempt(source, { kind: 'relabelFrame', frameId, label });
const unwrap = (source: string, frameId: string) =>
  attempt(source, { kind: 'removeFrame', frameId });

// @verifies SPEC-SEQ-017
describe('IT-SQBOXREAD 囲みと題を読む', () => {
  const boxOf = (line: string) => {
    const { sequence } = read(chart(line, '  participant A', 'end', 'A->>B: x'));
    const [first] = sequence?.boxes ?? [];
    const frame = sequence?.statements.find((s) => s.key === first?.key)?.frame;
    return [frame?.title, frame?.color ?? '', first?.members.join(), sequence?.hidden.join()];
  };
  it.each([
    ['box Aqua 社内 部門', '社内 部門', 'Aqua'],
    ['box 社内', '社内', ''],
    ['box', '', ''],
    ['box red', '', 'red'],
    ['box rgb(33,66,99) 名前', '名前', 'rgb(33,66,99)'],
    ['box transparent Aqua', 'Aqua', ''],
    ['box a #35;<br>b', 'a #\nb', ''],
  ])('%s の見出しと色を読む', (line, title, color) => {
    expect(boxOf(line)).toEqual([title, color, 'A', '']);
  });

  it('参加者のいない囲みだけを、出せないものとして知らせる', () => {
    expect(read(chart('box 空', 'end', 'A->>B: x')).sequence?.hidden).toEqual(['box']);
  });

  it('題は、最後に書いたものが出る', () => {
    const { sequence } = read(chart('title 一', 'title: 二 : 三', 'A->>B: x'));
    const title = sequence?.statements.find((s) => s.key === TITLE_KEY);
    expect(title?.frame?.title).toBe('二 : 三');
    expect(sequence?.hidden).toEqual([]);
    // 枠の中に書いた題も出る
    const inner = read(chart('title 一', 'opt x', '  title 二', 'end', 'A->>B: x')).sequence;
    expect(inner?.statements.find((s) => s.key === TITLE_KEY)?.frame?.title).toBe('二');
  });
});

// @verifies SPEC-SEQ-018
describe('IT-SQTITLE 題を足し、変え、消す', () => {
  const body = ['autonumber', 'A->>B: x', '%% メモ'];
  it('はじめの文の前に足す', () => {
    expect(attempt(chart(...body), { kind: 'addTitle', title: '注文; #1' })).toBe(
      chart('title 注文#59; #35;1', ...body),
    );
    expect(attempt('sequenceDiagram\n', { kind: 'addTitle', title: '題' })).toBe(
      'sequenceDiagram\n  title 題\n',
    );
    expect(attempt(chart('title 一', ...body), { kind: 'addTitle', title: '二' })).toBe(
      '断る: 題は、もうあります',
    );
  });

  it('出ている題だけを変え、空にするか消すと、題がすべてなくなる', () => {
    const code = chart('title 一', 'A->>B: x', 'title: 二');
    expect(relabel(code, TITLE_KEY, '三\n四')).toBe(
      chart('title 一', 'A->>B: x', 'title: 三<br>四'),
    );
    expect(relabel(code, TITLE_KEY, ' ')).toBe(chart('A->>B: x'));
    expect(unwrap(code, TITLE_KEY)).toBe(chart('A->>B: x'));
  });
});

// @verifies SPEC-SEQ-019
describe('IT-SQBOX 参加者を囲み、見出しを変え、囲みを外す', () => {
  const rest = ['A->>+B: 1', 'Note over A,C: m', 'B-->>-A: 2'];
  it('続いた宣言は、その場で囲む', () => {
    const code = chart('participant A', '%% メモ', 'actor B as 乙', 'participant C', ...rest);
    expect(box(code, 'B', 'A')).toBe(
      chart(
        'box 社内',
        '  participant A',
        '  %% メモ',
        '  actor B as 乙',
        'end',
        'participant C',
        ...rest,
      ),
    );
    expect(box(code, 'C')).toBe(
      chart(
        'participant A',
        '%% メモ',
        'actor B as 乙',
        'box 社内',
        '  participant C',
        'end',
        ...rest,
      ),
    );
  });

  it('宣言のない参加者は、並びを変えずに、囲みの中で宣言する', () => {
    const code = chart('autonumber', 'A->>B: 1', 'B->>C: 2', 'participant C as 丙', 'C->>D: 3');
    expect(box(code, 'B', 'C')).toBe(
      chart(
        ...['autonumber', 'participant A', 'box 社内', '  participant B', '  participant C as 丙'],
        ...['end', 'A->>B: 1', 'B->>C: 2', 'C->>D: 3'],
      ),
    );
  });

  it('見出しを変え、色の名前と読み違えるときは transparent を付ける', () => {
    const code = (line: string) => chart(line, '  participant A', 'end', 'A->>B: x');
    for (const [before, label, after] of [
      ['box Aqua 社内', '社外', 'box Aqua 社外'],
      ['box Aqua 社内', '', 'box Aqua'],
      ['box red', '赤', 'box red 赤'],
      ['box', '社内', 'box 社内'],
      ['box 社内', 'Red team', 'box transparent Red team'],
      ['box transparent Aqua', 'Blue', 'box transparent Blue'],
      ['box', 'rgb(1,2,3)', 'box transparent rgb(1,2,3)'],
    ] as const) {
      expect(relabel(code(before), keyOf(code(before), 0), label)).toBe(code(after));
    }
  });

  it('囲みを外しても、中の宣言・コメント・活性・メモが残る', () => {
    const code = chart(
      ...['box Aqua 社内', '  participant A', '  %% メモ', '  participant B', 'end'],
      ...['box 社外', '  participant C', 'end', ...rest],
    ).replaceAll('\n', '\r\n');
    expect(unwrap(code, keyOf(code, 0))).toBe(
      chart(
        ...['participant A', '%% メモ', 'participant B', 'box 社外', '  participant C', 'end'],
        ...rest,
      ).replaceAll('\n', '\r\n'),
    );
  });
});

// @verifies SPEC-SEQ-020
describe('IT-SQBOXEDGE 囲みの境目を壊さない', () => {
  const code = chart(
    ...['box 社内', '  participant A', '  participant B', 'end'],
    ...['A->>C: 1', 'participant D', 'C->>D: 2', 'D->>E: 3'],
  );
  it('囲みの中と、囲みの外では、並びを変えられる', () => {
    expect(move(code, 'A', 1)).toBe(
      code.replace('participant A\n    participant B', 'participant B\n    participant A'),
    );
    expect(read(move(code, 'E', 2)).nodes.map((n) => n.id)).toEqual(['A', 'B', 'E', 'C', 'D']);
    expect(read(move(code, 'E', 2)).sequence?.boxes[0]?.members).toEqual(['A', 'B']);
  });

  it('できない操作は、理由を示して断る', () => {
    const cross =
      '断る: 囲み（box）を壊さずに、そこへは動かせません。コードで変えるか、先に囲みを外してください';
    expect(move(code, 'B', 2)).toBe(cross);
    expect(move(code, 'C', 1, null)).toBe(cross);
    expect(box(code, 'C', 'E')).toBe('断る: となり合った参加者を選んでください');
    expect(box(code, 'B', 'C')).toBe('断る: すでに囲み（box）に入っている参加者がいます');
    expect(box(chart('A->>B: 1', 'create participant C', 'B->>C: 2'), 'C')).toBe(
      '断る: 途中で現れる参加者（create）は、囲めません',
    );
    const above = chart('A->>B: 1', 'box 社外', '  participant C', 'end', 'B->>C: 2');
    const edgeId = read(above).edges[1]?.id ?? '';
    expect(attempt(above, { kind: 'moveMessage', edgeId, by: -1 })).toBe(
      '断る: 囲み（box）の中の宣言より前には動かせません',
    );
  });

  it('でたらめな本文でも、囲む・外す・並べ替えで、ほかの所は変わらない', async () => {
    const id = fc.constantFrom('A', 'B', 'C', 'D', 'E');
    const declared = fc
      .tuple(fc.constantFrom('participant', 'actor'), id, fc.constantFrom('', ' as 名'))
      .map(([word, n, as]) => `${word} ${n}${as}`);
    const message = fc.tuple(id, id).map(([a, b]) => `${a}->>${b}: x`);
    const line = fc.oneof(
      { weight: 3, arbitrary: message },
      { weight: 2, arbitrary: declared },
      {
        weight: 2,
        arbitrary: fc
          .tuple(
            fc.constantFrom('', ' 名', ' Aqua', ' red 名'),
            fc.array(declared, { minLength: 1, maxLength: 3 }),
          )
          .map(([t, inner]) => `box${t}\n    ${inner.join('\n    ')}\n  end`),
      },
      fc.tuple(message, message).map(([a, b]) => `alt x\n    ${a}\n  else\n    ${b}\n  end`),
      fc.tuple(id, id).map(([a, b]) => `${a}->>+${b}: s\n  ${b}-->>-${a}: e`),
      fc.constantFrom('%% メモ', 'title 題', 'autonumber', '', 'participant A; participant B'),
      id.map((a) => `Note over ${a}: m`),
    );
    const source = fc
      .tuple(fc.array(line, { minLength: 1, maxLength: 8 }), fc.constantFrom('\n', '\r\n'))
      .map(([lines, eol]) => chart(...lines).replaceAll('\n', eol));
    const failures: string[] = [];
    let accepted = 0;
    await fc.assert(
      fc.property(source, fc.nat(), fc.nat(), fc.nat(6), (text, n, m, kind) => {
        const before = mermaidParser.parse(text);
        fc.pre(!hasErrors(before) && before.graph.nodes.length > 0);
        const { nodes, sequence } = before.graph;
        const from = n % nodes.length;
        const target = nodes[from]?.id ?? '';
        const nodeIds = nodes.slice(from, from + 1 + (m % 3)).map((p) => p.id);
        const frameId = sequence?.boxes[n % sequence.boxes.length]?.key;
        const op: GraphOperation | undefined = [
          { kind: 'boxParticipants', nodeIds, title: 'Red #1' } as const,
          { kind: 'boxParticipants', nodeIds, title: '' } as const,
          { kind: 'moveParticipant', nodeId: target, to: m % nodes.length } as const,
          {
            kind: 'moveParticipant',
            nodeId: target,
            to: m % nodes.length,
            boxKey: sequence?.boxes[m % (sequence.boxes.length + 1)]?.key ?? null,
          } as const,
          frameId ? ({ kind: 'removeFrame', frameId } as const) : undefined,
          frameId ? ({ kind: 'relabelFrame', frameId, label: 'Blue; <b' } as const) : undefined,
          { kind: 'relabelFrame', frameId: TITLE_KEY, label: 'Blue; <b' } as const,
        ][kind];
        if (!op) return;
        const after = attempt(text, op);
        if (after.startsWith('断る')) return;
        if (/^(誤り|違う図)/.test(after)) {
          failures.push(`${JSON.stringify(op)}\n${text}\n=> ${after}`);
          return;
        }
        accepted++;
        expect(after.match(/%% メモ/g)).toEqual(text.match(/%% メモ/g));
        expect(after.replaceAll('\r\n', '').includes('\n')).toBe(!text.includes('\r\n'));
      }),
      { numRuns: 2000 },
    );
    // 残りは、囲みより前のメッセージで現れた参加者など。読み直しで見つけて断る
    expect(failures.length / accepted, failures.slice(0, 3).join('\n\n')).toBeLessThan(0.05);
  });
});

// @verifies SPEC-SEQ-023
describe('IT-SQBOXMOVE 参加者を囲みに出し入れする', () => {
  const inner = ['box Aqua 社内', '  participant A', '  %% メモ', '  actor B as 乙', 'end'];
  const other = ['box 社外', '  participant C', '  participant D', 'end'];
  const rest = ['participant E', 'A->>+B: 1', 'Note over A,E: m', 'B-->>-A: 2', 'B->>E: 3'];
  const code = chart(...inner, ...other, ...rest);

  it('囲みから出し、離した所に並べる', () => {
    expect(move(code, 'B', 4, null)).toBe(
      chart(
        ...['box Aqua 社内', '  participant A', '  %% メモ', 'end', ...other],
        ...['participant E', 'actor B as 乙', ...rest.slice(1)],
      ),
    );
    // 並びは同じまま、囲みからだけ出す
    expect(move(code, 'B', 1, null)).toBe(
      chart(
        ...['box Aqua 社内', '  participant A', '  %% メモ', 'end', 'actor B as 乙'],
        ...[...other, ...rest],
      ),
    );
    expect(move(code, 'A', 0, null)).toBe(
      chart(
        'participant A',
        'box Aqua 社内',
        '  %% メモ',
        '  actor B as 乙',
        'end',
        ...other,
        ...rest,
      ),
    );
  });

  it('囲みに入れ、別の囲みへ移す', () => {
    expect(move(code, 'E', 1, 0)).toBe(
      chart(
        ...['box Aqua 社内', '  participant A', '  participant E', '  %% メモ', '  actor B as 乙'],
        ...['end', ...other, ...rest.slice(1)],
      ),
    );
    expect(move(code, 'E', 0, 0)).toBe(
      chart(
        ...['box Aqua 社内', '  participant E', '  participant A', '  %% メモ', '  actor B as 乙'],
        ...['end', ...other, ...rest.slice(1)],
      ),
    );
    expect(move(code, 'B', 3, 1)).toBe(
      chart(
        ...['box Aqua 社内', '  participant A', '  %% メモ', 'end', 'box 社外', '  participant C'],
        ...['  participant D', '  actor B as 乙', 'end', ...rest],
      ),
    );
  });

  it('囲みを越えて、反対側へ動かす', () => {
    expect(move(code, 'E', 0)).toBe(chart('participant E', ...inner, ...other, ...rest.slice(1)));
    expect(move(code, 'E', 2, null)).toBe(
      chart(...inner, 'participant E', ...other, ...rest.slice(1)),
    );
  });

  it('宣言のない参加者は、動かす先で宣言し、ほかの並びを保つ', () => {
    const bare = chart(
      'box 社内',
      '  participant A',
      '  participant B',
      'end',
      'A->>C: 1',
      'C->>D: 2',
    );
    expect(move(bare, 'C', 1, 0)).toBe(
      bare.replace('participant A\n', 'participant A\n    participant C\n'),
    );
    expect(move(bare, 'D', 0)).toBe(bare.replace('  box', '  participant D\n  box'));
    expect(move(bare, 'B', 2, null)).toBe(
      chart(
        ...['box 社内', '  participant A', 'end', 'participant C', 'participant B'],
        ...['A->>C: 1', 'C->>D: 2'],
      ),
    );
  });

  it('囲みの外でも宣言した参加者は、宣言を 1 つにまとめて動かす', () => {
    const twice = chart(
      ...['participant A', 'box 社内', '  participant A as 甲', '  participant B', 'end'],
      'A->>B: 1',
    );
    expect(move(twice, 'A', 1)).toBe(
      chart('box 社内', '  participant B', '  participant A as 甲', 'end', 'A->>B: 1'),
    );
  });

  it('何度も宣言した参加者は、図に出ている名前と形の宣言を残す', () => {
    const code = (...own: string[]) =>
      chart(
        ...own,
        ...['box 社内', '  participant B', '  %% メモ', '  participant D', 'end', 'B->>D: 1'],
      );
    const moved = (line: string) =>
      chart('box 社内', '  participant B', `  ${line}`, '  %% メモ', 'end', 'B->>D: 1');
    expect(move(code('actor D as 人'), 'D', 1)).toBe(moved('actor D as 人'));
    expect(move(code('participant D as 長い名前', 'actor D as 人'), 'D', 1)).toBe(
      moved('actor D as 人'),
    );
    expect(move(code('actor D'), 'D', 1)).toBe(moved('actor D'));
  });

  it('最後の 1 人を出すと、空の囲みがコードに残る', () => {
    const one = chart('box 社内', '  participant A', 'end', 'participant B', 'A->>B: 1');
    expect(move(one, 'A', 1, null)).toBe(
      chart('box 社内', 'end', 'participant B', 'participant A', 'A->>B: 1'),
    );
  });

  it('; で区切った文と CRLF でも、ほかの所を変えない', () => {
    const line = chart(
      'box 社内',
      '  participant A; participant B',
      'end',
      'participant C',
      'A->>B: 1',
    );
    expect(move(line, 'A', 2, null)).toBe(
      chart('box 社内', '  participant B', 'end', 'participant C', 'participant A', 'A->>B: 1'),
    );
    const crlf = (text: string) => text.replaceAll('\n', '\r\n');
    expect(move(crlf(code), 'B', 4, null)).toBe(crlf(move(code, 'B', 4, null)));
  });

  it('途中で現れる参加者と、囲みより前で使われた参加者は、理由を示して断る', () => {
    const created = chart(
      ...['box 社内', '  participant A', '  participant B', 'end', 'A->>B: 1'],
      ...['create participant C', 'B->>C: 2'],
    );
    expect(move(created, 'C', 1, 0)).toBe(
      '断る: 途中で現れる参加者（create）は、囲みに出し入れできません。コードで変えてください',
    );
    const used = chart(
      'C->>D: 1',
      'box 社内',
      '  participant A',
      '  participant B',
      'end',
      'A->>B: 2',
    );
    expect(move(used, 'D', 2, 0)).toBe(
      '断る: 囲み（box）より前で使われている参加者は、中に入れられません。コードで変えてください',
    );
  });

  it('囲みより前で現れる参加者の左へは、囲みに入れたまま動かせないので、理由を示して断る', () => {
    const early = chart(
      ...['C->>C: 1', 'box 社内', '  participant C', '  %% メモ', '  participant D', 'end'],
      'A->>B: 2',
    );
    expect(move(early, 'D', 0)).toMatch(/^断る: 囲み（box）を壊さずに/);
    expect(move(early, 'D', 0, null)).toBe(
      chart(
        ...['participant D', 'C->>C: 1', 'box 社内', '  participant C', '  %% メモ', 'end'],
        'A->>B: 2',
      ),
    );
  });

  it('左へ・右へは、境目ではまず出入りだけをする', () => {
    const at = (nodeId: string, by: -1 | 1) => stepParticipant(read(code), nodeId, by);
    const [first, second] = [keyOf(code, 0), keyOf(code, 1)];
    expect(at('A', 1)).toEqual({ to: 1, boxKey: first });
    expect(at('B', 1)).toEqual({ to: 1, boxKey: null });
    expect(at('A', -1)).toEqual({ to: 0, boxKey: null });
    expect(at('E', -1)).toEqual({ to: 4, boxKey: second });
    expect(at('E', 1)).toEqual({ to: 5, boxKey: null });
  });
});
