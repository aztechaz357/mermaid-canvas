import { describe, expect, it } from 'vitest';
import { unsupportedNotes } from '../application/diagram-view.ts';
import { isExpectedEdit } from '../application/edit-check.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidLayout } from './mermaid-layout.ts';
import { mermaidParser } from './mermaid-parser.ts';

const source = `block-beta
  columns 3
  A["入口"]:2 B(("丸"))
  space
  block:group:2
    columns 2
    C("処理") D{"判断"}
  end
  A --> B
`;

function graphOf(code: string) {
  const result = mermaidParser.parse(code);
  expect(result.problems.filter((p) => p.severity === 'error')).toEqual([]);
  return result.graph;
}

function run(code: string, op: GraphOperation) {
  const before = graphOf(code);
  const plan = planEdit(code, before, op);
  if (!plan.ok) return plan;
  const after = applyEdits(code, plan.edits);
  expect(isExpectedEdit(before, graphOf(after), op)).toBe(true);
  return after;
}

// @verifies SPEC-BLOCK-001 SPEC-BLOCK-002 SPEC-BLOCK-007
describe('IT-BLOCKREAD ブロック図を読む', () => {
  it('自分への線と隣の箱を飛び越す線の文字を箱の外に置く', () => {
    const graph = graphOf('block\nA B C\nA -- "retry" --> A\nA -- "skip" --> C');
    const layout = mermaidLayout.layout(graph, {
      nodes: new Map(),
      edgeLabels: new Map(),
      frameTitles: new Map(),
    });
    for (const route of layout.edges.values()) {
      const label = route.labelCenter;
      if (!label) throw new Error('文字の位置がない');
      for (const box of layout.nodes.values()) {
        expect(label.y < box.y || label.y > box.y + box.height).toBe(true);
      }
    }
  });
  it('線の種類と文字を読み、色や未対応の形を知らせる', () => {
    const graph = graphOf(
      'block\nA[("DB")] B{{"six"}}\nA -- "go" --> B\nB -.- A\nstyle A fill:red',
    );
    expect(graph.nodes.map((n) => n.shape)).toEqual(['cylinder', 'other']);
    expect(graph.edges).toMatchObject([
      { kind: 'arrow', label: 'go' },
      { kind: 'dottedLine', label: '' },
    ]);
    expect(
      unsupportedNotes(graph)
        .map((n) => n.ja)
        .join(''),
    ).toMatch(/色/);
    expect(
      unsupportedNotes(graph)
        .map((n) => n.ja)
        .join(''),
    ).toMatch(/点線/);
  });
  it('列数・幅・空きに合わせて、入れ子の箱と線を並べる', () => {
    for (const code of [source, source.replace('block-beta', 'block')]) {
      const graph = graphOf(code);
      expect(graph.nodes.map((n) => [n.id, n.label, n.shape])).toEqual([
        ['A', '入口', 'rectangle'],
        ['B', '丸', 'circle'],
        ['C', '処理', 'rounded'],
        ['D', '判断', 'diamond'],
      ]);
      expect(graph.edges).toMatchObject([{ from: 'A', to: 'B', kind: 'arrow' }]);
      expect(unsupportedNotes(graph)).toEqual([]);
      const layout = mermaidLayout.layout(graph, {
        nodes: new Map(),
        edgeLabels: new Map(),
        frameTitles: new Map(),
      });
      const a = layout.nodes.get('A');
      const b = layout.nodes.get('B');
      const c = layout.nodes.get('C');
      const d = layout.nodes.get('D');
      const group = layout.frames.get('group');
      if (!a || !b || !c || !d || !group) throw new Error('箱か枠がない');
      expect(a.width).toBeGreaterThan(b.width);
      expect(group.x).toBeGreaterThan(a.x);
      expect(group.y).toBeGreaterThan(a.y);
      expect(c.x).toBeGreaterThan(group.x);
      expect(d.x).toBeGreaterThan(c.x);
      expect(d.x + d.width).toBeLessThan(group.x + group.width);
      expect(layout.edges.size).toBe(1);
    }
  });
});

