import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hasErrors } from '../application/diagram-parser.ts';
import { isExpectedStateEdit } from '../application/state-edit-check.ts';
import { END_ID, START_ID } from '../domain/graph.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { frameMarks } from '../domain/state-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

const chart = (...lines: string[]) =>
  ['stateDiagram-v2', ...lines.map((l) => `  ${l}`), ''].join('\n');
const graphOf = (source: string) => {
  const outcome = mermaidParser.parse(source);
  expect(hasErrors(outcome)).toBe(false);
  return outcome.graph;
};
/** 書き換えた本文。書き換えた結果が、操作で決まる図と違えば失敗する。 */
function run(source: string, op: GraphOperation) {
  const before = graphOf(source);
  const plan = planEdit(source, before, op);
  if (!plan.ok) return plan;
  const after = applyEdits(source, plan.edits);
  expect(isExpectedStateEdit(before, graphOf(after), op)).toBe(true);
  return after;
}
const refused = {
  ok: false,
  reason: { en: expect.stringMatching(/./), ja: expect.stringMatching(/./) },
};
const rename = (nodeId: string, label: string) => ({ kind: 'renameLabel', nodeId, label }) as const;
const connect = (from: string, to: string) => ({ kind: 'connect', from, to }) as const;
const remove = (...nodeIds: string[]) => ({ kind: 'remove', nodeIds, edgeIds: [] }) as const;
const edgeAt = (source: string, index: number) => graphOf(source).edges[index]?.id ?? '';

// @verifies SPEC-STATE-001 SPEC-STATE-002
describe('IT-STREAD 状態遷移図を読む', () => {
  it('状態・開始・終了と、矢印とその文字を読む', () => {
    const graph = graphOf(
      chart(
        'direction LR',
        '[*] --> A',
        'A : 待機中',
        'state "動作 中" as B',
        'A --> B : 開始',
        'B --> [*]',
      ),
    );
    expect(graph.direction).toBe('LR');
    expect(graph.nodes.map((n) => [n.id, n.label, n.shape])).toEqual([
      [START_ID, '', 'start'],
      ['A', '待機中', 'rounded'],
      ['B', '動作 中', 'rounded'],
      [END_ID, '', 'end'],
    ]);
    expect(graph.edges.map((e) => [e.from, e.to, e.label, e.kind])).toEqual([
      [START_ID, 'A', '', 'arrow'],
      ['A', 'B', '開始', 'arrow'],
      ['B', END_ID, '', 'arrow'],
    ]);
  });

  it.each([
    ['choice', 'diamond'],
    ['fork', 'bar'],
    ['join', 'bar'],
  ])('%s を、文字のない %s にする', (kind, shape) => {
    expect(graphOf(chart(`state x <<${kind}>>`)).nodes).toMatchObject([
      { id: 'x', label: '', shape },
    ]);
  });

  it('入れ子の状態は、枠にする', () => {
    const graph = graphOf(chart('state "外" as O {', '  [*] --> In', '}', 'O --> Z'));
    expect(graph.frames).toEqual([
      {
        id: 'O',
        kind: 'state',
        title: '外',
        parent: null,
        nodeIds: ['O_start', 'In'],
        direction: 'TB',
        place: expect.anything(),
      },
    ]);
    expect(graph.nodes.map((n) => n.id)).toEqual(['O_start', 'In', 'Z']);
  });

  it('-- で区切った部分も、題のない枠にする', () => {
    const { frames } = graphOf(chart('state O {', '  A', '  --', '  B', '}'));
    expect(frames.map((f) => [f.kind, f.title, f.parent, f.nodeIds])).toEqual([
      ['state', 'O', null, []],
      ['region', '', 'O', ['A']],
      ['region', '', 'O', ['B']],
    ]);
  });

  it.each(['stateDiagram', 'stateDiagram-v2'])(
    '%s で始まる本文を、状態遷移図として読む',
    (header) => {
      expect(graphOf(`%% メモ\n${header}\n  A --> B\n`).state).toBeDefined();
    },
  );

  it('誤りは、場所と理由を返す', () => {
    const { problems } = mermaidParser.parse('stateDiagram-v2\n  A --> --> B\n');
    expect(problems[0]).toMatchObject({ severity: 'error', message: expect.stringMatching(/./) });
  });
});

