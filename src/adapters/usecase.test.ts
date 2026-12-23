import { describe, expect, it } from 'vitest';
import { unsupportedNotes } from '../application/diagram-view.ts';
import { isExpectedEdit } from '../application/edit-check.ts';
import type { UsecaseArrow } from '../domain/graph.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';
import { mermaidRenderer } from './mermaid-renderer.ts';

const usecase = (...lines: string[]) => ['usecase', ...lines.map((l) => `  ${l}`), ''].join('\n');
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
  return isExpectedEdit(graph, outcome.graph, op) ? after : `違う図: ${after}`;
}
const remove = (nodeIds: string[], edgeIds: string[] = []): GraphOperation => ({
  kind: 'remove',
  nodeIds,
  edgeIds,
});
const edgeId = (source: string, at = 0) => read(source).edges[at]?.id ?? '';

const SHOP = usecase(
  'actor User("客")',
  'actor Admin',
  '',
  'systemBoundary shop["店"]',
  '  Buy("買う")',
  '  %% 中のメモ',
  '  Report[売上を見る]',
  'end',
  'User --> Buy',
  'Admin -- "毎日" --- Report',
  'Buy ..> : include Login',
  'Coupon ..> : extend Buy',
  'Admin --|> User',
);

// @verifies SPEC-USECASE-001 SPEC-USECASE-002 SPEC-USECASE-007
describe('IT-USECASEREAD ユースケース図を読む', () => {
  it('アクター・楕円・四角・境界を区別し、宣言のない端は楕円にする', () => {
    const { nodes, frames, direction } = read(SHOP);
    expect(nodes.map((n) => [n.id, n.shape, n.label])).toEqual([
      ['User', 'actor', '客'],
      ['Admin', 'actor', 'Admin'],
      ['Buy', 'circle', '買う'],
      ['Report', 'rectangle', '売上を見る'],
      ['Login', 'circle', 'Login'],
      ['Coupon', 'circle', 'Coupon'],
    ]);
    expect(frames).toMatchObject([
      { id: 'shop', title: '店', parent: null, nodeIds: ['Buy', 'Report'] },
    ]);
    expect(direction).toBe('LR');
  });

  it('関係の線の種類・文字・長さを読む', () => {
    const { edges } = read(SHOP);
    expect(edges.map((e) => [e.from, e.to, e.usecase?.arrow, e.label, e.length])).toEqual([
      ['User', 'Buy', 'point', '', 1],
      ['Admin', 'Report', 'line', '毎日', 2],
      ['Buy', 'Login', 'include', '«include»', 1],
      ['Coupon', 'Buy', 'extend', '«extend»', 1],
      ['Admin', 'User', 'generalization', '', 1],
    ]);
    const all = read(usecase('A <-- B', 'A --o B', 'A o-- B', 'A --x B', 'A x-- B')).edges;
    expect(all.map((e) => [e.relation?.start, e.relation?.end])).toEqual([
      ['dependency', 'none'],
      ['none', 'dot'],
      ['dot', 'none'],
      ['none', 'cross'],
      ['cross', 'none'],
    ]);
  });

  it('見出しの別名・前置き・引用符だけの名前・CRLF も読む', () => {
    const source = '---\ntitle: T\n---\n%% c\nusecase-beta\n  A --> "Reset password"\n';
    for (const s of [source, source.replaceAll('\n', '\r\n')])
      expect(read(s).nodes.map((n) => [n.id, n.label])).toEqual([
        ['A', 'A'],
        ['Reset_password', 'Reset password'],
      ]);
  });

  it('図に出ない指定を知らせ、何もなければ知らせない', () => {
    const notes = (...lines: string[]) =>
      unsupportedNotes(read(usecase(...lines))).map((t) => (typeof t === 'string' ? t : t.ja));
    expect(notes('actor A', 'A --> B')).toEqual([]);
    expect(notes('actor A@{ type: hollow }')).toEqual([expect.stringContaining('アクターの種類')]);
    expect(notes('A("a")@{ business: true }')).toEqual([expect.stringContaining('business')]);
    expect(notes('A <<Rec>>')).toEqual([expect.stringContaining('<<')]);
    expect(notes('A', 'note for A "x"')).toEqual([expect.stringContaining('メモ')]);
    expect(notes('json P@{ "a": 1 }', 'A --> P')).toEqual([expect.stringContaining('JSON')]);
    expect(notes('A', 'style A fill:#f00')).toEqual([expect.stringContaining('色')]);
    expect(notes('systemBoundary s@{ type: package }', '  A', 'end')).toEqual([
      expect.stringContaining('package'),
    ]);
    expect(notes('A("`**x**`")')).toEqual([expect.stringContaining('Markdown')]);
    expect(notes('accTitle: x', 'A')).toEqual([expect.stringContaining('題')]);
  });
});

