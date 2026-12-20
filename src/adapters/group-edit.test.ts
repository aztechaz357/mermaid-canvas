import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hasErrors } from '../application/diagram-parser.ts';
import { isExpectedGroupEdit } from '../application/group-edit-check.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

const flow = (...lines: string[]) => ['flowchart TD', ...lines.map((l) => `  ${l}`), ''].join('\n');
const state = (...lines: string[]) =>
  ['stateDiagram-v2', ...lines.map((l) => `  ${l}`), ''].join('\n');
const graphOf = (source: string) => mermaidParser.parse(source).graph;

/** 書き換えた本文。断られたら、その理由 */
function edit(source: string, op: GraphOperation): string {
  const before = graphOf(source);
  const plan = planEdit(source, before, op);
  if (!plan.ok) return plan.reason.ja;
  const result = applyEdits(source, plan.edits);
  const after = mermaidParser.parse(result);
  if (hasErrors(after) || !isExpectedGroupEdit(before, after.graph, op))
    throw new Error(`思った図にならない\n${result}`);
  return result;
}
const wrap = (...nodeIds: string[]): GraphOperation => ({
  ...{ kind: 'wrapNodes', nodeIds, frameId: 'N1', title: '新しい枠' },
});
const unwrap = (frameId: string): GraphOperation => ({ kind: 'removeFrame', frameId });
const retitle = (frameId: string, label: string): GraphOperation => ({
  ...{ kind: 'relabelFrame', frameId, label },
});

// @verifies SPEC-GROUP-001 SPEC-GROUP-002 SPEC-GROUP-003 SPEC-GROUP-004
describe('IT-GROUP 枠で囲む、外す、題を変える、中に足す', () => {
  it('フローチャートのノードを、新しいサブグラフで囲む', () => {
    expect(edit(flow('A --> B', 'B --> C'), wrap('A', 'B'))).toBe(
      flow('A --> B', 'B --> C', 'subgraph N1[新しい枠]', '  A', '  B', 'end'),
    );
  });

  it('状態を、新しい入れ子の状態で囲む', () => {
    expect(edit(state('[*] --> A', 'A --> B'), wrap('A', 'B'))).toBe(
      state('[*] --> A', 'A --> B', 'state "新しい枠" as N1 {', '  A', '  B', '}'),
    );
  });

  it.each([
    ['サブグラフ', flow, 'subgraph P', 'end', 'subgraph N1[新しい枠]'],
    ['入れ子の状態', state, 'state P {', '}', 'state "新しい枠" as N1 {'],
  ])('%sの中でも、囲める', (_name, chart, open, close, inner) => {
    expect(edit(chart(open, '  A --> B', close, 'B --> C'), wrap('A'))).toBe(
      chart(open, '  A --> B', `  ${inner}`, '    A', `  ${close}`, close, 'B --> C'),
    );
  });

  it.each([
    ['サブグラフ', flow],
    ['入れ子の状態', state],
  ])('%sで囲んで外すと、もとの本文に戻る', (_name, chart) => {
    const source = chart('A --> B', '%% メモ', 'B --> C');
    expect(edit(edit(source, wrap('A', 'C')), unwrap('N1'))).toBe(source);
  });

  it('サブグラフだけを外し、向きの指定と色も消して、中身と字下げを戻す', () => {
    const source = flow(
      'subgraph S[題]',
      '  direction LR',
      '  A --> B',
      '  %% メモ',
      'end',
      'style S fill:#fff',
      'class A,S hot',
    );
    expect(edit(source, unwrap('S'))).toBe(flow('A --> B', '%% メモ', 'class A hot'));
  });

  it('入れ子の状態だけを外し、題の行も消して、開始は外側の開始にする', () => {
    const source = state('state S {', '  [*] --> A', '  A --> B', '}', 'S : 題', 'B --> C');
    const result = edit(source, unwrap('S'));
    expect(result).toBe(state('[*] --> A', 'A --> B', 'B --> C'));
    expect(graphOf(result).nodes.map((n) => n.id)).toContain('root_start');
  });

  it('内側の枠は残して、外側だけを外す', () => {
    const source = flow('subgraph P', '  subgraph S', '    A', '  end', '  B', 'end');
    expect(edit(source, unwrap('P'))).toBe(flow('subgraph S', '  A', 'end', 'B'));
  });

  it.each([
    ['ID だけ', flow, 'subgraph S', 'subgraph S["新; 題"]', 'end'],
    ['かっこ', flow, 'subgraph S[旧]', 'subgraph S["新; 題"]', 'end'],
    ['引用符', flow, 'subgraph S["旧"]', 'subgraph S["新; 題"]', 'end'],
    ['ID のない題', flow, 'subgraph 古い 題', 'subgraph N1["新; 題"]', 'end'],
    ['題なし', flow, 'subgraph', 'subgraph N1["新; 題"]', 'end'],
    ['状態の ID だけ', state, 'state S {', 'state "新#59; 題" as S {', '}'],
    ['状態の引用符', state, 'state "旧" as S {', 'state "新#59; 題" as S {', '}'],
  ])('題を変える（%s）', (_name, chart, before, after, close) => {
    const source = chart(before, '  A', close);
    const id = graphOf(source).frames[0]?.id ?? '';
    expect(edit(source, retitle(id, '新; 題'))).toBe(chart(after, '  A', close));
  });

  it('別の行に書いた状態の題は、その行を変える', () => {
    expect(edit(state('state S {', '  A', '}', 'S : 旧'), retitle('S', '新'))).toBe(
      state('state S {', '  A', '}', 'S : 新'),
    );
  });

  it('枠の中に、ノードと状態を足す', () => {
    const add = (shape: 'rectangle' | 'rounded'): GraphOperation => ({
      ...{ kind: 'addNode', nodeId: 'N1', label: '新', shape, parent: 'S' },
    });
    expect(edit(flow('subgraph S', '  A', 'end', 'B'), add('rectangle'))).toBe(
      flow('subgraph S', '  A', '  N1[新]', 'end', 'B'),
    );
    expect(edit(state('state S {', '}', 'B'), add('rounded'))).toBe(
      state('state S {', '  N1 : 新', '}', 'B'),
    );
    expect(graphOf(edit(flow('subgraph S; A; end'), add('rectangle'))).frames[0]?.nodeIds).toEqual([
      'A',
      'N1',
    ]);
  });
});