// @verifies SPEC-BLOCK-003 SPEC-BLOCK-004 SPEC-BLOCK-005 SPEC-BLOCK-006
describe('IT-BLOCKEDIT ブロック図を書き換える', () => {
  it('引用符と改行のある文字を読み戻し、ほかの行には触れない', () => {
    const code = 'block\n  A:2 B\n  %% keep\n  A --> B';
    expect(run(code, { kind: 'renameLabel', nodeId: 'A', label: 'a"b\nc' })).toBe(
      code.replace('A:2', 'A["a#quot;b<br>c"]:2'),
    );
  });
  it('点線の文字を付け外ししても、矢印の有無が変わらない', () => {
    for (const arrow of ['-.-', '-.->']) {
      const start = `block\nA ${arrow} B`;
      const op = { kind: 'relabelEdge', edgeId: 'edge:A->B', label: '確認' } as const;
      const next = start.replace(arrow, `-. "確認" ${arrow.slice(1)}`);
      expect(run(start, op)).toBe(next);
      expect(run(next, { ...op, label: '' })).toBe(start);
    }
  });
  it('枠の題を変えても、幅・中の文字・コメントを保つ', () => {
    const named = source.replace('block:group:2', 'block:group["題"]:2 %% keep');
    const op = { kind: 'relabelFrame', frameId: 'group', label: '変更' } as const;
    expect(run(named, op)).toBe(named.replace('題', '変更'));
    expect(run(source, op)).toBe(source.replace('group:2', 'group["変更"]:2'));
  });
  it('箱を消しても、別の箱の色の指定は残る', () => {
    const code = 'block\nA{{"六角"}} B\nstyle B fill:red';
    expect(run(code, { kind: 'remove', nodeIds: ['A'], edgeIds: [] })).toBe(
      'block\nB\nstyle B fill:red',
    );
  });
  it('箱を内外に足し、つなぎ、線の文字を付け外しする', () => {
    const add = { kind: 'addNode', nodeId: 'N1', shape: 'rounded', label: '新規' } as const;
    expect(run('block\n', add)).toBe('block\n  N1("新規")\n');
    expect(run(source, { ...add, parent: 'group' })).toBe(
      source.replace('  end', '    N1("新規")\n  end'),
    );
    expect(run(source, { kind: 'connect', from: 'C', to: 'D' })).toBe(`${source}  C --> D\n`);
    const edge = { kind: 'relabelEdge', edgeId: 'edge:A->B', label: '送信' } as const;
    const labeled = source.replace('-->', '-- "送信" -->');
    expect(run(source, edge)).toBe(labeled);
    expect(run(labeled, { ...edge, label: '' })).toBe(source);
    expect(run(labeled, { ...edge, label: '受信' })).toBe(labeled.replace('送信', '受信'));
  });
  it('削除した箱につながる線だけを消し、線だけの削除もできる', () => {
    const remove = { kind: 'remove', nodeIds: ['A'], edgeIds: [] } as const;
    const code = 'block\n  A B C\n  A --> B\n  B --> C\n';
    expect(run(code, remove)).toBe('block\n  B C\n  B --> C\n');
    expect(run(code, { ...remove, nodeIds: [], edgeIds: ['edge:A->B'] })).toBe(
      'block\n  A B C\n  B --> C\n',
    );
    expect(run('block\n  A --> B --> C', remove)).toBe('block\n  B --> C');
  });
  it('空きとの入れ替え、列数と幅の追加で、改行とコメントを保つ', () => {
    const code = 'block\r\n\t%% keep\r\n\tA space:2 B\r\n';
    expect(run(code, { kind: 'moveBlock', nodeId: 'A', by: 1 })).toBe(
      code.replace('A space:2', 'space:2 A'),
    );
    expect(run(code, { kind: 'resizeBlock', nodeId: 'A', width: 2 })).toBe(
      code.replace('A', 'A:2'),
    );
    expect(run(code, { kind: 'setColumns', parent: null, columns: 3 })).toBe(
      code.replace('\tA', '\tcolumns 3\r\n\tA'),
    );
    expect(run(source, { kind: 'setColumns', parent: 'group', columns: 1 })).toBe(
      source.replace('columns 2', 'columns 1'),
    );
  });
  it('危険な書き換えは理由を返し、読み直して意図しない変更を検出する', () => {
    const refuse = { ok: false, reason: { en: expect.any(String), ja: expect.any(String) } };
    expect(run(source, { kind: 'resizeBlock', nodeId: 'A', width: 0 })).toEqual(refuse);
    expect(run('block\nA --> B', { kind: 'moveBlock', nodeId: 'A', by: 1 })).toEqual(refuse);
    expect(
      run('block\nA B\nstyle A fill:red', { kind: 'remove', nodeIds: ['A'], edgeIds: [] }),
    ).toEqual(refuse);
    const op = { kind: 'renameLabel', nodeId: 'A', label: '変更' } as const;
    expect(
      isExpectedEdit(
        graphOf(source),
        graphOf(source.replace('入口', '変更').replace('space', 'space:2')),
        op,
      ),
    ).toBe(false);
  });
  it('文字・幅・順番・列数の指定だけを変える', () => {
    expect(run(source, { kind: 'renameLabel', nodeId: 'A', label: '開始' })).toBe(
      source.replace('入口', '開始'),
    );
    expect(run(source, { kind: 'resizeBlock', nodeId: 'A', width: 1 })).toBe(
      source.replace(']:2', ']:1'),
    );
    expect(run(source, { kind: 'moveBlock', nodeId: 'C', by: 1 })).toBe(
      source.replace('C("処理") D{"判断"}', 'D{"判断"} C("処理")'),
    );
    expect(run(source, { kind: 'setColumns', parent: null, columns: 4 })).toBe(
      source.replace('columns 3', 'columns 4'),
    );
  });
});
