import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hasErrors } from '../application/diagram-parser.ts';
import { isExpectedEdit } from '../application/edit-check.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

const state = (...lines: string[]) =>
  ['stateDiagram-v2', ...lines.map((l) => (l === '' ? '' : `  ${l}`)), ''].join('\n');
const graphOf = (source: string) => mermaidParser.parse(source).graph;
const nest = (frameId: string, parent: string | null): GraphOperation => ({
  ...{ kind: 'nestFrame', frameId, parent },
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

// @verifies SPEC-GROUP-011
describe('IT-FRAMENEST 枠を中身ごと、別の枠へ入れ、外へ出す', () => {
  it.each([
    [
      '外側の枠から、中身と字下げを保って出す',
      [
        'state "出荷" as S {',
        '  梱包',
        '  state "枠" as F {',
        '    A --> B : 字',
        '',
        '    %% メモ',
        '  }',
        '}',
        '%% 後',
      ],
      nest('F', null),
      [
        'state "出荷" as S {',
        '  梱包',
        '}',
        'state "枠" as F {',
        '  A --> B : 字',
        '',
        '  %% メモ',
        '}',
        '%% 後',
      ],
    ],
    [
      '外の枠を、別の枠へ入れる',
      ['state F {', '  [*] --> A', '  A --> [*]', '}', 'state T {', '  C', '}', 'F --> T'],
      nest('F', 'T'),
      ['state T {', '  C', '  state F {', '    [*] --> A', '    A --> [*]', '  }', '}', 'F --> T'],
    ],
    [
      '空の枠へ入れる',
      ['state T {', '}', 'state F {', '  A', '}'],
      nest('F', 'T'),
      ['state T {', '  state F {', '    A', '  }', '}'],
    ],
    [
      '入れ子の枠を、中の枠ごと移す',
      [
        'state P {',
        '  state F {',
        '    state G {',
        '      A',
        '    }',
        '  }',
        '}',
        'state T {',
        '  C',
        '}',
      ],
      nest('F', 'T'),
      [
        'state P {',
        '}',
        'state T {',
        '  C',
        '  state F {',
        '    state G {',
        '      A',
        '    }',
        '  }',
        '}',
      ],
    ],
    [
      '後ろの枠へ移すと、前の枠の矢印は残る',
      ['state P {', '  [*] --> F', '  state F {', '    A', '  }', '}', 'state T {', '  C', '}'],
      nest('F', 'T'),
      ['state P {', '  [*] --> F', '}', 'state T {', '  C', '  state F {', '    A', '  }', '}'],
    ],
    [
      '前の枠へ移すと、後ろの枠の矢印とメモを外に出す',
      [
        'state T {',
        '  C',
        '}',
        'state P {',
        '  state F {',
        '    A',
        '  }',
        '  F --> B : 字',
        '  note right of F : メモ',
        '}',
      ],
      nest('F', 'T'),
      [
        'state T {',
        '  C',
        '  state F {',
        '    A',
        '  }',
        '}',
        'state P {',
        '  B',
        '}',
        'F --> B : 字',
        'note right of F : メモ',
      ],
    ],
    [
      '中の状態の矢印が後ろの枠に残るときも、外に出す',
      ['state T {', '  C', '}', 'state P {', '  A --> B', '  state F {', '    A', '  }', '}'],
      nest('F', 'T'),
      ['state T {', '  C', '  state F {', '    A', '  }', '}', 'state P {', '  B', '}', 'A --> B'],
    ],
    [
      '題を別の行に書いた枠も移す',
      ['state P {', '  state F {', '    A', '  }', '  F : 題', '}'],
      nest('F', null),
      ['state P {', '}', 'state F {', '  A', '}', 'F : 題'],
    ],
    [
      '中から外の状態へ矢印があれば、相手を移す先に残す',
      ['state F {', '  A --> D', '}', 'state T {', '  D', '}'],
      nest('F', 'T'),
      ['state T {', '  D', '  state F {', '    A --> D', '  }', '  D', '}'],
    ],
    [
      '中の矢印が、後ろへ連れて行けない状態とつながっていれば、外に出す',
      [
        ...['state S {', '  state F {', '    P : 文', '    P --> Q : 字', '  }', '  P --> K', '}'],
        ...['state W {', '  X', '}'],
      ],
      nest('F', 'W'),
      [
        ...['state S {', '  P --> K', '}', 'state W {', '  X', '  state F {', '    Q', '  }', '}'],
        ...['P : 文', 'P --> Q : 字'],
      ],
    ],
    [
      '外へ出すと矢印の相手が取られるなら、外側の枠の前に書く',
      ['state P {', '  D --> A', '  state F {', '    A --> D : 字', '  }', '  D', '}'],
      nest('F', null),
      ['state F {', '  A --> D : 字', '}', 'state P {', '  D', '}', 'D --> A'],
    ],
  ])('%s', (_name, before, op, after) => {
    expect(edit(state(...before), op)).toBe(state(...after));
  });

  it('入れて出すと、もとの本文に戻る', () => {
    const source = state('state T {', '  C', '}', 'state F {', '  A', '}', '%% メモ');
    expect(edit(edit(source, nest('F', 'T')), nest('F', null))).toBe(source);
  });

  it('1 行に書いた枠と、CRLF の本文でも移す', () => {
    const source = state('state T { C }', 'state F { A }').replaceAll('\n', '\r\n');
    const result = edit(source, nest('F', 'T'));
    expect(graphOf(result).frames.find((f) => f.id === 'F')?.parent).toBe('T');
    expect(result.replaceAll('\r\n', '')).not.toContain('\n');
  });

  it('向きと色とメモは、枠に付いたまま残る', () => {
    const source = state(
      'classDef hot fill:#f00',
      'state T {',
      '  C',
      '}',
      'state F {',
      '  direction LR',
      '  A --> B',
      '}',
      'class F hot',
      'note left of F : メモ',
    );
    const { state: details, notes, frames } = graphOf(edit(source, nest('F', 'T')));
    expect(details?.traits.F).toBe('T\nhot');
    expect(notes).toMatchObject([{ targets: ['F'], parent: 'T' }]);
    expect(frames.find((f) => f.id === 'F')).toMatchObject({
      direction: 'LR',
      nodeIds: ['A', 'B'],
    });
  });
});

// @verifies SPEC-GROUP-005 SPEC-GROUP-011
describe('IT-FRAMENESTNO 移せない枠と、でたらめな本文', () => {
  const inner = ['state F {', '  state G {', '    A', '  }', '}'];
  const split = ['state S {', '  A', '  --', '  B', '}', 'state F {', '  C', '}'];
  it.each([
    ['自分の中へ入れる', inner, nest('F', 'G'), 'その中'],
    ['自分へ入れる', inner, nest('F', 'F'), 'その中'],
    ['区切った枠へ入れる', split, nest('F', 'S'), '--'],
    ['区切った枠を動かす', split, nest('S', 'F'), '--'],
    ['ない枠', inner, nest('Z', null), '枠が本文にありません'],
    ['ない枠へ入れる', inner, nest('F', 'Z'), '枠が本文にありません'],
    [
      '枠の中の開始とつながっている',
      ['state P {', '  [*] --> F', '  state F {', '    A', '  }', '}'],
      nest('F', null),
      '枠の中の開始か終了',
    ],
    [
      '外側の枠を中で指している',
      ['state P {', '  state F {', '    A --> P', '  }', '}'],
      nest('F', null),
      '外側の枠を指しています',
    ],
    [
      '入れる先が、動かす枠の中に書いてある',
      ['state S {', '  state T {', '  }', '}', 'state U {', '  T --> B', '}'],
      nest('S', 'T'),
      'この枠の中に書かれています',
    ],
  ])('%sときは、理由を返す', (_name, lines, op, reason) => {
    expect(edit(state(...lines), op)).toContain(reason);
  });

  it('サブグラフでは、理由を返す', () => {
    const source = 'flowchart TD\n  subgraph S\n  A\n  end\n  subgraph T\n  B\n  end';
    expect(edit(source, nest('S', 'T'))).toContain('状態遷移図');
  });

  it('今と同じ所へ移すときは、何も書き換えない', () => {
    expect(edit(state(...inner), nest('G', 'F'))).toBe(state(...inner));
    expect(edit(state(...inner), nest('F', null))).toBe(state(...inner));
  });

  const id = fc.constantFrom('A', 'B', 'C', 'D', 'S', 'T', 'U');
  const pair = fc.tuple(id, id).filter(([a, b]) => a !== b);
  const line = fc.oneof(
    { weight: 4, arbitrary: pair.map(([a, b]) => `${a} --> ${b} : 字`) },
    { weight: 2, arbitrary: id },
    id.map((a) => `[*] --> ${a}`),
    id.map((a) => `${a} : 文`),
    id.map((a) => `note left of ${a} : メモ`),
    id.map((a) => `class ${a} hot`),
    fc.constantFrom('%% コメント', '', 'direction LR'),
  );
  const lines = fc.array(line, { maxLength: 3 });
  const block = (name: string, content: fc.Arbitrary<string[]>) =>
    content.map((l) => [`state ${name} {`, ...l.map((x) => (x === '' ? '' : `  ${x}`)), '}']);
  const nested = fc
    .tuple(lines, fc.option(block('T', lines)), lines)
    .map(([a, b, c]) => [...a, ...(b ?? []), ...c]);
  const source = fc
    .tuple(
      fc.tuple(lines, block('S', nested), lines, block('U', lines), lines),
      fc.constantFrom('\n', '\r\n'),
    )
    .map(([parts, eol]) => state(...parts.flat()).replaceAll('\n', eol));

  it('移した枠の入る所のほかは変わらず、読み直してから断るのは一部だけ', async () => {
    let accepted = 0;
    let mismatched = 0;
    await fc.assert(
      fc.property(source, fc.nat(), fc.nat(), (text, n, m) => {
        const before = mermaidParser.parse(text);
        fc.pre(!hasErrors(before));
        const { graph } = before;
        const frame = graph.frames[n % graph.frames.length];
        const parent = [null, ...graph.frames][m % (graph.frames.length + 1)];
        if (!frame) return;
        const op = nest(frame.id, parent?.id ?? null);
        const plan = planEdit(text, graph, op);
        if (!plan.ok || plan.edits.length === 0) return;
        const result = applyEdits(text, plan.edits);
        const after = mermaidParser.parse(result);
        if (hasErrors(after) || !isExpectedEdit(graph, after.graph, op)) {
          mismatched++;
          return;
        }
        accepted++;
        const now = after.graph.frames.find((f) => f.id === frame.id);
        expect(now?.parent).toBe(parent?.id ?? null);
        expect(result.match(/%% コメント/g)).toEqual(text.match(/%% コメント/g));
        expect(result.replaceAll('\r\n', '').includes('\n')).toBe(
          text.replaceAll('\r\n', '').includes('\n'),
        );
      }),
      { numRuns: 2000 },
    );
    expect(accepted).toBeGreaterThan(300);
    expect(mismatched / accepted).toBeLessThan(0.1);
  });
});
