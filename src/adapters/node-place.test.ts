import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hasErrors } from '../application/diagram-parser.ts';
import { isExpectedEdit } from '../application/edit-check.ts';
import type { Point } from '../domain/graph.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

const flow = (...lines: string[]) => ['flowchart LR', ...lines.map((l) => `  ${l}`), ''].join('\n');
const graphOf = (source: string) => mermaidParser.parse(source).graph;
const place = (nodeId: string, frameId: string | null, at?: Point): GraphOperation => ({
  ...{ kind: 'placeInFrame', nodeId, frameId },
  ...(at ? { at } : {}),
});
const frameOf = (source: string, id: string) =>
  graphOf(source).frames.find((f) => f.nodeIds.includes(id))?.id ?? null;

/** 書き換えた本文。断られたら、その理由 */
function edit(source: string, op: GraphOperation): string {
  const before = graphOf(source);
  const plan = planEdit(source, before, op);
  if (!plan.ok) return `断る: ${plan.reason.ja}`;
  const result = applyEdits(source, plan.edits);
  const after = mermaidParser.parse(result);
  if (hasErrors(after) || !isExpectedEdit(before, after.graph, op))
    throw new Error(`思った図にならない\n${result}`);
  return result;
}

// @verifies SPEC-GROUP-012 SPEC-GROUP-013
describe('IT-NODEPLACE フローチャートのノードを、今ある枠へ入れ、外へ出す', () => {
  it.each([
    [
      '枠の外の宣言と矢印は動かさず、枠に ID を足す',
      ['A[甲] --> B', '%% メモ', 'subgraph S[枠]', '  C', 'end', 'click A "https://example.com"'],
      place('A', 'S'),
      [
        ...['A[甲] --> B', '%% メモ', 'subgraph S[枠]', '  C', '  A', 'end'],
        'click A "https://example.com"',
      ],
    ],
    [
      '別の枠へは、宣言を書いたまま移す',
      ['subgraph S', '  A[甲]:::hot', '  B', 'end', 'subgraph T', '  C', 'end', 'A --> C'],
      place('A', 'T'),
      ['subgraph S', '  B', 'end', 'subgraph T', '  C', '  A[甲]:::hot', 'end', 'A --> C'],
    ],
    [
      '前にある枠へも移せる',
      ['subgraph S', '  C', 'end', 'subgraph T', '  A[甲]', '  B', 'end'],
      place('A', 'S'),
      ['subgraph S', '  C', '  A[甲]', 'end', 'subgraph T', '  B', 'end'],
    ],
    [
      '空の枠にも入れ、もとの枠が空になっても残す',
      ['subgraph S', '  A', 'end', 'subgraph T', 'end'],
      place('A', 'T'),
      ['subgraph S', 'end', 'subgraph T', '  A', 'end'],
    ],
    [
      '枠の中の矢印は、枠のすぐ後に出し、残るノードの ID を書く',
      ['subgraph S', '  A[甲] -->|字| B[乙]', 'end', 'subgraph T', '  C', 'end', 'B --> C'],
      place('A', 'T'),
      [
        ...['subgraph S', '  B', 'end', 'A[甲] -->|字| B[乙]'],
        ...['subgraph T', '  C', '  A', 'end', 'B --> C'],
      ],
    ],
    [
      '内側の枠へは、外側の枠の矢印を残して入れる',
      ['subgraph P', '  A --> B', '  subgraph Q', '    C', '  end', 'end'],
      place('A', 'Q'),
      ['subgraph P', '  A --> B', '  subgraph Q', '    C', '    A', '  end', 'end'],
    ],
    [
      '内側の枠から外側の枠へ出す',
      ['subgraph P', '  subgraph Q', '    A --> C', '  end', '  B', 'end'],
      place('A', 'P'),
      ['subgraph P', '  subgraph Q', '    C', '  end', '  A --> C', '  B', 'end'],
    ],
    [
      '入れ子の枠から、いちばん外へ出す',
      ['subgraph P', '  A --> B', '  subgraph Q', '    A', '    C', '  end', 'end'],
      place('A', null),
      ['subgraph P', '  B', '  subgraph Q', '    C', '  end', 'end', 'A --> B'],
    ],
    [
      '枠の外へ出すと、宣言も外に書く',
      ['subgraph S', '  A[甲]', '  B', 'end', 'A --> B'],
      place('A', null),
      ['subgraph S', '  B', 'end', 'A[甲]', 'A --> B'],
    ],
    [
      'どこにも書かれなくなるノードは、ID を外に書く',
      ['subgraph S', '  A', '  B', 'end'],
      place('A', null),
      ['subgraph S', '  B', 'end', 'A'],
    ],
    [
      '& でまとめて書いたほかのノードは残す',
      ['subgraph S', '  A[甲] & B[乙]', 'end', 'subgraph T', '  C', 'end'],
      place('A', 'T'),
      ['subgraph S', '  B[乙]', 'end', 'subgraph T', '  C', '  A[甲]', 'end'],
    ],
    [
      '離した位置を、最後に書く',
      ['subgraph S', '  A[甲]', '  B', 'end'],
      place('A', null, { x: 30.4, y: 20 }),
      ['subgraph S', '  B', 'end', 'A[甲]', 'A@{ x: 30, y: 20 }'],
    ],
    [
      'すでにある位置は、その場所で書き換える',
      ['A@{ x: 1, y: 2 }', 'subgraph S', '  B', 'end'],
      place('A', 'S', { x: 30, y: 20 }),
      ['A@{ x: 30, y: 20 }', 'subgraph S', '  B', '  A', 'end'],
    ],
    [
      '枠の中に書いた位置は、書き換えて一緒に移す',
      ['subgraph S', '  A[甲]', '  A@{ x: 1, y: 2 }', '  B', 'end', 'subgraph T', '  C', 'end'],
      place('A', 'T', { x: 30, y: 20 }),
      ['subgraph S', '  B', 'end', 'subgraph T', '  C', '  A[甲]', '  A@{ x: 30, y: 20 }', 'end'],
    ],
    [
      'linkStyle があっても、矢印の順番が変わらなければ移す',
      ['subgraph S', '  A --> B', 'end', 'B --> C', 'linkStyle 0 stroke:#f00'],
      place('A', null),
      ['subgraph S', '  B', 'end', 'A --> B', 'B --> C', 'linkStyle 0 stroke:#f00'],
    ],
  ])('%s', (_name, before, op, after) => {
    expect(edit(flow(...before), op)).toBe(flow(...after));
  });

  it('入れて出すと、もとの本文に戻る', () => {
    const source = flow('A[甲] --> B', '%% メモ', 'subgraph S', '  C', 'end');
    expect(edit(edit(source, place('A', 'S')), place('A', null))).toBe(source);
  });

  it('1 行に書いた枠と、CRLF の本文でも移す', () => {
    const source = flow('subgraph S; A; end', 'B').replaceAll('\n', '\r\n');
    const result = edit(source, place('B', 'S', { x: 1, y: 2 }));
    expect(frameOf(result, 'B')).toBe('S');
    expect(result.replaceAll('\r\n', '')).not.toContain('\n');
  });

  it.each([
    [
      '2 つの枠に書かれたノード',
      ['subgraph S[甲]', '  A --> B', 'end', 'subgraph T[乙]', '  A --> C', 'end'],
      place('A', null),
      '「甲」と「乙」の両方の枠に書かれているので、どちらのものか決められません',
    ],
    [
      '2 か所に書いた枠へ',
      ['subgraph S', '  B', 'end', 'subgraph S', '  C', 'end', 'A'],
      place('A', 'S'),
      '2 か所以上に書いた枠は、コードで変えてください',
    ],
    [
      '矢印の順番が変わり、linkStyle の相手がずれる',
      ['subgraph S', '  A --> B', '  B --> C', 'end', 'linkStyle 0 stroke:#f00'],
      place('A', null),
      'linkStyle の番号が別の矢印を指すようになります',
    ],
    [
      'click より後に動いてしまう',
      [
        ...['subgraph S', '  A', '  B', 'end', 'click A "https://example.com"'],
        ...['subgraph T', '  C', 'end'],
      ],
      place('A', 'T'),
      'click か class の行より後ろに',
    ],
    [
      '位置がほかの指定と混ざっている',
      ['A@{ shape: diam, x: 1, y: 2 }', 'subgraph S', '  B', 'end'],
      place('A', 'S', { x: 5, y: 5 }),
      'ほかの指定と一緒に書かれている',
    ],
    ['ない枠へ', ['A'], place('A', 'Z'), '枠が本文にありません'],
    ['ないノード', ['A'], place('Z', null), 'ノード Z が本文にありません'],
  ])('%sなら、理由を示して断る', (_name, lines, op, reason) => {
    const result = edit(flow(...lines), op);
    expect(result).toMatch(/^断る: /);
    expect(result).toContain(reason);
  });

  it('スイムレーン図では使わない', () => {
    const source = flow('subgraph S', '  A', 'end').replace('flowchart', 'swimlane');
    expect(edit(source, place('A', null))).toMatch(/^断る: /);
  });

  it('どんな図でも、断るか、狙いどおりに移し、続けて出せる', async () => {
    const id = fc.constantFrom('A', 'B', 'C', 'D');
    const statement = fc.oneof(
      id,
      id.map((x) => `${x}[字]`),
      fc.tuple(id, id).map(([a, b]) => `${a} --> ${b}`),
      fc.tuple(id, id, id).map(([a, b, c]) => `${a} --> ${b} & ${c}`),
    );
    const body = fc.array(statement, { maxLength: 3 });
    const source = fc
      .tuple(body, body, body, body, body)
      .map(([a, b, c, d, e]) =>
        flow(
          ...[...a, 'subgraph S', ...b, 'subgraph Q', ...c, 'end', 'end', ...d],
          ...['subgraph T', ...e, 'end', 'A --> B'],
        ),
      );
    let moved = 0;
    await fc.assert(
      fc.property(source, id, fc.constantFrom('S', 'Q', 'T', null), (text, node, frame) => {
        if (!graphOf(text).nodes.some((n) => n.id === node)) return;
        const result = edit(text, place(node, frame));
        if (result.startsWith('断る') || result === text) return;
        moved += 1;
        expect(frameOf(result, node)).toBe(frame);
        const out = edit(result, place(node, null));
        expect(out).not.toMatch(/^断る/);
        expect(frameOf(out, node)).toBeNull();
      }),
      { numRuns: 1500 },
    );
    expect(moved).toBeGreaterThan(200);
  });
});
