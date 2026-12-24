import { describe, expect, it } from 'vitest';
import { toSvg } from '../application/diagram-svg.ts';
import { unsupportedNotes } from '../application/diagram-view.ts';
import { isExpectedEdit, isGroupEdit } from '../application/edit-check.ts';
import type { Box, GraphSizes } from '../application/layout-engine.ts';
import type { FlowGraph } from '../domain/graph.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidLayout } from './mermaid-layout.ts';
import { mermaidParser } from './mermaid-parser.ts';
import { mermaidRenderer } from './mermaid-renderer.ts';

const swimlane = (...lines: string[]) =>
  ['swimlane LR', ...lines.map((l) => `  ${l}`), ''].join('\n');
const read = (source: string) => {
  const { graph, problems } = mermaidParser.parse(source);
  expect(problems).toEqual([]);
  return graph;
};
/** 操作した後の本文。断られたら、その理由 */
function edit(source: string, op: GraphOperation): string {
  const graph = read(source);
  const plan = planEdit(source, graph, op);
  if (!plan.ok) return `断る: ${typeof plan.reason === 'string' ? plan.reason : plan.reason.ja}`;
  const after = applyEdits(source, plan.edits);
  const outcome = mermaidParser.parse(after);
  if (outcome.problems.length > 0) return `誤り: ${after}`;
  // 画面と同じ所だけを、読み直して確かめる
  if (op.kind !== 'remove' && !isGroupEdit(graph, op)) return after;
  return isExpectedEdit(graph, outcome.graph, op) ? after : `違う図: ${after}`;
}
const place = (lane: string | null, ...nodeIds: string[]): GraphOperation => ({
  kind: 'placeInLane',
  nodeIds,
  lane,
});
const move = (frameId: string, by: -1 | 1): GraphOperation => ({ kind: 'moveLane', frameId, by });
const sizesOf = (graph: FlowGraph): GraphSizes => ({
  nodes: new Map(graph.nodes.map((n) => [n.id, { width: 80, height: 40 }])),
  edgeLabels: new Map(
    graph.edges.filter((e) => e.label).map((e) => [e.id, { width: 30, height: 20 }]),
  ),
  frameTitles: new Map(
    graph.frames.filter((f) => f.title).map((f) => [f.id, { width: 60, height: 20 }]),
  ),
});
const layout = (source: string) => {
  const graph = read(source);
  return { graph, result: mermaidLayout.layout(graph, sizesOf(graph)) };
};
const holds = (outer: Box | undefined, inner: Box | undefined) =>
  !!outer &&
  !!inner &&
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

const WORK = swimlane(
  'subgraph sales[営業]',
  '  A[受注] --> B{在庫?}',
  'end',
  '%% 倉庫のメモ',
  'subgraph store[倉庫]',
  '  C[出荷]',
  '  subgraph check[検品]',
  '    D[確認]',
  '  end',
  'end',
  'subgraph empty[経理]',
  'end',
  'X[客] --> A',
  'B -->|あり| C',
  'C --> D',
);

// @verifies SPEC-SWIMLANE-001 SPEC-SWIMLANE-006
describe('IT-SWIMREAD スイムレーン図を読む', () => {
  it.each(['swimlane', 'swimlane-beta', 'swimlane TD', 'swimlane-beta LR'])(
    '%s のいちばん外側の枠だけをレーンにする',
    (header) => {
      const { frames, swimlane } = read(WORK.replace('swimlane LR', header));
      expect(frames.map((f) => [f.id, f.kind, f.title, f.parent, f.nodeIds])).toEqual([
        ['sales', 'lane', '営業', null, ['B', 'A']],
        ['store', 'lane', '倉庫', null, ['C']],
        ['check', 'subgraph', '検品', 'store', ['D']],
        ['empty', 'lane', '経理', null, []],
      ]);
      expect(swimlane).toBeDefined();
    },
  );

  it('フローチャートの枠は、レーンにしない', () => {
    const { frames, swimlane } = read(WORK.replace('swimlane LR', 'flowchart LR'));
    expect(frames.every((f) => f.kind === 'subgraph')).toBe(true);
    expect(swimlane).toBeUndefined();
  });

  it('2 つのレーンに書かれたノードは先のレーンに入れ、図に使われない指定と一緒に知らせる', () => {
    const graph = read(
      swimlane(
        ...['subgraph a[甲]', '  A[受注]', 'end'],
        ...['subgraph b[乙]', '  direction TB', '  A', '  B@{ x: 10, y: 20 }', 'end'],
      ),
    );
    expect(graph.frames.map((f) => f.nodeIds)).toEqual([['A'], ['B']]);
    expect(graph.nodes.every((n) => n.position.value === null)).toBe(true);
    expect(unsupportedNotes(graph)).toMatchObject([
      { ja: '「受注」は 2 つ以上のレーンに書かれているので、先に書いた「甲」に出ます' },
      { ja: 'スイムレーン図では、subgraph の中の direction は使われません' },
      { ja: 'スイムレーン図では、ノードの位置の指定は使われません' },
    ]);
    expect(unsupportedNotes(read(WORK))).toEqual([]);
  });
});

