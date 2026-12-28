import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  ALL_OPEN,
  foldBranches,
  openAbove,
  sameBranches,
  withClosed,
} from '../domain/mindmap-fold.ts';
import { mermaidParser } from './mermaid-parser.ts';

const graphOf = (...lines: string[]) => mermaidParser.parse(['mindmap', ...lines].join('\n')).graph;
const GRAPH = graphOf('  r', '    A', '      B', '        D', '      E', '    C');
const idsOf = (graph: { nodes: readonly { id: string }[] }) => graph.nodes.map((n) => n.id);

// @verifies SPEC-MIND-012
describe('IT-MMFOLD 閉じた枝の下を隠す', () => {
  it('閉じた枝の下をすべて隠し、下に枝のある枝ごとの数を返す', () => {
    const { graph, folds } = foldBranches(GRAPH, new Set(['n:A', 'n:C']));
    expect(idsOf(graph)).toEqual(['n:r', 'n:A', 'n:C']);
    expect(graph.edges.map((e) => e.to)).toEqual(['n:A', 'n:C']);
    expect([...folds]).toEqual([
      ['n:r', { isClosed: false, count: 5 }],
      ['n:A', { isClosed: true, count: 3 }],
      ['n:B', { isClosed: false, count: 1 }],
    ]);
  });
});

// @verifies SPEC-MIND-012
describe('IT-MMFOLDNO 何も隠さない図', () => {
  it('閉じた枝がない図と、ほかの図種は、そのまま返す', () => {
    expect(foldBranches(GRAPH, new Set(['n:D', 'n:ない'])).graph).toBe(GRAPH);
    const flowchart = mermaidParser.parse('flowchart LR\n  A --> B').graph;
    const folded = foldBranches(flowchart, new Set(['A']));
    expect(folded.graph).toBe(flowchart);
    expect(folded.folds.size).toBe(0);
  });
});

// @verifies SPEC-MIND-013 SPEC-MIND-014
describe('IT-MMFOLDOPEN 隠れた枝を見せる', () => {
  it('枝が見えるように上の枝だけを開き、名前が変わった枝は同じ順番の枝とみなす', () => {
    const closed = new Set(['n:A', 'n:B', 'n:D', 'n:r']);
    expect([...openAbove(GRAPH, closed, 'n:B')]).toEqual(['n:B', 'n:D']);
    // 変わらなければ、同じものを返す
    const other = new Set(['n:C']);
    expect(openAbove(GRAPH, other, 'n:D')).toBe(other);
    const kept = new Map(
      ['n:r', 'n:A', 'n:B', 'n:D', 'n:C'].map((id) => [id, id === 'n:B' ? 'n:改名' : id]),
    );
    expect([...sameBranches(kept, new Set(['n:B', 'n:C']))]).toEqual(['n:改名', 'n:C']);
    // 消えた枝は、元に戻したときのために残す。同じ ID をほかの枝が使っていれば外す
    expect([...sameBranches(kept, new Set(['n:E']))]).toEqual(['n:E']);
    expect([...sameBranches(new Map([['n:x@2', 'n:x']]), new Set(['n:x']))]).toEqual([]);
  });
});

// @verifies SPEC-MIND-016
describe('IT-MMFOLDPACK 詰めた枝を覚える', () => {
  it('開いた枝は詰めた枝から外し、もう一度閉じても詰めない', () => {
    const packed = { closed: new Set(['n:A', 'n:B']), packed: new Set(['n:A', 'n:B']) };
    const opened = withClosed(packed, new Set(['n:B']));
    expect(opened).toEqual({ closed: new Set(['n:B']), packed: new Set(['n:B']) });
    const again = withClosed(opened, new Set(['n:A', 'n:B']));
    expect([...again.packed]).toEqual(['n:B']);
    // 並べる図が変わらなければ、並べ直さないように同じものを返す
    expect(again.packed).toBe(opened.packed);
    expect(withClosed(ALL_OPEN, ALL_OPEN.closed)).toBe(ALL_OPEN);
  });
});

// @verifies SPEC-MIND-012
describe('IT-MMFOLDANY どの枝を閉じても図が壊れない', () => {
  it('どの枝を閉じても、残る枝の親は残り、見える枝と隠れた枝の数が合う', async () => {
    const depths = fc.array(fc.nat(5), { maxLength: 20 });
    await fc.assert(
      fc.property(depths, fc.array(fc.nat(20)), (steps, picks) => {
        let depth = 0;
        const lines = steps.map((step, i) => {
          depth = Math.min(step, depth) + 1;
          return `${'  '.repeat(depth + 1)}n${i}`;
        });
        const all = graphOf('  root', ...lines);
        const ids = idsOf(all);
        const closed = new Set(picks.flatMap((p) => ids[p] ?? []));
        const { graph, folds } = foldBranches(all, closed);
        const shown = new Set(idsOf(graph));
        for (const { from, to } of graph.edges) expect(shown.has(from) && shown.has(to)).toBe(true);
        expect(graph.edges).toHaveLength(graph.nodes.length - 1);
        const hidden = [...folds].filter(([id, f]) => f.isClosed && shown.has(id));
        expect(hidden.reduce((sum, [, f]) => sum + f.count, shown.size)).toBe(ids.length);
      }),
      { numRuns: 500 },
    );
  });
});