// @verifies SPEC-STATE-003 SPEC-STATE-006
describe('IT-STEDIT 状態の文字を変え、足し、つなぐ', () => {
  it.each([
    ['説明の行を書き換える', ['A --> B', 'A : 待機 %% x'], ['A --> B', 'A : 新']],
    ['as の書き方は、そのまま使う', ['state "待機" as A'], ['state "新" as A']],
    [
      '説明がなければ、はじめに現れた行の次に足す',
      ['A --> B', 'B --> C'],
      ['A --> B', 'A : 新', 'B --> C'],
    ],
    ['ID だけの行には、その行に足す', ['A', 'B'], ['A : 新', 'B']],
    ['行の後ろのコメントは残す', ['A --> B %% メモ'], ['A --> B %% メモ', 'A : 新']],
  ])('%s', (_name, before, after) => {
    expect(run(chart(...before), rename('A', '新'))).toBe(chart(...after));
  });

  it('入れ子の中の状態でも、同じ枠の中に書く', () => {
    expect(run(chart('state O {', '  A --> B', '}'), rename('A', '新'))).toBe(
      chart('state O {', '  A --> B', '  A : 新', '}'),
    );
  });

  it.each([
    ['開始', chart('[*] --> A'), rename(START_ID, 'x')],
    ['分岐', chart('state c <<choice>>'), rename('c', 'x')],
    ['効いていない分岐', chart('A --> c', 'state c <<choice>>'), rename('c', 'x')],
    ['説明が 2 行以上', chart('A : 一', 'A : 二'), rename('A', 'x')],
    ['空の文字', chart('A : 一'), rename('A', ' ')],
    ['位置', chart('A : 一'), { kind: 'moveNode', nodeId: 'A', to: { x: 1, y: 2 } } as const],
    ['終了からの矢印', chart('A --> [*]'), connect(END_ID, 'A')],
    ['開始への矢印', chart('[*] --> A'), connect('A', START_ID)],
    ['枠の開始から、枠の外', chart('state O {', '  A', '}', 'B'), connect('O_start', 'B')],
    ['枠の外から、枠の終了', chart('state O {', '  A', '}', 'B'), connect('B', 'O_end')],
    [
      '枠の開始から、中の枠の中',
      chart('state O {', '  state P {', '    A', '  }', '}'),
      connect('O_start', 'A'),
    ],
    [
      '-- で区切った枠の開始',
      chart('state O {', '  [*] --> A', '  --', '  B', '}'),
      connect('O_start', 'A'),
    ],
    [
      '状態以外の形',
      chart('A'),
      { kind: 'addNode', nodeId: 'N1', label: 'x', shape: 'circle' } as const,
    ],
  ])('%s は、理由を付けて断る', (_name, source, op) => {
    const plan = planEdit(source, graphOf(source), op);
    expect(plan).toEqual(refused);
  });

  it('状態を、最後に足す', () => {
    const op = { kind: 'addNode', nodeId: 'N1', label: '新しい; 状態', shape: 'rounded' } as const;
    expect(run(chart('A --> B'), op)).toBe(chart('A --> B', 'N1 : 新しい#59; 状態'));
    expect(run('stateDiagram-v2\n', op)).toBe('stateDiagram-v2\n  N1 : 新しい#59; 状態\n');
  });

  it('状態どうしと、開始・終了をつなぐ', () => {
    const source = chart('A --> B');
    expect(run(source, connect('B', 'A'))).toBe(chart('A --> B', 'B --> A'));
    expect(run(source, connect(START_ID, 'A'))).toBe(chart('A --> B', '[*] --> A'));
    expect(run(source, connect('B', END_ID))).toBe(chart('A --> B', 'B --> [*]'));
  });

  // @verifies SPEC-STATE-009
  it.each([
    ['開始', connect('P_start', 'A'), '[*] --> A'],
    ['終了', connect('A', 'P_end'), 'A --> [*]'],
  ])('枠の%sとつなぐと、直接入っている枠の中に書く', (_name, op, line) => {
    const source = (...added: string[]) =>
      chart('state O {', '  state P {', '    A', ...added, '  }', '  B', '}', 'A --> C');
    expect(run(source(), op)).toBe(source(`    ${line}`));
  });

  // @verifies SPEC-STATE-009
  it('枠の中にもうある開始からも、中の状態と枠へつなげる', () => {
    const source = (...added: string[]) =>
      chart('state O {', '  [*] --> A', '  state P {', '    B', '  }', ...added, '}');
    expect(run(source(), connect('O_start', 'P'))).toBe(source('  [*] --> P'));
  });

  // @verifies SPEC-STATE-009
  it('枠の開始と終了の ID は、書き足せる枠の中の状態にだけある', () => {
    const marks = (id: string, ...lines: string[]) => frameMarks(graphOf(chart(...lines)), id);
    expect(marks('A', 'state O {', '  A', '}')).toEqual({ start: 'O_start', end: 'O_end' });
    expect(marks('A', 'A')).toBeNull();
    expect(marks('A', 'state O {', '  A', '  --', '  B', '}')).toBeNull();
    expect(marks('A', 'state O {', '  A', '}', 'O_start')).toBeNull();
  });

  it.each([
    ['足す', 'A --> B', '新', 'A --> B : 新'],
    ['変える', 'A-->B:旧', '新', 'A-->B:新'],
    ['消す', 'A --> B : 旧', '', 'A --> B'],
    ['記号を含む', 'A --> B', 'a: b;c', 'A --> B : a: b#59;c'],
  ])('矢印の文字を%s', (_name, before, label, after) => {
    const op = { kind: 'relabelEdge', edgeId: edgeAt(chart(before), 0), label } as const;
    expect(run(chart(before), op)).toBe(chart(after));
  });
});