// @verifies SPEC-SWIMLANE-001 SPEC-SWIMLANE-002
describe('IT-SWIMLAYOUT スイムレーン図の配置', () => {
  it.each([
    ['LR', 'y'],
    ['RL', 'y'],
    ['TB', 'x'],
    ['TD', 'x'],
    ['BT', 'x'],
  ] as const)('%s では、レーンを書いた順にすき間なく並べ、中身を入れる', (direction, axis) => {
    const { graph, result } = layout(WORK.replace('LR', direction));
    const frame = (id: string) => result.frames.get(id);
    const lanes = [result.looseLane, frame('sales'), frame('store'), frame('empty')];
    const [length, side] =
      axis === 'y' ? (['width', 'height'] as const) : (['height', 'width'] as const);
    lanes.forEach((lane, i) => {
      if (!lane) throw new Error('レーンがない');
      const next = lanes[i + 1];
      expect(lane[length]).toBeCloseTo(lanes[0]?.[length] ?? 0);
      if (next) expect(next[axis]).toBeCloseTo(lane[axis] + lane[side]);
      expect(holds(lane, lane.band)).toBe(true);
    });
    const node = (id: string) => result.nodes.get(id);
    for (const [lane, id] of [
      ...[[frame('sales'), 'A'] as const, [frame('sales'), 'B'] as const],
      ...[[frame('store'), 'C'] as const, [frame('check'), 'D'] as const],
      [result.looseLane, 'X'] as const,
    ])
      expect(holds(lane, node(id)), id).toBe(true);
    expect(holds(frame('store'), frame('check'))).toBe(true);
    expect(frame('sales')?.turned ?? false).toBe(axis === 'y');
    for (const e of graph.edges) expect(result.edges.get(e.id)?.points.length).toBeGreaterThan(1);
    expect(
      result.edges.get(graph.edges.find((e) => e.label)?.id ?? '')?.labelCenter,
    ).not.toBeNull();
  });

  it('レーンの外にノードがなければ、題のないレーンを作らない', () => {
    const { result } = layout(swimlane('subgraph a', '  A --> B', 'end'));
    expect(result.looseLane).toBeUndefined();
  });

  it('レーンが 1 つもなくても、ノードを配置する', () => {
    const { result } = layout(swimlane('A --> B'));
    expect(result.looseLane).toBeDefined();
    expect(result.nodes.size).toBe(2);
    expect(mermaidLayout.layout(read('swimlane\n'), sizesOf(read('swimlane\n'))).nodes.size).toBe(
      0,
    );
  });
});

