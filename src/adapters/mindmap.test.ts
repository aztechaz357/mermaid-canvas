import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hasErrors } from '../application/diagram-parser.ts';
import { unsupportedNotes } from '../application/diagram-view.ts';
import { branchIdsAfter, isExpectedMindmapEdit } from '../application/mindmap-edit-check.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

const chart = (...lines: string[]) => ['mindmap', ...lines.map((l) => `  ${l}`), ''].join('\n');
const graphOf = (source: string) => {
  const outcome = mermaidParser.parse(source);
  expect(outcome.problems.filter((p) => p.severity === 'error')).toEqual([]);
  return outcome.graph;
};
/** 書き換えた本文。書き換えた結果が、操作で決まる図と違えば失敗する。 */
function run(source: string, op: GraphOperation) {
  const before = graphOf(source);
  const plan = planEdit(source, before, op);
  if (!plan.ok) return plan;
  const after = applyEdits(source, plan.edits);
  expect(isExpectedMindmapEdit(before, graphOf(after), op)).toBe(true);
  return after;
}
const refused = {
  ok: false,
  reason: { en: expect.stringMatching(/./), ja: expect.stringMatching(/./) },
};
const rename = (nodeId: string, label: string) => ({ kind: 'renameLabel', nodeId, label }) as const;
const child = (target: string | null, label: string) =>
  ({ kind: 'addBranch', target, place: 'child', label }) as const;
const sibling = (target: string, label: string) =>
  ({ kind: 'addBranch', target, place: 'sibling', label }) as const;
const move = (nodeId: string, parent: string) => ({ kind: 'moveBranch', nodeId, parent }) as const;
const swap = (...nodeIds: [string, string]) => ({ kind: 'swapBranches', nodeIds }) as const;
const connect = (from: string, to: string) => ({ kind: 'connect', from, to }) as const;
const remove = (...nodeIds: string[]) => ({ kind: 'remove', nodeIds, edgeIds: [] }) as const;

const SOURCE = chart('root((中心))', '  A[四角]', '    B', '  C');

// @verifies SPEC-MIND-001
describe('IT-MMREAD マインドマップを読む', () => {
  it('根と枝を、形と親子と一緒に読む', () => {
    const graph = graphOf(
      chart('root((中心))', '  A[四角]', '    B', '  id1("角 丸")', '  "C d"', '  x{{六角}}'),
    );
    expect(graph.nodes.map((n) => [n.id, n.label, n.shape])).toEqual([
      ['n:root', '中心', 'circle'],
      ['n:A', '四角', 'rectangle'],
      ['n:B', 'B', 'rounded'],
      ['n:id1', '角 丸', 'rounded'],
      ['n:"C d"', '"C d"', 'rounded'],
      ['n:x', '六角', 'other'],
    ]);
    expect(graph.edges.map((e) => [e.from, e.to, e.kind])).toEqual([
      ['n:root', 'n:A', 'line'],
      ['n:A', 'n:B', 'line'],
      ['n:root', 'n:id1', 'line'],
      ['n:root', 'n:"C d"', 'line'],
      ['n:root', 'n:x', 'line'],
    ]);
  });

  it('同じ名前の枝は、別の枝として読む', () => {
    const graph = graphOf(chart('r', '  A', '  A'));
    expect(graph.nodes.map((n) => n.id)).toEqual(['n:r', 'n:A', 'n:A@2']);
  });

  it('見出しだけの本文は、誤りにしない', () => {
    const outcome = mermaidParser.parse('mindmap\n');
    expect(outcome.problems.filter((p) => p.severity === 'error')).toEqual([]);
    expect(outcome.graph.nodes).toEqual([]);
  });
});

// @verifies SPEC-MIND-007
describe('IT-MMHIDE マインドマップの、まだ出せないもの', () => {
  it('アイコン・雲などの形・Markdown を知らせる', () => {
    const notes = (source: string) => unsupportedNotes(graphOf(source)).map((t) => t.ja);
    expect(notes(SOURCE)).toEqual([]);
    expect(notes(chart('r', '  a', '  ::icon(fa fa-book)'))).toEqual([
      expect.stringContaining('アイコン'),
    ]);
    expect(notes(chart('r', '  a)雲(', '  b))爆発((', '  c{{六角}}'))).toEqual([
      expect.stringContaining('点線'),
    ]);
    expect(notes(chart('r["`**太字**`"]'))).toEqual([expect.stringContaining('Markdown')]);
  });
});