// @verifies SPEC-GROUP-005
describe('IT-GROUPNO 枠についての、できない操作', () => {
  it.each([
    ['別々の枠にある', flow('subgraph S', '  A', 'end', 'B'), wrap('A', 'B'), '同じ枠'],
    ['開始を含む', state('[*] --> A'), wrap('root_start', 'A'), '開始と終了'],
    ['区切りのある', state('state S {', '  A', '  --', '  B', '}'), wrap('A'), '--'],
    ['矢印のつながった', flow('subgraph S', '  A', 'end', 'S --> B'), unwrap('S'), '矢印'],
    [
      '2 か所に書いた',
      flow('subgraph S', 'A', 'end', 'subgraph S', 'B', 'end'),
      unwrap('S'),
      '2 か所',
    ],
    ['メモの付いた', state('state S {', 'A', '}', 'note left of S : x'), unwrap('S'), 'メモ'],
    ['題を空にする', flow('subgraph S', 'A', 'end'), retitle('S', ' '), '空'],
  ])('%sときは、理由を返す', (_name, source, op, reason) => {
    expect(edit(source, op)).toContain(reason);
  });

  const id = fc.constantFrom('A', 'B', 'C', 'D');
  const pair = fc.tuple(id, id).filter(([a, b]) => a !== b);
  const flowLine = fc.oneof(
    { weight: 4, arbitrary: pair.map(([a, b]) => `${a} --> ${b}`) },
    pair.map(([a, b]) => `${a} & ${b} -->|字| E[え]`),
    id,
    id.map((a) => `style ${a} fill:#f9f`),
    fc.constantFrom('%% コメント', '', 'style S fill:#fff', 'S --> A', 'class S,A hot'),
  );
  const stateLine = fc.oneof(
    { weight: 4, arbitrary: pair.map(([a, b]) => `${a} --> ${b} : 字`) },
    id.map((a) => `[*] --> ${a}`),
    id,
    id.map((a) => `${a} : 文`),
    id.map((a) => `note left of ${a} : メモ`),
    fc.constantFrom('%% コメント', '', 'S : 題', 'S --> A', 'direction LR'),
  );
  const nest = (line: fc.Arbitrary<string>, open: (id: string) => string, close: string) => {
    const lines = fc.array(line, { maxLength: 4 });
    const inner = lines.map((l) => [open('T'), ...l.map((x) => `  ${x}`), close]);
    const outer = fc
      .tuple(lines, fc.option(inner), lines)
      .map(([a, b, c]) => [open('S'), ...[...a, ...(b ?? []), ...c].map((x) => `  ${x}`), close]);
    return fc.tuple(lines, outer, lines).map((parts) => parts.flat());
  };
  const source = fc
    .tuple(
      fc.oneof(
        nest(flowLine, (s) => `subgraph ${s}`, 'end').map((l) => flow(...l)),
        nest(flowLine, (s) => `subgraph ${s} ${s}`, 'end').map((l) => flow(...l)),
        nest(stateLine, (s) => `state ${s} {`, '}').map((l) => state(...l)),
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
      '[',
      ']',
      '}',
      '%%',
      '#',
      ':',
      '`',
      '\n',
      'end',
    ),
    maxLength: 8,
  });

  it('書き換えた本文を読み直すと、操作で決まる図と一致する', async () => {
    let accepted = 0;
    let mismatched = 0;
    await fc.assert(
      fc.property(source, fc.nat(), fc.nat(), fc.nat(3), label, (text, n, m, kind, written) => {
        const before = mermaidParser.parse(text);
        fc.pre(!hasErrors(before));
        const { graph } = before;
        const frame = graph.frames[n % graph.frames.length];
        const around = [null, ...graph.frames][m % (graph.frames.length + 1)];
        const members = graph.nodes
          .map((x) => x.id)
          .filter((x) =>
            around ? around.nodeIds.includes(x) : !graph.frames.some((f) => f.nodeIds.includes(x)),
          );
        const some = members.slice(n % (members.length + 1)).slice(0, (m % 3) + 1);
        const ops: (GraphOperation | false | undefined)[] = [
          { kind: 'wrapNodes', nodeIds: some, frameId: 'N1', title: written },
          frame && unwrap(frame.id),
          frame && retitle(frame.id, written),
          frame && {
            ...{ kind: 'addNode', nodeId: 'N1', label: written, parent: frame.id },
            shape: graph.state ? 'rounded' : 'rectangle',
          },
        ];
        const op = ops[kind];
        if (!op) return;
        const plan = planEdit(text, graph, op);
        if (!plan.ok) return;
        const result = applyEdits(text, plan.edits);
        const after = mermaidParser.parse(result);
        if (hasErrors(after) || !isExpectedGroupEdit(graph, after.graph, op)) {
          // 画面では断る。1 つのノードを 2 つの枠に書いたときなどに起きる
          mismatched++;
          if (op.kind === 'removeFrame') return;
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
    expect(mismatched / accepted).toBeLessThan(0.1);
  });
});