// @verifies SPEC-SWIMLANE-003 SPEC-SWIMLANE-007
describe('IT-SWIMLANE レーンを足し、改名し、外し、並べ替える', () => {
  it('空のレーンを、いちばん後ろに足す', () => {
    const op: GraphOperation = { kind: 'wrapNodes', nodeIds: [], frameId: 'N1', title: '監査' };
    expect(edit(WORK, op)).toBe(`${WORK.trimEnd()}\n  subgraph N1[監査]\n  end\n`);
    expect(edit('swimlane\n', op)).toBe('swimlane\n  subgraph N1[監査]\n  end\n');
    expect(edit('flowchart TD\n  A\n', op)).toBe('断る: 囲むものが本文にありません');
  });

  it('レーンの外のノードを囲むと、新しいレーンになる', () => {
    const op: GraphOperation = { kind: 'wrapNodes', nodeIds: ['X'], frameId: 'N1', title: '客' };
    expect(edit(WORK, op)).toBe(`${WORK.trimEnd()}\n  subgraph N1[客]\n    X\n  end\n`);
  });

  it('題を変え、中にノードを足す', () => {
    expect(edit(WORK, { kind: 'relabelFrame', frameId: 'store', label: '物流' })).toBe(
      WORK.replace('store[倉庫]', 'store[物流]'),
    );
    const add = { kind: 'addNode', nodeId: 'N1', label: '請求', shape: 'rectangle' } as const;
    expect(edit(WORK, { ...add, parent: 'empty' })).toBe(
      WORK.replace('empty[経理]\n', 'empty[経理]\n    N1[請求]\n'),
    );
  });

  it('レーンを外しても、中のノードと矢印は残る', () => {
    const after = edit(WORK, { kind: 'removeFrame', frameId: 'sales' });
    expect(after).toBe(
      WORK.replace(
        '  subgraph sales[営業]\n    A[受注] --> B{在庫?}\n  end\n',
        '  A[受注] --> B{在庫?}\n',
      ),
    );
  });

  // @verifies SPEC-SWIMLANE-004
  it('となりのレーンと入れ替え、間のコメントは動かさない', () => {
    const sales = 'subgraph sales[営業]\n    A[受注] --> B{在庫?}\n  end';
    const store =
      'subgraph store[倉庫]\n    C[出荷]\n    subgraph check[検品]\n      D[確認]\n    end\n  end';
    const after = WORK.replace(sales, '@').replace(store, sales).replace('@', store);
    expect(edit(WORK, move('sales', 1))).toBe(after);
    expect(edit(WORK, move('store', -1))).toBe(after);
    expect(edit(after, move('sales', -1))).toBe(WORK);
  });

  it('題に空白があって ID のないレーンも、入れ替えられる', () => {
    const source = swimlane('subgraph 営業 部', '  A', 'end', 'subgraph 倉 庫', '  B', 'end');
    const [first] = read(source).frames;
    expect(edit(source, move(first?.id ?? '', 1))).toBe(
      swimlane('subgraph 倉 庫', '  B', 'end', 'subgraph 営業 部', '  A', 'end'),
    );
  });

  it('端のレーン・中の枠・2 か所に書いたノード・linkStyle があるときは、理由を示して断る', () => {
    expect(edit(WORK, move('sales', -1))).toBe('断る: これより先には動かせません');
    expect(edit(WORK, move('empty', 1))).toBe('断る: これより先には動かせません');
    expect(edit(WORK, move('check', 1))).toBe(
      '断る: 並べ替えられるのは、いちばん外側のレーンだけです',
    );
    const shared = swimlane('subgraph a', '  A[受注]', 'end', 'subgraph b', '  A', '  B', 'end');
    expect(edit(shared, move('a', 1))).toBe(
      '断る: 「受注」は両方のレーンに書かれているので、入れ替えると別のレーンに移ります。先に、片方の記述をコードで消してください',
    );
    const styled = swimlane(
      ...['subgraph a', '  A --> B', 'end', 'subgraph b', '  C --> D', 'end'],
      'linkStyle 0 stroke:red',
    );
    expect(edit(styled, move('a', 1))).toBe(
      '断る: 矢印の順番が変わり、linkStyle の番号が別の矢印を指すようになります。コードで変えてください',
    );
  });
});

