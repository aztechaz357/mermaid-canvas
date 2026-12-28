import { describe, expect, it } from 'vitest';
import { toSvg } from '../application/diagram-svg.ts';
import { unsupportedNotes } from '../application/diagram-view.ts';
import { isExpectedEdit } from '../application/edit-check.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidLayout } from './mermaid-layout.ts';
import { mermaidParser, supportsDiagram } from './mermaid-parser.ts';

const code = `C4Container
  Person_Ext(u, "客", "買い手")
  System_Boundary(shop, "販売") {
    %% keep
    Container(web, "注文", "TS", "購入する")
    ContainerDb(db, "商品", $descr = "在庫", $techn="SQL")
    ContainerQueue(q, "通知", "MQ")
  }
  System(pay, "決済")
  Rel(u, web, "開く", "HTTPS")
  Rel(web, db, "読む")
`.replaceAll('\n', '\r\n');
function parse(s = code) {
  const { graph, problems } = mermaidParser.parse(s);
  expect(problems.filter((p) => p.severity === 'error')).toEqual([]);
  return graph;
}
function run(op: GraphOperation, s = code) {
  const graph = parse(s);
  const plan = planEdit(s, graph, op);
  if (!plan.ok) return plan;
  const out = applyEdits(s, plan.edits);
  expect(isExpectedEdit(graph, parse(out), op)).toBe(true);
  return out;
}
const blocked = {
  ok: false,
  reason: { ja: expect.stringMatching(/./), en: expect.stringMatching(/./) },
};
// @verifies SPEC-C4-001 SPEC-C4-002 SPEC-C4-007 SPEC-C4-008
describe('IT-CONTAINERREAD C4 コンテナ図を読む', () => {
  it('外部の人・システム・コンテナ・データベース・キューと境界内の所属を読む', () => {
    expect(supportsDiagram(`%% keep\n${code}`)).toBe(true);
    expect(supportsDiagram('C4Context\nPerson(a,"A")')).toBe(false);
    const graph = parse();
    expect(graph.nodes.map((n) => n.label)).toEqual(['客', '注文', '商品', '通知', '決済']);
    expect(graph.nodes[2]?.c4).toMatchObject({ techn: 'SQL', descr: '在庫' });
    expect(graph.frames[0]).toMatchObject({ title: '販売', nodeIds: ['web', 'db', 'q'] });
    expect(graph.edges[0]).toMatchObject({
      from: 'u',
      to: 'web',
      label: '開く',
      c4: { techn: 'HTTPS' },
    });
    expect(unsupportedNotes(graph)).toEqual([]);
  });
  it('境界と技術・説明を含めて SVG に書き出す', () => {
    const graph = parse();
    const edgeLabels = new Map(graph.edges.map((e) => [e.id, { width: 90, height: 40 }]));
    const layout = mermaidLayout.layout(graph, {
      nodes: new Map(graph.nodes.map((n) => [n.id, { width: 140, height: 100 }])),
      frameTitles: new Map([['shop', { width: 70, height: 20 }]]),
      edgeLabels,
    });
    const { svg } = toSvg(graph, layout, { fontFamily: 'sans-serif', edgeLabels });
    for (const word of ['客', '販売', '購入する', '在庫', 'SQL', '開く', 'HTTPS', 'MQ'])
      expect(svg).toContain(word);
  });
  it('線の色や配置の指定を省くときに知らせる', () => {
    expect(
      unsupportedNotes(parse(`${code}  UpdateLayoutConfig($c4ShapeInRow="2")`))
        .map((t) => t.ja)
        .join(''),
    ).toContain('配置');
  });
});
// @verifies SPEC-C4-003 SPEC-C4-004 SPEC-C4-005 SPEC-C4-006
describe('IT-CONTAINEREDIT C4 コンテナ図を書き換える', () => {
  it('位置引数と名前付き引数の値だけを変える', () => {
    expect(run({ kind: 'renameLabel', nodeId: 'u', label: '客, 会員' })).toBe(
      code.replace('客', '客, 会員'),
    );
    expect(run({ kind: 'setC4Field', nodeId: 'web', field: 'techn', value: 'Go' })).toBe(
      code.replace('TS', 'Go'),
    );
    expect(run({ kind: 'setC4Field', nodeId: 'db', field: 'descr', value: '在庫と価格' })).toBe(
      code.replace('在庫', '在庫と価格'),
    );
    expect(run({ kind: 'setC4Field', nodeId: 'u', field: 'descr', value: '会員' })).toBe(
      code.replace('買い手', '会員'),
    );
  });
  it('省かれた技術と説明を足し、引用符と改行を読み戻す', () => {
    expect(run({ kind: 'setC4Field', nodeId: 'pay', field: 'techn', value: 'API' })).toBe(
      code.replace('"決済")', '"決済", $techn="API")'),
    );
    expect(
      run({ kind: 'setC4Field', nodeId: 'q', field: 'descr', value: '"送る"\n次へ' }),
    ).toContain('$descr="#quot;送る#quot;<br>次へ"');
  });
  it('選んだ関係の文字だけを変え、技術を残す', () => {
    expect(run({ kind: 'relabelEdge', edgeId: parse().edges[0]?.id ?? '', label: '利用' })).toBe(
      code.replace('開く', '利用'),
    );
  });
  it('境界の内外に足してつなぎ、要素とその関係だけを消す', () => {
    const add = { kind: 'addC4', macro: 'ContainerQueue', nodeId: 'N1', label: '送信' } as const;
    expect(run(add)).toBe(`${code}  ContainerQueue(N1, "送信")\r\n`);
    const more = code.replace('  }', '    ContainerQueue(N1, "送信")\r\n  }');
    expect(run({ ...add, parent: 'shop' })).toBe(more);
    const linked = `${more}  Rel(web, N1, "送る")\r\n`;
    expect(run({ kind: 'connect', from: 'web', to: 'N1', label: '送る' }, more)).toBe(linked);
    expect(run({ kind: 'remove', nodeIds: ['N1'], edgeIds: [] }, linked)).toBe(code);
    expect(
      run({ kind: 'remove', nodeIds: [], edgeIds: [parse(linked).edges.at(-1)?.id ?? ''] }, linked),
    ).toBe(more);
  });
  it('省略された関係を知らせ、見えない参照を残す削除を断る', () => {
    const bad = `${code}  Rel(pay, q)`;
    expect(unsupportedNotes(parse(bad)).some((n) => n.ja.includes('関係'))).toBe(true);
    expect(run({ kind: 'remove', nodeIds: ['pay'], edgeIds: [] }, bad)).toEqual(blocked);
  });
  it('両端の色の指定を残して関係だけを消せる', () => {
    const styled = `${code}  UpdateElementStyle(u, $bgColor="red")\r\n  UpdateElementStyle(web, $bgColor="blue")`;
    expect(
      run({ kind: 'remove', nodeIds: [], edgeIds: [parse(styled).edges[0]?.id ?? ''] }, styled),
    ).toBe(styled.replace('  Rel(u, web, "開く", "HTTPS")\r\n', ''));
  });
  it('入れ子の境界を保ち、同じ二つの要素を結ぶ関係を区別する', () => {
    const nested =
      'C4Container\nEnterprise_Boundary(o, "Org") {\n  System_Boundary(i, "Shop") {\n    Container(a, "A")\n    Container(b, "B")\n  }\n}\nRel(a, b, "X")\nRel(a, b, "Y")';
    const graph = parse(nested);
    expect(graph.frames[1]?.parent).toBe('o');
    expect(run({ kind: 'relabelEdge', edgeId: graph.edges[1]?.id ?? '', label: 'Z' }, nested)).toBe(
      nested.replace('"Y"', '"Z"'),
    );
  });
  it('重複した定義や参照の残る削除を断り、変更対象外の差を検出する', () => {
    const rename = { kind: 'renameLabel', nodeId: 'web', label: '店' } as const;
    expect(run(rename, `${code}  Container(web, "追加")`)).toEqual(blocked);
    expect(
      run(
        { kind: 'remove', nodeIds: ['web'], edgeIds: [] },
        `${code}  UpdateElementStyle(web, $bgColor="red")`,
      ),
    ).toEqual(blocked);
    expect(
      run(
        { kind: 'remove', nodeIds: ['pay'], edgeIds: [] },
        code.replace('"決済")', '"決済") %% keep'),
      ),
    ).toEqual(blocked);
    expect(
      isExpectedEdit(parse(), parse(code.replace('注文', '店').replace('在庫', '消失')), rename),
    ).toBe(false);
  });
});
