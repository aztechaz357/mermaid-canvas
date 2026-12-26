import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hasErrors } from '../application/diagram-parser.ts';
import { isExpectedEdit } from '../application/edit-check.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

const state = (...lines: string[]) =>
  ['stateDiagram-v2', ...lines.map((l) => `  ${l}`), ''].join('\n');
const graphOf = (source: string) => mermaidParser.parse(source).graph;
const place = (nodeId: string, frameId: string | null): GraphOperation => ({
  ...{ kind: 'placeInFrame', nodeId, frameId },
});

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

// @verifies SPEC-GROUP-009 SPEC-GROUP-010
describe('IT-FRAMEPLACE 状態を、今ある枠へ入れ、外へ出す', () => {
  it.each([
    [
      '説明の行は、書いたまま枠へ移す',
      ['state "既存の枠" as G {', '  A', '}', 's1 : 新しい状態', '%% メモ'],
      place('s1', 'G'),
      ['state "既存の枠" as G {', '  A', '  s1 : 新しい状態', '}', '%% メモ'],
    ],
    [
      '矢印にだけ書いた状態は、矢印を残して、枠に ID を足す',
      ['A --> B : 字', 'state G {', '  C', '}'],
      place('B', 'G'),
      ['A --> B : 字', 'state G {', '  C', '  B', '}'],
    ],
    [
      '空の枠にも入れる',
      ['state G {', '}', 'A --> B'],
      place('A', 'G'),
      ['state G {', '  A', '}', 'A --> B'],
    ],
    [
      '分岐は、矢印より前の宣言を残す',
      ['state c <<choice>>', 'A --> c', 'state G {', '  B', '}'],
      place('c', 'G'),
      ['state c <<choice>>', 'A --> c', 'state G {', '  B', '  c', '}'],
    ],
    [
      '内側の枠へ入れる',
      ['state P {', '  A', '  state Q {', '    B', '  }', '}'],
      place('A', 'Q'),
      ['state P {', '  state Q {', '    B', '    A', '  }', '}'],
    ],
    [
      '内側の枠から、外側の枠へ出す',
      ['state P {', '  state Q {', '    A', '    B', '  }', '}'],
      place('A', 'P'),
      ['state P {', '  state Q {', '    B', '  }', '  A', '}'],
    ],
    [
      '後ろの枠へ移すと、前の枠の矢印は残る',
      ['state S {', '  [*] --> A', '  A --> B', '}', 'state T {', '  C', '}'],
      place('A', 'T'),
      ['state S {', '  [*] --> A', '  A --> B', '}', 'state T {', '  C', '  A', '}'],
    ],
    [
      '前の枠へ移すと、後ろの枠の矢印を外に出し、残る状態の ID を書く',
      ['state T {', '  C', '}', 'state S {', '  A --> B : 字', '}', 'B --> C'],
      place('A', 'T'),
      ['state T {', '  C', '  A', '}', 'state S {', '  B', '}', 'A --> B : 字', 'B --> C'],
    ],
    [
      '枠の外へ出すと、説明とメモも外に書く',
      ['state S {', '  A : 文', '  note right of A : メモ', '  B', '}', 'A --> B'],
      place('A', null),
      ['state S {', '  B', '}', 'A : 文', 'note right of A : メモ', 'A --> B'],
    ],
    [
      '枠の外へ出すとき、ほかに書いてあれば、ID だけの行は消す',
      ['A --> B', 'state S {', '  A', '  B', '}'],
      place('A', null),
      ['A --> B', 'state S {', '  B', '}'],
    ],
    [
      '枠の外へ出した分岐は、枠の前に宣言する',
      ['state S {', '  state c <<choice>>', '  A --> c', '}'],
      place('c', null),
      ['state c <<choice>>', 'state S {', '  A', '}', 'A --> c'],
    ],
    [
      '枠のすぐ次の行を入れる',
      ['state S {', '  A --> B', '}', 'state T {', '  C', '}', 'D : 文', 'C --> D'],
      place('D', 'T'),
      ['state S {', '  A --> B', '}', 'state T {', '  C', '  D : 文', '}', 'C --> D'],
    ],
    [
      '効いていない分岐の宣言は、前へ動かさない',
      ['state G {', '  B', '}', 'A --> c', 'state c <<choice>>'],
      place('c', 'G'),
      ['state G {', '  B', '  c', '}', 'A --> c', 'state c <<choice>>'],
    ],
    [
      '枠につながる矢印を外に出しても、枠の入れ子を保つ',
      ['state S {', '  C', '}', 'state U {', '  S --> A', '}'],
      place('A', null),
      ['state S {', '  C', '}', 'state U {', '  S', '}', 'S --> A'],
    ],
  ])('%s', (_name, before, op, after) => {
    expect(edit(state(...before), op)).toBe(state(...after));
  });

  it('入れて出すと、もとの本文に戻る', () => {
    const source = state('A --> B', '%% メモ', 'state S {', '  C', '}');
    expect(edit(edit(source, place('A', 'S')), place('A', null))).toBe(source);
  });

  it('1 行に書いた枠と、CRLF の本文でも移す', () => {
    const source = state('state S { A }', 'B').replaceAll('\n', '\r\n');
    const result = edit(source, place('B', 'S'));
    expect(graphOf(result).frames[0]?.nodeIds).toEqual(['A', 'B']);
    expect(result.replaceAll('\r\n', '')).not.toContain('\n');
  });

  it('色とメモは、状態に付いたまま残る', () => {
    const source = state(
      'classDef hot fill:#f00',
      'A:::hot --> B',
      'note left of A : メモ',
      'state S {',
      '  C',
      '}',
    );
    const { state: details, notes, frames } = graphOf(edit(source, place('A', 'S')));
    expect(details?.traits.A).toBe('S\nhot');
    expect(notes).toMatchObject([{ targets: ['A'], parent: 'S' }]);
    expect(frames[0]?.nodeIds).toContain('A');
  });
});