// @verifies SPEC-SWIMLANE-005 SPEC-SWIMLANE-007
describe('IT-SWIMPLACE ノードを別のレーンへ移す', () => {
  it('単独の行は、書いたまま移す', () => {
    expect(edit(WORK, place('empty', 'C'))).toBe(
      WORK.replace('    C[出荷]\n', '').replace('empty[経理]\n', 'empty[経理]\n    C[出荷]\n'),
    );
  });

  it('矢印の文に書かれていれば、文をレーンの外に出し、ほかのノードの所属を残す', () => {
    expect(edit(WORK, place('store', 'A'))).toBe(
      WORK.replace(
        '    A[受注] --> B{在庫?}\n  end\n',
        '    B\n  end\n  A[受注] --> B{在庫?}\n',
      ).replace('      D[確認]\n    end\n', '      D[確認]\n    end\n    A\n'),
    );
  });

  it('両端を一緒に移し、入れ子の枠からも出す', () => {
    expect(edit(WORK, place('empty', 'A', 'B', 'D'))).toBe(
      WORK.replace('    A[受注] --> B{在庫?}\n  end\n', '  end\n  A[受注] --> B{在庫?}\n')
        .replace('      D[確認]\n', '')
        .replace('empty[経理]\n', 'empty[経理]\n    D[確認]\n    A\n    B\n'),
    );
  });

  it('レーンの外のノードを中へ、中のノードを外へ移す', () => {
    expect(edit(WORK, place('sales', 'X'))).toBe(WORK.replace('B{在庫?}\n', 'B{在庫?}\n    X\n'));
    expect(edit(WORK, place(null, 'D'))).toBe(
      WORK.replace('      D[確認]\n    end\n  end\n', '    end\n  end\n  D[確認]\n'),
    );
    const bare = swimlane('subgraph a', '  A', 'end', 'A --> B');
    expect(edit(bare, place(null, 'A'))).toBe(swimlane('subgraph a', 'end', 'A --> B'));
  });

  it('同じレーンへ移すときは、何も変えない', () => {
    expect(edit(WORK, place('store', 'C', 'D'))).toBe(WORK);
  });

  it('2 つのレーンに書かれていれば、移す先だけに残す', () => {
    const source = swimlane(
      ...['subgraph a', '  A[受注]', '  B', 'end'],
      ...['subgraph b', '  A', 'end', 'subgraph c', '  C', 'end'],
    );
    expect(edit(source, place('b', 'A'))).toBe(
      source.replace('    A[受注]\n', '').replace('    A\n', '    A\n    A[受注]\n'),
    );
    expect(edit(source, place('c', 'A'))).toBe(
      source
        .replace('    A[受注]\n', '')
        .replace('    A\n', '')
        .replace('    C\n', '    C\n    A[受注]\n    A\n'),
    );
  });

  it('安全に書き換えられないときは、理由を示して断る', () => {
    expect(edit(WORK, place('none', 'A'))).toBe('断る: レーンが本文にありません');
    expect(edit(WORK, place('check', 'A'))).toBe('断る: レーンが本文にありません');
    expect(edit(WORK, place('sales', 'none'))).toBe('断る: ノード none が本文にありません');
    const styled = swimlane(
      ...['subgraph a', '  A --> B', '  B --> C', 'end', 'subgraph b', '  D', 'end'],
      'linkStyle 0 stroke:red',
    );
    expect(edit(styled, place('b', 'A'))).toBe(
      '断る: 矢印の順番が変わり、linkStyle の番号が別の矢印を指すようになります。コードで変えてください',
    );
    expect(edit(styled, place('b', 'C'))).not.toMatch(/^(断る|違う図|誤り)/);
    expect(edit(WORK, { kind: 'moveNode', nodeId: 'A', to: { x: 1, y: 2 } })).toBe(
      '断る: スイムレーン図の位置は自動で決まります。別のレーンの上で離すと、そのレーンに移ります',
    );
    for (const op of [place('a', 'A'), move('a', 1)])
      expect(edit('flowchart TD\n  A\n', op)).toBe('断る: スイムレーン図で使う操作です');
  });
});

const SOURCES = [
  WORK,
  WORK.replace('LR', 'TB'),
  // 1 つの文に多くのノードがあり、同じノードがあちこちに現れる
  swimlane(
    ...['subgraph a [甲 の列]', '  A & B --> C -->|x| D', '  A --> E:::hot', 'end'],
    ...['subgraph b', '  F; G[庚]; H', '  F --> A', 'end'],
    ...['classDef hot fill:#f00', 'style A fill:#0f0', 'click G "https://example.com"'],
    ...['D -.-> F', 'G ==> H', 'A[後で付けた名前]'],
  ),
  // 共有したノード、番号の指定、途中のコメント、枠への線
  swimlane(
    ...['A[先]', '%% 一', 'subgraph a', '  %% 二', '  A --> B', '  C', 'end', '%% 三'],
    ...['subgraph b', '  direction TB', '  subgraph in', '    B --> D', '  end', '  C', 'end'],
    ...['subgraph c', 'end', 'a --> c', 'D --> A', 'linkStyle 1,3 stroke:red'],
  ),
  // ID のないレーンと、字下げのないもの
  'swimlane RL\nsubgraph 営業 部\nA["受 注"]-->B\nend\nsubgraph 倉 庫\nC@{ shape: diamond, label: "判断" }\nD@{ x: 1, y: 2 }\nend\nB-->C\nclass A,B hot\nclassDef hot fill:#f00',
];