// @verifies SPEC-MIND-002 SPEC-MIND-006
describe('IT-MMADD 枝を足す', () => {
  it('子は、いちばん下の子の後ろに、同じ字下げで足す', () => {
    expect(run(SOURCE, child('n:A', 'x'))).toBe(
      chart('root((中心))', '  A[四角]', '    B', '    x', '  C'),
    );
  });

  it('子がなければ、本文の字下げの幅で 1 段深くする', () => {
    expect(run(SOURCE, child('n:C', 'x'))).toBe(
      chart('root((中心))', '  A[四角]', '    B', '  C', '    x'),
    );
    const tabs = 'mindmap\n\troot\n\t\ta\n';
    expect(run(tabs, child('n:a', 'x'))).toBe('mindmap\n\troot\n\t\ta\n\t\t\tx\n');
    const wide = 'mindmap\nroot\n    a\n';
    expect(run(wide, child('n:a', 'x'))).toBe('mindmap\nroot\n    a\n        x\n');
  });

  it('となりの枝は、下の枝の後ろに、同じ字下げで足す', () => {
    expect(run(SOURCE, sibling('n:A', 'x'))).toBe(
      chart('root((中心))', '  A[四角]', '    B', '  x', '  C'),
    );
  });

  it('そのまま書けない文字は、四角の中に引用符で書く', () => {
    expect(run(SOURCE, child('n:C', 'a [b]'))).toBe(
      chart('root((中心))', '  A[四角]', '    B', '  C', '    N1["a [b]"]'),
    );
  });

  it('何もなければ、根を足す', () => {
    expect(run('mindmap\n', child(null, '中心'))).toBe('mindmap\n  中心\n');
  });

  it('根のとなりや、ほかに根がある本文には足せない', () => {
    expect(run(SOURCE, sibling('n:root', 'x'))).toEqual(refused);
    expect(run(SOURCE, child(null, 'x'))).toEqual(refused);
  });
});

// @verifies SPEC-MIND-002 SPEC-MIND-013
describe('IT-MMIDS 同じ名前の枝があるとき、操作の後の枝の ID を求める', () => {
  const code = chart('r', '  B', '    D', '  新', '  C');
  const idsAfter = (source: string, op: GraphOperation) => {
    const after = graphOf(run(source, op) as string);
    return { after, ...branchIdsAfter(graphOf(source), after, op) };
  };

  it('前の枝より上に足しても、足した枝を返す', () => {
    for (const op of [sibling('n:D', '新'), child('n:B', '新')]) {
      const { after, added, kept } = idsAfter(code, op);
      expect(added).toBe('n:新');
      expect(after.mindmap?.places['n:新']?.parent).toBe('n:B');
      expect(kept.get('n:新')).toBe('n:新@2');
    }
    expect(idsAfter(code, child('n:C', '新')).added).toBe('n:新@2');
  });

  it('移した枝と、名前を変えた枝と、消した後に残る枝を追う', () => {
    const twice = chart('r', '  B', '    新', '  新', '    x', '  C');
    expect(idsAfter(twice, move('n:新', 'n:C')).kept.get('n:新')).toBe('n:新@2');
    expect(idsAfter(twice, move('n:新', 'n:C')).kept.get('n:新@2')).toBe('n:新');
    expect(idsAfter(twice, rename('n:新', 'y')).kept.get('n:新@2')).toBe('n:新');
    const removed = idsAfter(twice, remove('n:新'));
    expect(removed.kept.has('n:新')).toBe(false);
    expect(removed.kept.get('n:新@2')).toBe('n:新');
    expect(removed.added).toBeNull();
  });
});

// @verifies SPEC-MIND-003 SPEC-MIND-006
describe('IT-MMRENAME 枝の文字を変える', () => {
  it('形の中の文字だけを書き換える', () => {
    expect(run(SOURCE, rename('n:A', '新 しい'))).toBe(
      chart('root((中心))', '  A["新 しい"]', '    B', '  C'),
    );
    expect(run(SOURCE, rename('n:root', 'まん中'))).toBe(
      chart('root(("まん中"))', '  A[四角]', '    B', '  C'),
    );
  });

  it('形のない枝は、そのまま書ければそのまま、書けなければ四角にする', () => {
    expect(run(SOURCE, rename('n:B', 'ビー'))).toBe(
      chart('root((中心))', '  A[四角]', '    ビー', '  C'),
    );
    expect(run(SOURCE, rename('n:B', 'a(b)'))).toBe(
      chart('root((中心))', '  A[四角]', '    B["a(b)"]', '  C'),
    );
  });

  it('空にはできない', () => {
    expect(run(SOURCE, rename('n:A', ' '))).toEqual(refused);
  });
});