// @verifies SPEC-GROUP-005 SPEC-GROUP-009
describe('IT-FRAMEPLACENO 枠へ移せない状態と、でたらめな本文', () => {
  it.each([
    ['開始', ['[*] --> A', 'state S {', '  B', '}'], place('root_start', 'S'), '開始と終了'],
    ['区切った枠へ', ['state S {', '  A', '  --', '  B', '}', 'C'], place('C', 'S'), '--'],
    ['区切った枠から', ['state S {', '  A', '  --', '  B', '}', 'C'], place('A', null), '--'],
    [
      '枠の中の開始とつながっている',
      ['state S {', '  [*] --> A', '}'],
      place('A', null),
      '枠の中の開始か終了',
    ],
    ['ない枠', ['A'], place('A', 'S'), '枠が本文にありません'],
    ['ない状態', ['A'], place('Z', null), '状態が本文にありません'],
  ])('%sときは、理由を返す', (_name, lines, op, reason) => {
    expect(edit(state(...lines), op)).toContain(reason);
  });

  it('フローチャートでは、理由を返す', () => {
    expect(edit('flowchart TD\n  subgraph S\n  A\n  end\n  B', place('B', 'S'))).toContain(
      '状態遷移図',
    );
  });

  it('今と同じ枠へ移すときは、何も書き換えない', () => {
    const source = state('state S {', '  A', '}', 'B');
    expect(edit(source, place('A', 'S'))).toBe(source);
    expect(edit(source, place('B', null))).toBe(source);
  });

  const id = fc.constantFrom('A', 'B', 'C', 'D');
  const pair = fc.tuple(id, id).filter(([a, b]) => a !== b);
  const line = fc.oneof(
    { weight: 4, arbitrary: pair.map(([a, b]) => `${a} --> ${b} : 字`) },
    { weight: 2, arbitrary: id },
    id.map((a) => `[*] --> ${a}`),
    id.map((a) => `${a} : 文`),
    id.map((a) => `state ${a} <<choice>>`),
    id.map((a) => `note left of ${a} : メモ`),
    id.map((a) => `class ${a} hot`),
    fc.constantFrom('%% コメント', '', 'S : 題', 'S --> A', 'direction LR'),
  );
  const lines = fc.array(line, { maxLength: 4 });
  const block = (name: string, inner: fc.Arbitrary<string[]>) =>
    inner.map((l) => [`state ${name} {`, ...l.map((x) => `  ${x}`), '}']);
  const nested = fc
    .tuple(lines, fc.option(block('T', lines)), lines)
    .map(([a, b, c]) => [...a, ...(b ?? []), ...c]);
  const source = fc
    .tuple(
      fc.tuple(lines, block('S', nested), lines, block('U', lines), lines),
      fc.constantFrom('\n', '\r\n'),
    )
    .map(([parts, eol]) => state(...parts.flat()).replaceAll('\n', eol));

  it('移した状態の枠のほかは変わらず、読み直してから断るのはまれ', async () => {
    let accepted = 0;
    let mismatched = 0;
    await fc.assert(
      fc.property(source, fc.nat(), fc.nat(), (text, n, m) => {
        const before = mermaidParser.parse(text);
        fc.pre(!hasErrors(before));
        const { graph } = before;
        const node = graph.nodes[n % graph.nodes.length];
        const frame = [null, ...graph.frames][m % (graph.frames.length + 1)];
        if (!node) return;
        const op = place(node.id, frame?.id ?? null);
        const plan = planEdit(text, graph, op);
        if (!plan.ok || plan.edits.length === 0) return;
        const result = applyEdits(text, plan.edits);
        const after = mermaidParser.parse(result);
        if (hasErrors(after) || !isExpectedEdit(graph, after.graph, op)) {
          mismatched++;
          return;
        }
        accepted++;
        const now = after.graph.frames.find((f) => f.nodeIds.includes(node.id))?.id ?? null;
        expect(now).toBe(frame?.id ?? null);
        expect(result.match(/%% コメント/g)).toEqual(text.match(/%% コメント/g));
        expect(result.replaceAll('\r\n', '').includes('\n')).toBe(
          text.replaceAll('\r\n', '').includes('\n'),
        );
      }),
      { numRuns: 2000 },
    );
    expect(accepted).toBeGreaterThan(300);
    expect(mismatched / accepted).toBeLessThan(0.05);
  });
});
