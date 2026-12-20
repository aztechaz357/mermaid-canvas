import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

function rename(source: string, nodeId: string, label: string) {
  const plan = planEdit(source, mermaidParser.parse(source).graph, {
    kind: 'renameLabel',
    nodeId,
    label,
  });
  return plan.ok ? applyEdits(source, plan.edits) : plan;
}

// @verifies SPEC-EDIT-001 SPEC-EDIT-013
describe('IT-RENAME ラベルの書き換え', () => {
  it('ほかの本文を変えずに、ラベルだけを書き換える', () => {
    const source = [
      '---',
      'title: 例',
      '---',
      'flowchart TD',
      '  %% A[開始] の説明',
      '  A[開始]   --> B{OK?}',
      '  subgraph S',
      '    C --> A',
      '  end',
      '  style A fill:#f9f',
      '',
    ].join('\r\n');
    expect(rename(source, 'A', 'はじめ')).toBe(
      source.replace('  A[開始]   -->', '  A[はじめ]   -->'),
    );
  });

  it.each([
    ['ふつうの文字は、引用符なしのまま', 'A[x]', '新しい 1', 'A[新しい 1]'],
    ['もとの引用符は残す', 'A["x"]', 'y', 'A["y"]'],
    ['記号があれば引用符をつける', 'A(x)', 'a (b)', 'A("a (b)")'],
    ['引用符と # は文字参照にする', 'A[x]', '"#1"', 'A["#quot;#35;1#quot;"]'],
    ['改行は <br> にする', 'A{x}', 'a\nb', 'A{"a<br>b"}'],
    ['ラベルがなければ、かっこごと足す', 'A', '開始', 'A[開始]'],
    ['クラスの指定の前に足す', 'A:::hot', '開始', 'A[開始]:::hot'],
    ['前後の空白は取り除く', 'A[x]', '  y  ', 'A[y]'],
    ['同じラベルなら何も変えない', 'A["x"]', 'x', 'A["x"]'],
  ])('%s', (_name, before, label, after) => {
    expect(rename(`flowchart TD\n  ${before} --> B\n`, 'A', label)).toBe(
      `flowchart TD\n  ${after} --> B\n`,
    );
  });

  it('何度も書かれたラベルは、図に出ている最後のものを書き換える', () => {
    expect(rename('flowchart TD\n  A[前] --> B\n  A[後]\n', 'A', '新')).toBe(
      'flowchart TD\n  A[前] --> B\n  A[新]\n',
    );
  });

  it.each([
    ['空のラベル', 'A[x]', 'A', ' \n '],
    ['存在しないノード', 'A[x]', 'Z', 'y'],
    ['HTML を含むラベル', 'A["<b>x</b>"]', 'A', 'y'],
    ['@{ } の中のラベル', 'A@{ label: "x" }', 'A', 'y'],
  ])('%s は、理由を出して断る', (_name, written, id, label) => {
    expect(rename(`flowchart TD\n  ${written}\n`, id, label)).toEqual({
      ok: false,
      reason: { en: expect.stringMatching(/./), ja: expect.stringMatching(/./) },
    });
  });

  it('どんな文字を入れても、その文字として読み戻せて、ほかは変わらない', async () => {
    const tricky = fc.constantFrom(
      ...['"', '#', '&', ';', '`', '%%', '{', '}', '[', ']', '(', ')', '<br>', '<b>', '-->', '|'],
      ...[
        '\\n',
        '\n',
        ' ',
        'end',
        '#quot;',
        '&amp;',
        '$$',
        ':::',
        '@{',
        '/',
        'あ',
        '😀',
        'x',
        '1',
        '%%{',
      ],
    );
    const label = fc.oneof(
      fc.array(tricky, { minLength: 1, maxLength: 8 }).map((a) => a.join('')),
      fc.string({ unit: 'grapheme', minLength: 1, maxLength: 12 }),
    );
    const written = fc.constantFrom('A', 'A[x]', 'A["x"]', 'A(x)', 'A{x}', 'A((x))', 'A[(x)]');
    await fc.assert(
      fc.property(written, label, (before, text) => {
        const expected = text.trim().replace(/ *\n */g, '\n');
        fc.pre(expected !== '' && !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(expected.replaceAll('\n', '')));
        const head = 'flowchart TD\n  %% メモ\n  ';
        const tail = ' -->|z| B[そのまま]\n  style A fill:#f9f\n';
        const source = head + before + tail;
        const after = rename(source, 'A', text);
        if (typeof after !== 'string') throw new Error(after.reason.en);
        expect(after.startsWith(head) && after.endsWith(tail)).toBe(true);
        const was = mermaidParser.parse(source);
        const now = mermaidParser.parse(after);
        expect(now.problems).toEqual([]);
        expect(now.graph.nodes.map((n) => [n.id, n.shape, n.label])).toEqual(
          was.graph.nodes.map((n) => [n.id, n.shape, n.id === 'A' ? expected : n.label]),
        );
        expect(now.graph.edges.map((e) => [e.id, e.label])).toEqual(
          was.graph.edges.map((e) => [e.id, e.label]),
        );
      }),
      { numRuns: 1000 },
    );
  });
});