function operations(source: string): GraphOperation[] {
  const { nodes, edges, frames } = read(source);
  const lanes = frames.filter((f) => f.parent === null).map((f) => f.id);
  const ids = nodes.map((n) => n.id);
  const sets = [...ids.map((id) => [id]), ...ids.slice(1).map((id, i) => [ids[i] ?? id, id]), ids];
  return [
    ...sets.flatMap((s) => [...lanes, null].map((lane) => place(lane, ...s))),
    ...lanes.flatMap((id) => [move(id, -1), move(id, 1)]),
    ...sets.map(
      (nodeIds): GraphOperation => ({ kind: 'wrapNodes', nodeIds, frameId: 'N9', title: '新' }),
    ),
    ...frames.flatMap(({ id }): GraphOperation[] => [
      { kind: 'removeFrame', frameId: id },
      { kind: 'relabelFrame', frameId: id, label: '新しい題' },
      { kind: 'addNode', nodeId: 'N9', label: '新', shape: 'circle', parent: id },
    ]),
    ...sets.map((nodeIds): GraphOperation => ({ kind: 'remove', nodeIds, edgeIds: [] })),
    ...edges.map((e): GraphOperation => ({ kind: 'remove', nodeIds: [], edgeIds: [e.id] })),
    { kind: 'wrapNodes', nodeIds: [], frameId: 'N9', title: '新' },
  ];
}

// @verifies SPEC-SWIMLANE-004 SPEC-SWIMLANE-005 SPEC-SWIMLANE-007
describe('IT-SWIMALL スイムレーン図に、できる操作をすべてかける', () => {
  it.each(SOURCES.flatMap((s) => [s, s.replaceAll('\n', '\r\n')]))(
    '正しく書き換えるか理由を示して断り、コメントと改行を保つ',
    (source) => {
      const comments = (s: string) => (s.match(/%%.*/g) ?? []).map((c) => c.trim());
      for (const op of operations(source)) {
        const after = edit(source, op);
        const shown = JSON.stringify(op);
        expect(after, shown).not.toMatch(/^(誤り|違う図)/);
        if (after.startsWith('断る')) continue;
        expect(comments(after), shown).toEqual(comments(source));
        if (source.includes('\r')) expect(after.replaceAll('\r\n', ''), shown).not.toContain('\n');
      }
    },
  );
});

// @verifies SPEC-SWIMLANE-008
describe('IT-SWIMRENDER スイムレーン図を描く', () => {
  it('本物の Mermaid で、レーンを帯として描く', async () => {
    const { svg, notes } = await mermaidRenderer.render(WORK);
    for (const part of ['営業', '倉庫', '検品', '経理', '受注', 'あり', '客'])
      expect(svg).toContain(part);
    // 3 つのレーンと、題のないレーン
    expect(svg.match(/class="swimlane-title"/g)).toHaveLength(4);
    expect(notes).toEqual([]);
    const shared = swimlane('subgraph a', '  A', 'end', 'subgraph b', '  A', '  B', 'end');
    expect((await mermaidRenderer.render(shared)).notes).toMatchObject([
      { ja: '2 つ以上のレーンに書かれたノードがあり、先に書いたレーンに出ています' },
    ]);
  });

  it('画像には、題のないレーンと、横に倒した題も描く', () => {
    const { graph, result } = layout(WORK);
    const { svg } = toSvg(graph, result, { fontFamily: 'x', edgeLabels: new Map() });
    expect(svg.match(/rotate\(-90/g)).toHaveLength(3);
    const flat = layout(WORK.replace('LR', 'TB'));
    expect(
      toSvg(flat.graph, flat.result, { fontFamily: 'x', edgeLabels: new Map() }).svg,
    ).not.toContain('rotate(');
  });
});