// @verifies SPEC-MIND-004 SPEC-MIND-006
describe('IT-MMMOVE 枝を移す', () => {
  it('下の枝と一緒に、新しい親のいちばん下の子にする', () => {
    expect(run(SOURCE, move('n:C', 'n:A'))).toBe(
      chart('root((中心))', '  A[四角]', '    B', '    C'),
    );
    expect(run(SOURCE, move('n:A', 'n:C'))).toBe(
      chart('root((中心))', '  C', '    A[四角]', '      B'),
    );
  });

  it('線を引くと、引いた先の枝を、引いた元の枝の下へ移す', () => {
    expect(run(SOURCE, connect('n:A', 'n:C'))).toBe(
      chart('root((中心))', '  A[四角]', '    B', '    C'),
    );
  });

  it('アイコンとコメントも一緒に移す', () => {
    const source = chart('r', '  a', '  ::icon(x)', '    %% メモ', '    b', '  c');
    expect(run(source, move('n:a', 'n:c'))).toBe(
      chart('r', '  c', '    a', '    ::icon(x)', '      %% メモ', '      b'),
    );
  });

  it('根や、自分の下へは移せない', () => {
    expect(run(SOURCE, move('n:root', 'n:A'))).toEqual(refused);
    expect(run(SOURCE, move('n:A', 'n:B'))).toEqual(refused);
    expect(run(SOURCE, move('n:A', 'n:A'))).toEqual(refused);
  });

  it('今の親へ移しても、何も変えない', () => {
    expect(run(SOURCE, move('n:A', 'n:root'))).toBe(SOURCE);
  });
});

// @verifies SPEC-MIND-011 SPEC-MIND-006
describe('IT-MMSWAP 2 つの枝の場所を入れ替える', () => {
  it('親と子を入れ替え、下の枝はもとの場所に残す', () => {
    const source = chart('Root', '  A', '    c', '      B', '        x', '      y', '    C');
    const swapped = chart('Root', '  A', '    B', '      c', '        x', '      y', '    C');
    expect(run(source, swap('n:c', 'n:B'))).toBe(swapped);
    // 選んだ順番によらず、もう一度入れ替えると元に戻る
    expect(run(source, swap('n:B', 'n:c'))).toBe(swapped);
    expect(run(swapped, swap('n:c', 'n:B'))).toBe(source);
  });

  it('同じ親の枝、離れた枝、根とも入れ替える', () => {
    expect(run(SOURCE, swap('n:A', 'n:C'))).toBe(
      chart('root((中心))', '  C', '    B', '  A[四角]'),
    );
    expect(run(SOURCE, swap('n:B', 'n:C'))).toBe(
      chart('root((中心))', '  A[四角]', '    C', '  B'),
    );
    expect(run(SOURCE, swap('n:root', 'n:B'))).toBe(
      chart('B', '  A[四角]', '    root((中心))', '  C'),
    );
  });

  it('形・アイコン・クラスは枝と一緒に移し、ほかのコメントは残す', () => {
    const source = chart(
      'r',
      '  a[甲]',
      '  ::icon(x)',
      '  :::hot',
      '    %% メモ',
      '    b((乙))',
      '  c',
    );
    expect(run(source.replaceAll('\n', '\r\n'), swap('n:a', 'n:b'))).toBe(
      chart(
        'r',
        '  b((乙))',
        '    %% メモ',
        '    a[甲]',
        '    ::icon(x)',
        '    :::hot',
        '  c',
      ).replaceAll('\n', '\r\n'),
    );
  });

  it('同じ名前の枝も、取り違えずに入れ替える', () => {
    const source = chart('r', '  A[一]', '    x', '  A[二]');
    expect(run(source, swap('n:A', 'n:A@2'))).toBe(chart('r', '  A[二]', '    x', '  A[一]'));
  });

  it('同じ枝やない枝とは入れ替えず、ほかの所が変わる書き換えは見つけて断る', () => {
    expect(run(SOURCE, swap('n:A', 'n:A'))).toEqual(refused);
    expect(run(SOURCE, swap('n:A', 'n:Z'))).toEqual(refused);
    const [before, after] = [SOURCE, chart('root((中心))', '  C', '    B', '  A(四角)')].map(
      graphOf,
    );
    if (before && after)
      expect(isExpectedMindmapEdit(before, after, swap('n:A', 'n:C'))).toBe(false);
    expect(
      planEdit('flowchart LR\n  A --> B', graphOf('flowchart LR\n  A --> B'), swap('A', 'B')),
    ).toEqual(refused);
  });
});

