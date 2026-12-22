import { describe, expect, it } from 'vitest';
import { toSvg } from '../application/diagram-svg.ts';
import { unsupportedNotes } from '../application/diagram-view.ts';
import { isExpectedEdit } from '../application/edit-check.ts';
import { layoutDiagram } from '../application/sequence-layout.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidLayout } from './mermaid-layout.ts';
import { mermaidParser, supportsDiagram } from './mermaid-parser.ts';

const source = `journey
  title 一日
  section 朝
    起きる : 3 : 私, 猫
    %% メモ
    食べる:5:私
  section 夜
    寝る:2
`;
function graphOf(code: string) {
  const parsed = mermaidParser.parse(code);
  expect(parsed.problems.filter((p) => p.severity === 'error')).toEqual([]);
  return parsed.graph;
}
function run(code: string, op: GraphOperation) {
  const graph = graphOf(code);
  const plan = planEdit(code, graph, op);
  if (!plan.ok) return plan;
  const after = applyEdits(code, plan.edits);
  expect(isExpectedEdit(graph, graphOf(after), op)).toBe(true);
  return after;
}

// @verifies SPEC-JOURNEY-001 SPEC-JOURNEY-007
describe('IT-JOURNEYREAD ユーザージャーニーを読む', () => {
  it('点数の範囲外・余分な欄・読み上げ用の説明を知らせる', () => {
    const notes = unsupportedNotes(graphOf('journey\n accTitle: 補足\n A:9:私:余分\n B:不明'))
      .map((t) => t.ja)
      .join(' ');
    expect(notes).toContain('点数');
    expect(notes).toContain('欄');
    expect(notes).toContain('accTitle');
  });
  it('題・場面・作業・点数・関わる人を順に読む', () => {
    expect(supportsDiagram(source)).toBe(true);
    const graph = graphOf(source);
    expect(graph.journey?.title).toBe('一日');
    expect(graph.journey?.rows.map((r) => r.title)).toEqual([
      '朝',
      '起きる',
      '食べる',
      '夜',
      '寝る',
    ]);
    expect(graph.journey?.tasks.map((t) => [t.score, t.actors])).toEqual([
      [3, ['私', '猫']],
      [5, ['私']],
      [2, []],
    ]);
    expect(graph.nodes.map((n) => n.label)).toEqual(['起きる', '食べる', '寝る']);
    expect(unsupportedNotes(graph)).toEqual([]);
  });
});

// @verifies SPEC-JOURNEY-002 SPEC-JOURNEY-008
describe('IT-JOURNEYVIEW ユーザージャーニーの配置と画像', () => {
  it('点数が高いほど顔を上に置き、同名の場面を分けて SVG に書き出す', () => {
    const graph = graphOf(source.replace('夜', '朝').replace('猫', '猫 & 犬'));
    const layout = layoutDiagram(mermaidLayout, graph, {
      nodes: new Map(),
      frameTitles: new Map(),
      edgeLabels: new Map(),
    });
    const chart = layout.journey;
    if (!chart) throw new Error('配置がない');
    expect(chart.sections).toHaveLength(2);
    const [a, b, c] = chart.cards;
    if (!a || !b || !c) throw new Error('作業がない');
    expect(a.box.x + a.box.width).toBeLessThan(b.box.x);
    expect(b.face.y).toBeLessThan(a.face.y);
    expect(a.face.y).toBeLessThan(c.face.y);
    const { svg } = toSvg(graph, layout, { fontFamily: 'sans-serif', edgeLabels: new Map() });
    for (const word of ['一日', '朝', '寝る', '猫 &amp; 犬', '5']) expect(svg).toContain(word);
  });
});