// @verifies SPEC-STATE-005 SPEC-STATE-006
describe('IT-STDELETE 状態と矢印を消す', () => {
  it.each([
    [
      '説明・矢印・メモも消す',
      ['A : 一', 'A --> B', 'B : 二', 'note right of A : メモ'],
      ['B : 二'],
    ],
    ['ほかに書かれていない相手は残す', ['A --> B', '%% メモ'], ['B', '%% メモ']],
    [
      'class の並びから除く',
      ['A --> B', 'classDef hot fill:red', 'class A,B hot'],
      ['B', 'classDef hot fill:red', 'class B hot'],
    ],
    ['つながりのなくなった開始も消える', ['[*] --> A', 'B'], ['B']],
    ['自分に戻る矢印', ['A --> A', 'B'], ['B']],
  ])('状態を消す: %s', (_name, before, after) => {
    expect(run(chart(...before), remove('A'))).toBe(chart(...after));
  });

  it('矢印だけを消すと、両端の状態は残る', () => {
    const source = chart('A --> B : x', 'B --> C');
    const op = { kind: 'remove', nodeIds: [], edgeIds: [edgeAt(source, 0)] } as const;
    expect(run(source, op)).toBe(chart('A', 'B --> C'));
  });

  it('開始を消すと、そこからの矢印が消える', () => {
    expect(run(chart('[*] --> A', '[*] --> B'), remove(START_ID))).toBe(chart('A', 'B'));
  });
});

// @verifies SPEC-STATE-006
describe('IT-STANY どんな図でも、操作したところだけが変わる', () => {
  const id = fc.constantFrom('A', 'B', 'C', 'D');
  const label = fc.oneof(
    fc.string({ unit: 'grapheme', maxLength: 8 }),
    fc.string({ unit: fc.constantFrom(...'a;:#&<>"`%$\\n {}[]*-|\n'), maxLength: 10 }),
    fc.constantFrom(
      'end note',
      '-->',
      '[*]',
      'state',
      '%%{',
      '<<fork>>',
      '#quot;',
      ': x',
      '1. a',
      '---',
    ),
  );
  const plain = fc.constantFrom('待機', 'x y', '一');
  const line = fc.oneof(
    { weight: 4, arbitrary: fc.tuple(id, id).map(([a, b]) => `${a} --> ${b}`) },
    { weight: 2, arbitrary: fc.tuple(id, id, plain).map(([a, b, t]) => `${a} --> ${b} : ${t}`) },
    id.map((a) => `[*] --> ${a}`),
    id.map((a) => `${a} --> [*]`),
    fc.tuple(id, plain).map(([a, t]) => `${a} : ${t}`),
    fc.tuple(id, plain).map(([a, t]) => `state "${t}" as ${a}`),
    id.map((a) => `note left of ${a} : メモ`),
    id.map((a) => `class ${a} hot`),
    id,
    fc.constantFrom('%% コメント', '', 'state x <<choice>>', 'x --> A', 'classDef hot fill:red'),
    fc.tuple(id, id).map(([a, b]) => `state O {\n    ${a} --> ${b}\n    [*] --> ${a}\n  }`),
  );
  const source = fc
    .tuple(fc.array(line, { minLength: 1, maxLength: 8 }), fc.constantFrom('\n', '\r\n'))
    .map(([lines, eol]) => chart(...lines).replaceAll('\n', eol));

  it('書き換えた本文を読み直すと、操作で決まる図と一致する', async () => {
    let accepted = 0;
    let refusedCount = 0;
    await fc.assert(
      fc.property(source, fc.nat(), fc.nat(), fc.nat(5), label, (text, n, m, kind, written) => {
        const before = mermaidParser.parse(text);
        fc.pre(!hasErrors(before));
        const { graph } = before;
        const pick = <T>(items: readonly T[], at: number) => items[at % items.length];
        const node = pick(graph.nodes, n);
        const other = pick(graph.nodes, m);
        const edge = pick(graph.edges, n);
        if (!node || !other) return;
        const ops: (GraphOperation | null)[] = [
          rename(node.id, written),
          { kind: 'addNode', nodeId: 'N1', label: written, shape: 'rounded' },
          connect(
            m % 3 === 0 ? (frameMarks(graph, other.id)?.start ?? node.id) : node.id,
            other.id,
          ),
          edge ? { kind: 'relabelEdge', edgeId: edge.id, label: written } : null,
          remove(node.id),
          edge ? { kind: 'remove', nodeIds: [], edgeIds: [edge.id] } : null,
        ];
        const op = ops[kind];
        if (!op) return;
        const plan = planEdit(text, graph, op);
        if (!plan.ok) return;
        const result = applyEdits(text, plan.edits);
        const after = mermaidParser.parse(result);
        if (hasErrors(after) || !isExpectedStateEdit(graph, after.graph, op)) {
          // 読み直して違っていれば、画面では断る。そうなるのは、まれでなければならない
          refusedCount++;
          if (/state O|class |x -->[\s\S]*<<choice>>/.test(text)) return;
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
    expect(refusedCount / accepted).toBeLessThan(0.1);
  });
});