// @verifies SPEC-MIND-005 SPEC-MIND-006
describe('IT-MMREMOVE 枝を消す', () => {
  it('下の枝も一緒に消す', () => {
    expect(run(SOURCE, remove('n:A'))).toBe(chart('root((中心))', '  C'));
    expect(run(SOURCE, remove('n:B', 'n:A'))).toBe(chart('root((中心))', '  C'));
  });

  it('根は消せない', () => {
    expect(run(SOURCE, remove('n:root'))).toEqual(refused);
  });

  it('線だけは消せない', () => {
    expect(run(SOURCE, { kind: 'remove', nodeIds: [], edgeIds: ['edge:n:A'] })).toEqual(refused);
  });
});

// @verifies SPEC-MIND-006
describe('IT-MMANY どんなマインドマップでも、操作したところだけが変わる', () => {
  const label = fc.oneof(
    fc.string({ unit: 'grapheme', maxLength: 8 }),
    fc.string({ unit: fc.constantFrom(...'a;:#&<>"`%$\\n {}[]()*-|\n'), maxLength: 10 }),
    fc.constantFrom('::icon(x)', ':::a', '%%', '#quot;', 'end', '))b((', '-', '<br>'),
  );
  const name = fc.constantFrom(
    'A',
    'B',
    'C',
    'A[四角]',
    'B("角 丸")',
    'C((丸))',
    '"D e"',
    'E{{六}}',
  );
  /** 字下げの深さを、前の行より 1 段深いまでにする */
  const tree = fc
    .array(
      fc.tuple(fc.nat(3), name, fc.constantFrom('', '', '', '::icon(x)', '%% メモ', ':::hot')),
      {
        minLength: 1,
        maxLength: 8,
      },
    )
    .map((rows) => {
      let depth = 0;
      return rows.flatMap(([d, n, extra], i) => {
        depth = i === 0 ? 0 : Math.min(Math.max(1, d), depth + 1);
        return [`${'  '.repeat(depth)}${n}`, ...(extra ? [`${'  '.repeat(depth)}${extra}`] : [])];
      });
    });
  const source = fc
    .tuple(tree, fc.constantFrom('\n', '\r\n'), fc.constantFrom('  ', '\t', '    '))
    .map(([lines, eol, unit]) =>
      chart(
        ...lines.map((l) => l.replace(/^(?: {2})*/, (s) => unit.repeat(s.length / 2))),
      ).replaceAll('\n', eol),
    );

  it('書き換えた本文を読み直すと、操作で決まる図と一致する', async () => {
    let accepted = 0;
    let refusedCount = 0;
    const runs = fc.record({ text: source, n: fc.nat(), m: fc.nat(), kind: fc.nat(6), label });
    await fc.assert(
      fc.property(runs, ({ text, n, m, kind, label: written }) => {
        const before = mermaidParser.parse(text);
        fc.pre(!hasErrors(before));
        const { graph } = before;
        const node = graph.nodes[n % graph.nodes.length];
        const other = graph.nodes[m % graph.nodes.length];
        if (!node || !other) return;
        const ops: GraphOperation[] = [
          rename(node.id, written),
          child(node.id, written),
          sibling(node.id, written),
          move(node.id, other.id),
          remove(node.id),
          connect(node.id, other.id),
          swap(node.id, other.id),
        ];
        const op = ops[kind];
        if (!op) return;
        const plan = planEdit(text, graph, op);
        if (!plan.ok) return;
        const result = applyEdits(text, plan.edits);
        const after = mermaidParser.parse(result);
        // 読み直して違っていれば、画面では断る。そうなるのは、まれでなければならない
        if (hasErrors(after) || !isExpectedMindmapEdit(graph, after.graph, op)) {
          refusedCount++;
          return;
        }
        accepted++;
        expect(result.replaceAll('\r\n', '').includes('\n')).toBe(
          text.replaceAll('\r\n', '').includes('\n'),
        );
      }),
      { numRuns: 2000 },
    );
    expect(accepted).toBeGreaterThan(800);
    expect(refusedCount).toBeLessThan(accepted / 20);
  });
});