const refused = {
  ok: false,
  reason: { ja: expect.stringMatching(/./), en: expect.stringMatching(/./) },
};
// @verifies SPEC-JOURNEY-003 SPEC-JOURNEY-004 SPEC-JOURNEY-005 SPEC-JOURNEY-006
describe('IT-JOURNEYEDIT ユーザージャーニーを書き換える', () => {
  it('見出しだけの本文や選んだ作業の後ろに点数 3 の作業を足す', () => {
    const op = { kind: 'addTask', nodeId: 'N1', after: null, label: '休む' } as const;
    expect(run('journey\n', op)).toBe('journey\n  休む: 3\n');
    expect(run(source, { ...op, after: 't:1' })).toBe(
      source.replace('    %%', '    休む: 3\n    %%'),
    );
  });
  it('同名の作業を入れ替え、場面の境を越えて動かせる', () => {
    const move = { kind: 'moveTask', nodeId: 't:2', by: -1 } as const;
    const code = source.replace('食べる', '起きる');
    expect(run(code, move)).toBe(
      code
        .replace('起きる : 3 : 私, 猫', '起きる:5:私')
        .replace('%% メモ\n    起きる:5:私', '%% メモ\n    起きる : 3 : 私, 猫'),
    );
    expect(run(source, { ...move, by: 1 })).toBe(
      source.replace('    食べる:5:私\n  section 夜', '  section 夜\n    食べる:5:私'),
    );
  });
  it('複数の作業を消しても CRLF とコメントを残す', () => {
    const code = source.replaceAll('\n', '\r\n');
    expect(run(code, { kind: 'remove', nodeIds: ['t:1', 't:3'], edgeIds: [] })).toBe(
      code.replace('    起きる : 3 : 私, 猫\r\n', '').replace('    寝る:2\r\n', ''),
    );
  });
  it('名前に含むカンマを別の人と取り違えない', () => {
    const code = 'journey\n  Visit:3:Jane#44; Jr, Kay';
    expect(graphOf(code).journey?.tasks[0]?.actors).toEqual(['Jane, Jr', 'Kay']);
    expect(run(code, { kind: 'setJourneyActors', nodeId: 't:1', actors: 'Jane, Jr, Bob' })).toEqual(
      refused,
    );
  });
  it('人の欄を足し、空にすると区切りごと外す', () => {
    const op = { kind: 'setJourneyActors', nodeId: 't:3', actors: '私, 犬' } as const;
    const added = source.replace('寝る:2', '寝る:2: 私, 犬');
    expect(run(source, op)).toBe(added);
    expect(run(added, { ...op, actors: '' })).toBe(source);
  });
  it('余白と区切りを保ち、名前に含む記号を読み戻せる', () => {
    const code = 'journey\r\n\tA  :  03 :  Me ,   Cat  # keep\r\n';
    expect(run(code, { kind: 'setJourneyScore', nodeId: 't:1', score: 0 })).toBe(
      code.replace('03', '0'),
    );
    expect(run(code, { kind: 'setJourneyActors', nodeId: 't:1', actors: 'Me, Dog' })).toBe(
      code.replace('Cat', 'Dog'),
    );
    expect(run(code, { kind: 'renameLabel', nodeId: 't:1', label: 'Q: A' })).toBe(
      code.replace('A  :', 'Q#58; A  :'),
    );
  });
  it('危険な変更は理由を返し、ほかの場面の変化を検出する', () => {
    for (const score of [-1, 6, NaN])
      expect(run(source, { kind: 'setJourneyScore', nodeId: 't:1', score })).toEqual(refused);
    expect(run(source, { kind: 'setJourneyActors', nodeId: 't:1', actors: 'A,,B' })).toEqual(
      refused,
    );
    expect(
      run('journey\n  A:3:Me:extra', { kind: 'setJourneyActors', nodeId: 't:1', actors: 'Bob' }),
    ).toEqual(refused);
    expect(run(source, { kind: 'renameLabel', nodeId: 't:1', label: ' ' })).toEqual(refused);
    expect(
      isExpectedEdit(graphOf(source), graphOf(source.replace('3', '4').replace('夜', '昼')), {
        kind: 'setJourneyScore',
        nodeId: 't:1',
        score: 4,
      }),
    ).toBe(false);
  });
  it('選んだ作業の名前・点数・関わる人だけを変える', () => {
    const nodeId = graphOf(source).nodes[0]?.id ?? '';
    expect(run(source, { kind: 'renameLabel', nodeId, label: '目覚める' })).toBe(
      source.replace('起きる', '目覚める'),
    );
    expect(run(source, { kind: 'setJourneyScore', nodeId, score: 4 })).toBe(
      source.replace('3', '4'),
    );
    expect(run(source, { kind: 'setJourneyActors', nodeId, actors: '家族, 猫' })).toBe(
      source.replace('私, 猫', '家族, 猫'),
    );
  });
});