// @verifies SPEC-USECASE-003 SPEC-USECASE-006
describe('IT-USECASEEDIT ユースケース図のアクターとユースケースを変える', () => {
  it('アクターと、楕円と四角のユースケースを、外と境界の中に足す', () => {
    const add = (shape: 'actor' | 'circle' | 'rectangle', parent?: string) =>
      edit(SHOP, {
        kind: 'addNode',
        nodeId: 'N1',
        label: '新しい "x"',
        shape,
        ...(parent ? { parent } : {}),
      });
    expect(add('actor')).toBe(`${SHOP.trimEnd()}\n  actor N1("新しい #quot;x#quot;")\n`);
    expect(add('circle')).toBe(`${SHOP.trimEnd()}\n  N1("新しい #quot;x#quot;")\n`);
    expect(add('rectangle', 'shop')).toBe(
      SHOP.replace('\n  end', '\n    N1["新しい #quot;x#quot;"]\n  end'),
    );
    expect(edit(SHOP, { kind: 'addNode', nodeId: 'shop', label: 'x', shape: 'actor' })).toContain(
      '断る',
    );
    expect(edit('usecase\n', { kind: 'addNode', nodeId: 'N1', label: 'x', shape: 'actor' })).toBe(
      'usecase\n  actor N1("x")\n',
    );
  });

  it('名前を変えても ID と参照は変わらず、宣言がなければ書き足す', () => {
    const rename = (source: string, nodeId: string, label = '新') =>
      edit(source, { kind: 'renameLabel', nodeId, label });
    expect(rename(SHOP, 'User')).toBe(SHOP.replace('客', '新'));
    expect(rename(SHOP, 'Report')).toBe(SHOP.replace('売上を見る', '新'));
    expect(rename(SHOP, 'Admin')).toBe(SHOP.replace('actor Admin', 'actor Admin("新")'));
    expect(rename(SHOP, 'Login')).toBe(SHOP.replace('Login', 'Login("新")'));
    expect(rename(SHOP, 'Login', 'Login')).toBe(SHOP);
    expect(rename(SHOP, 'Login', ' ')).toContain('空にはできません');
    // 何か所かで宣言していれば、そろえて変える
    const twice = usecase('actor U("a")', 'actor U("a") --> B', 'U --> C');
    expect(rename(twice, 'U')).toBe(twice.replaceAll('"a"', '"新"'));
    // 引用符だけの名前は、同じ ID の書き方にする
    const quoted = usecase('A --> "Reset it"', 'B --> "Reset it"');
    expect(rename(quoted, 'Reset_it')).toBe(quoted.replace('"Reset it"', 'Reset_it("新")'));
    expect(rename(usecase('A("`**x**`")'), 'A')).toContain('Markdown');
    expect(rename(usecase('A --> "end"'), 'end')).toMatch(/断る: 「end」.*予約語/);
  });

  it('改行と記号のある名前も、そのまま読める', () => {
    for (const label of ['一\n二', 'a:::b --> c', '(x) [y] {z}', '# & ; ` %% <<k>>', "'"]) {
      const after = edit(SHOP, { kind: 'renameLabel', nodeId: 'User', label });
      expect(read(after).nodes[0]?.label, label).toBe(label);
    }
  });

  it('消すと、つながる線も消し、線の行でだけ書いていた相手は残す', () => {
    expect(edit(SHOP, remove(['Buy']))).toBe(
      SHOP.replace('    Buy("買う")\n', '')
        .replace('  User --> Buy\n', '')
        .replace('Buy ..> : include Login', 'Login')
        .replace('Coupon ..> : extend Buy', 'Coupon'),
    );
    const source = usecase('actor U("人") --> L("入る")', 'U --> M');
    expect(edit(source, remove(['L']))).toBe(usecase('actor U("人")', 'U --> M'));
    expect(edit(source, remove(['U']))).toBe(usecase('L("入る")', 'M'));
    expect(edit(source, remove(['U', 'L', 'M']))).toBe('usecase\n');
  });

  it('メモや色から参照されていれば、対象と行を示して断る', () => {
    const refused = (line: string, id = 'A') =>
      edit(usecase('A --> B', line, 'json P@{ "a": 1 }'), remove([id]));
    expect(refused('note for A "x"')).toMatch(/断る: .*A.*3 行目.*note/);
    expect(refused('style A fill:#f00')).toMatch(/A.*3 行目.*style/);
    expect(refused('class B,A k')).toMatch(/A.*3 行目.*class/);
    expect(refused('A@{ business: true }')).toMatch(/A.*3 行目.*@\{/);
    expect(refused('A --> P')).toMatch(/A.*3 行目.*json/);
    expect(refused('style A fill:#f00', 'B')).toContain('style A');
  });

  it('CRLF とコメントを保つ', () => {
    const crlf = SHOP.replaceAll('\n', '\r\n');
    expect(edit(crlf, remove(['Report']))).toBe(
      crlf.replace('    Report[売上を見る]\r\n', '').replace(/ {2}Admin -- .*\r\n/, ''),
    );
    const added = edit(crlf, {
      kind: 'addNode',
      nodeId: 'N1',
      label: 'x',
      shape: 'circle',
      parent: 'shop',
    });
    expect(added.replaceAll('\r\n', '')).not.toContain('\n');
  });
});

// @verifies SPEC-USECASE-004 SPEC-USECASE-006
describe('IT-USECASELINE ユースケース図の関係を変える', () => {
  it('つなぐと、最後に線を足す', () => {
    expect(edit(SHOP, { kind: 'connect', from: 'User', to: 'Report' })).toBe(
      `${SHOP.trimEnd()}\n  User --> Report\n`,
    );
    const quoted = usecase('"end"', 'A');
    expect(edit(quoted, { kind: 'connect', from: 'A', to: 'end' })).toContain('A --> "end"');
    expect(edit(SHOP, { kind: 'connect', from: 'User', to: 'User' })).toContain('断る');
  });

  it('種類を変えても、線の名前と文字と長さを保つ', () => {
    const change = (line: string, arrow: 'point' | 'line' | 'include' | 'generalization') => {
      const source = usecase(line);
      return edit(source, { kind: 'setUsecaseArrow', edgeId: edgeId(source), arrow });
    };
    expect(change('A --> B', 'line')).toBe(usecase('A -- B'));
    expect(change('A-->B', 'include')).toBe(usecase('A ..> : include B'));
    expect(change('A e1@---> B', 'line')).toBe(usecase('A e1@--- B'));
    expect(change('A e1@--> B', 'include')).toBe(usecase('A e1@..> : include B'));
    expect(change('A -- "x y" --> B', 'line')).toBe(usecase('A -- "x y" -- B'));
    expect(change('A x-- z -- B', 'point')).toBe(usecase('A -- z --> B'));
    expect(change('A ..> : extend B', 'generalization')).toBe(usecase('A --|> B'));
    expect(change('A --|> B', 'point')).toBe(usecase('A --> B'));
    expect(change('A -- "x" --> B', 'include')).toMatch(/断る: .*文字を消/);
    expect(change('actor A --> B', 'include')).toMatch(/断る: .*ユースケース/);
    expect(change('actor A --> B', 'generalization')).toMatch(/断る: .*アクターどうし/);
    expect(change('A --> B', 'point')).toBe(usecase('A --> B'));
  });

  it('線の文字を付け、変え、消す', () => {
    const label = (line: string, text: string) => {
      const source = usecase(line);
      return edit(source, { kind: 'relabelEdge', edgeId: edgeId(source), label: text });
    };
    expect(label('A --> B', '使う')).toBe(usecase('A -- "使う" --> B'));
    expect(label('A<---B', '使う')).toBe(usecase('A <-- "使う" --- B'));
    expect(label('A --o B', '使う')).toBe(usecase('A -- "使う" --o B'));
    expect(label('A -- 古い --> B', '使う')).toBe(usecase('A -- 使う --> B'));
    expect(label('A -- "古い" ---> B', '')).toBe(usecase('A ---> B'));
    expect(label('A ..> : include B', '使う')).toMatch(/断る: .*include/);
    expect(label('A --|> B', '使う')).toContain('断る');
  });

  it('線だけを消し、色の指定があれば断る', () => {
    expect(edit(SHOP, remove([], [edgeId(SHOP, 0)]))).toBe(SHOP.replace('  User --> Buy\n', ''));
    expect(edit(SHOP, remove([], [edgeId(SHOP, 2)]))).toBe(
      SHOP.replace('Buy ..> : include Login', 'Login'),
    );
    const both = usecase('A --> B');
    expect(edit(both, remove([], [edgeId(both)]))).toBe(usecase('A', 'B'));
    const styled = usecase('A e1@--> B', 'style e1 stroke:#f00');
    expect(edit(styled, remove([], [edgeId(styled)]))).toMatch(/e1.*3 行目.*style/);
  });
});

// @verifies SPEC-USECASE-005 SPEC-USECASE-006
describe('IT-USECASEBOUNDARY ユースケース図の境界を変える', () => {
  const place = (source: string, nodeIds: string[], boundary: string | null) =>
    edit(source, { kind: 'placeInBoundary', nodeIds, boundary });

  it('空の境界か、選んだものを囲む境界を足す', () => {
    const wrap = (source: string, nodeIds: string[]) =>
      edit(source, { kind: 'wrapNodes', nodeIds, frameId: 'N1', title: '新' });
    expect(wrap(usecase('A'), [])).toBe(usecase('A', 'systemBoundary N1["新"]', 'end'));
    const source = usecase('actor U("人")', 'U --> L', 'actor V("w") --> M');
    expect(wrap(source, ['U', 'L', 'V'])).toBe(
      usecase(
        'U --> L',
        'actor V("w") --> M',
        'systemBoundary N1["新"]',
        '  actor U("人")',
        '  L',
        '  actor V("w")',
        'end',
      ),
    );
    expect(wrap(SHOP, ['Buy'])).toMatch(/断る: .*1 段/);
  });

  it('境界の題を変える', () => {
    const title = (header: string) =>
      edit(usecase(header, '  A', 'end'), { kind: 'relabelFrame', frameId: 's', label: '新' });
    const after = (header: string) => usecase(header, '  A', 'end');
    expect(title('systemBoundary s["x"]')).toBe(after('systemBoundary s["新"]'));
    expect(title('systemBoundary s(x y)@{ type: package }')).toBe(
      after('systemBoundary s(新)@{ type: package }'),
    );
    expect(title('systemBoundary s')).toBe(after('systemBoundary s["新"]'));
    expect(title('systemBoundary s:::k')).toBe(after('systemBoundary s["新"]:::k'));
    expect(title('systemBoundary "s"')).toBe(after('systemBoundary s["新"]'));
    expect(title('systemBoundary s["`x`"]')).toContain('Markdown');
    expect(title('systemBoundary s@{\n type: package }')).toContain('断る');
  });

  it('境界に入れ、別の境界へ移し、外へ出す', () => {
    const two = usecase('systemBoundary a[甲]', '  A("x")', 'end', 'systemBoundary b', 'end');
    const moved = usecase('systemBoundary a[甲]', 'end', 'systemBoundary b', '  A("x")', 'end');
    expect(place(two, ['A'], 'b')).toBe(moved);
    expect(place(two, ['A'], null)).toBe(
      usecase('systemBoundary a[甲]', 'end', 'A("x")', 'systemBoundary b', 'end'),
    );
    expect(place(two, ['A'], 'a')).toBe(two);
    const quoted = usecase('systemBoundary s', '  "Pay it"', 'end', 'A --> "Pay it"');
    expect(place(quoted, ['Pay_it'], null)).toBe(quoted.replace('    "Pay it"\n', ''));
    // 線の端にだけ現れるものは、入れて出すと元に戻る
    const entered = place(SHOP, ['Login'], 'shop');
    expect(entered).toBe(SHOP.replace('\n  end', '\n    Login\n  end'));
    expect(place(entered, ['Login'], null)).toBe(SHOP);
    expect(place(SHOP, ['User', 'Admin'], 'shop')).toBe(
      SHOP.replace('  actor User("客")\n  actor Admin\n', '').replace(
        '\n  end',
        '\n    actor User("客")\n    actor Admin\n  end',
      ),
    );
  });

  it('境界だけを外し、色の指定や 2 か所に書いた境界は断る', () => {
    const unwrap = (source: string) => edit(source, { kind: 'removeFrame', frameId: 'shop' });
    expect(unwrap(SHOP)).toBe(
      SHOP.replace('  systemBoundary shop["店"]\n', '')
        .replace('    Buy', '  Buy')
        .replace('    %%', '  %%')
        .replace('    Report', '  Report')
        .replace('  end\n', ''),
    );
    expect(unwrap(SHOP.replace('  User -->', '  style shop fill:#fff\n  User -->'))).toMatch(
      /店.*10 行目.*style/,
    );
    const twice = usecase('systemBoundary shop', '  A', 'end', 'systemBoundary shop', '  B', 'end');
    expect(unwrap(twice)).toContain('断る');
  });
});

// いろいろな書き方の本文。引用符だけの名前、重ねた宣言、2 か所の境界、詰めた線、タブを含む
const SOURCES = [
  SHOP,
  'usecase\nactor A\nactor A --> B("b")\nA --> B("b")\nB --> C',
  '%% top\nusecase\n\n  actor "Big boss"@{ type: hollow } <<S>>:::k\n  %% mid\n  "Big boss" --> "Pay it"\n  systemBoundary "My sys"@{ type: package }\n    %% in\n    "Pay it"\n\n    R[r]\n  end\n  classDef k fill:#f00\n  R --|> "Pay it"\n  %% last',
  'usecase\n\tactor A("a")\n\tsystemBoundary s1["x"]\n\t\tB("b")\n\tend\n\tsystemBoundary s2["y"]\n\t\tC\n\t\tactor D\n\tend\n\tA e1@-- "t" ---> B\n\tD --> C\n\tB x-- C\n\tB ..> : extend C\n',
  '---\ntitle: T\n---\nusecase\n  A-->B\n  A<--B\n  A--"q"-->B\n  A --> A',
  'usecase\nsystemBoundary s\nA\nB\nend\nsystemBoundary s\nC\nend\nA --> C\nD',
  'usecase\n  "actor" --> "end"\n  "end" --> "note"\n',
];
const ARROWS: readonly UsecaseArrow[] = [
  ...(['point', 'reversedPoint', 'line', 'circle', 'reversedCircle'] as const),
  ...(['cross', 'reversedCross', 'include', 'extend', 'generalization'] as const),
];

/** その図でできる操作。 */
function operations(source: string): GraphOperation[] {
  const { nodes, edges, frames } = read(source);
  const ids = nodes.map((n) => n.id);
  const places = [null, ...frames.map((f) => f.id)];
  return [
    ...ids.flatMap((nodeId): GraphOperation[] => [
      { kind: 'renameLabel', nodeId, label: 'z "q"\n<b>' },
      { kind: 'wrapNodes', nodeIds: [nodeId], frameId: 'N9', title: 't' },
      ...places.map(
        (boundary): GraphOperation => ({ kind: 'placeInBoundary', nodeIds: [nodeId], boundary }),
      ),
      ...ids.flatMap((to): GraphOperation[] => [
        { kind: 'connect', from: nodeId, to },
        remove([...new Set([nodeId, to])]),
      ]),
    ]),
    ...edges.flatMap(({ id }): GraphOperation[] => [
      remove([], [id]),
      { kind: 'relabelEdge', edgeId: id, label: 'n (x) --> "' },
      { kind: 'relabelEdge', edgeId: id, label: '' },
      ...ARROWS.map((arrow): GraphOperation => ({ kind: 'setUsecaseArrow', edgeId: id, arrow })),
    ]),
    ...frames.flatMap(({ id }): GraphOperation[] => [
      { kind: 'relabelFrame', frameId: id, label: 'n [x]' },
      { kind: 'removeFrame', frameId: id },
      { kind: 'addNode', nodeId: 'N9', label: 'v', shape: 'circle', parent: id },
    ]),
    ...places.map(
      (boundary): GraphOperation => ({ kind: 'placeInBoundary', nodeIds: ids, boundary }),
    ),
    { kind: 'addNode', nodeId: 'N9', label: 'v', shape: 'actor' },
    { kind: 'wrapNodes', nodeIds: [], frameId: 'N9', title: 't' },
  ];
}

// @verifies SPEC-USECASE-006
describe('IT-USECASEALL ユースケース図に、できる操作をすべてかける', () => {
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

// @verifies SPEC-USECASE-008
describe('IT-USECASERENDER ユースケース図を本物の Mermaid で描く', () => {
  it('アクター・境界・関係を含む SVG を返す', async () => {
    const { svg } = await mermaidRenderer.render(SHOP);
    for (const part of ['客', '店', '買う', '売上を見る', '毎日', 'include', 'extend'])
      expect(svg).toContain(part);
  });
});
