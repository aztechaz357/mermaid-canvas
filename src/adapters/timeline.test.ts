import { describe, expect, it } from 'vitest';
import { toSvg } from '../application/diagram-svg.ts';
import { unsupportedNotes } from '../application/diagram-view.ts';
import { isExpectedEdit } from '../application/edit-check.ts';
import { layoutDiagram } from '../application/sequence-layout.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidLayout } from './mermaid-layout.ts';
import { mermaidParser, supportsDiagram } from './mermaid-parser.ts';
import { mermaidRenderer } from './mermaid-renderer.ts';

const source = [
  'timeline',
  '  title 製品 & 計画',
  '  section 前半',
  '    2024  :  設計 : 試作',
  '          : 検証',
  '    %% 残す',
  '    2025',
  '  section 後半',
  '    2026 : 出荷',
  '',
].join('\r\n');
const graphOf = (code: string) => {
  const parsed = mermaidParser.parse(code);
  expect(parsed.problems.filter((p) => p.severity === 'error')).toEqual([]);
  return parsed.graph;
};
function run(code: string, op: GraphOperation) {
  const graph = graphOf(code);
  const plan = planEdit(code, graph, op);
  if (!plan.ok) return plan;
  const after = applyEdits(code, plan.edits);
  expect(isExpectedEdit(graph, graphOf(after), op)).toBe(true);
  return after;
}
const remove = (...nodeIds: string[]): GraphOperation => ({ kind: 'remove', nodeIds, edgeIds: [] });
const rename = (nodeId: string, label: string): GraphOperation => ({
  kind: 'renameLabel',
  nodeId,
  label,
});
const move = (nodeId: string, by: -1 | 1): GraphOperation => ({
  kind: 'moveTimelineItem',
  nodeId,
  by,
});
const add = (item: 'period' | 'event', after: string | null, label: string): GraphOperation => ({
  kind: 'addTimelineItem',
  item,
  after,
  label,
});
const refused = {
  ok: false,
  reason: { ja: expect.stringMatching(/./), en: expect.stringMatching(/./) },
};

// @verifies SPEC-TIMELINE-001 SPEC-TIMELINE-002 SPEC-TIMELINE-008
describe('IT-TIMEREAD タイムラインの表示と書き出し', () => {
  it('題・同名の区分・時期・同じ行と次の行の出来事を読み、横と縦に並べる', () => {
    expect(supportsDiagram(source)).toBe(true);
    for (const vertical of [false, true]) {
      const graph = graphOf(
        source
          .replace('後半', '前半')
          .replace('timeline', vertical ? 'timeline TD' : 'timeline LR'),
      );
      expect(graph.nodes.map((n) => n.label)).toEqual([
        '2024',
        '設計',
        '試作',
        '検証',
        '2025',
        '2026',
        '出荷',
      ]);
      expect(unsupportedNotes(graph)).toEqual([]);
      const layout = layoutDiagram(mermaidLayout, graph, {
        nodes: new Map(),
        edgeLabels: new Map(),
        frameTitles: new Map(),
      });
      const period = layout.nodes.get('per:1'),
        next = layout.nodes.get('per:2'),
        last = layout.nodes.get('ev:1.3');
      if (!period || !next || !last) throw Error('配置がない');
      expect(vertical ? next.y : next.x).toBeGreaterThan(
        vertical ? period.y + period.height : period.x + period.width,
      );
      expect(vertical ? last.x : last.y).toBeGreaterThan(
        vertical ? period.x + period.width : period.y + period.height,
      );
      const { svg } = toSvg(graph, layout, { fontFamily: 'sans-serif', edgeLabels: new Map() });
      expect(svg.match(/前半/g)).toHaveLength(2);
      for (const label of ['製品 &amp; 計画', '2024', '検証', '出荷']) expect(svg).toContain(label);
    }
  });
  it('編集したタイムラインを本物の Mermaid でも描ける', async () => {
    const code = run(source, rename('ev:1.2', '確認: 完了'));
    if (typeof code !== 'string') throw Error('編集できない');
    expect((await mermaidRenderer.render(code)).svg).toContain('完了');
  });
});

// @verifies SPEC-TIMELINE-003 SPEC-TIMELINE-004 SPEC-TIMELINE-005 SPEC-TIMELINE-006
describe('IT-TIMEEDIT 時期と出来事の編集', () => {
  it('空の図や選んだ時期の直後に時期を足し、出来事も足せる', () => {
    expect(run('timeline', add('period', null, '開始'))).toBe('timeline\n  開始');
    expect(run(source, add('period', 'per:1', '春'))).toBe(
      source.replace('検証', '検証\r\n    春'),
    );
    expect(run(source, add('event', 'per:2', '発表'))).toBe(source.replace('2025', '2025 : 発表'));
    expect(run(source, add('event', 'ev:1.1', '調査'))).toBe(source.replace('設計', '設計 : 調査'));
  });
  it('余白・区切り・コメント・改行を保ち、選んだ文字だけを変える', () => {
    expect(run(source, rename('ev:1.1', '調査: A'))).toBe(source.replace('設計', '調査#58; A'));
    expect(run(source, rename('per:1', '春'))).toBe(source.replace('2024', '春'));
    expect(run(source, rename('ev:1.3', '評価'))).toBe(source.replace('検証', '評価'));
  });
  it('時期は出来事ごと動かし、出来事は時期の中で入れ替える', () => {
    const block = '2024  :  設計 : 試作\r\n          : 検証';
    expect(run(source, move('per:1', 1))).toBe(
      source.replace(block, '次').replace('2025', block).replace('次', '2025'),
    );
    expect(run(source, move('ev:1.3', -1))).toBe(
      source.replace('試作', '次').replace('検証', '試作').replace('次', '検証'),
    );
    expect(run(source, move('ev:1.1', -1))).toBe(source);
    expect(run(source, move('per:3', -1))).toBe(
      source.replace('2025', '次').replace('2026 : 出荷', '2025').replace('次', '2026 : 出荷'),
    );
  });
  it('続きの行の出来事を複数選んで消しても、残す文字の区切りを壊さない', () => {
    const code = 'timeline\n  A\n    : 一  : 二   : 三  : 四';
    for (let mask = 1; mask < 16; mask++) {
      const ids = ['ev:1.1', 'ev:1.2', 'ev:1.3', 'ev:1.4'].filter((_, i) => mask & (1 << i));
      const after = run(code, remove(...ids));
      expect(typeof after).toBe('string');
      if (mask === 3) expect(after).toBe('timeline\n  A\n    : 三  : 四');
    }
  });
  it('末尾に足す時期は、最後の出来事が別の行でも前の時期と字下げをそろえる', () => {
    const code = 'timeline\n  section 年\n    春\n      : 開始';
    expect(run(code, add('period', null, '夏'))).toBe(`${code}\n    夏`);
    expect(run('timeline\n  section 年', add('period', null, '春'))).toBe(
      'timeline\n  section 年\n    春',
    );
  });
  it('選んだ出来事だけ、または時期とその出来事をまとめて消す', () => {
    expect(run(source, remove('ev:1.2'))).toBe(source.replace(' : 試作', ''));
    expect(run(source, remove('ev:1.1', 'ev:1.3'))).toBe(
      source.replace('  :  設計', '').replace('          : 検証\r\n', ''),
    );
    expect(run(source, remove('per:1', 'ev:1.2'))).toBe(
      source.replace('    2024  :  設計 : 試作\r\n          : 検証\r\n', ''),
    );
    expect(run('timeline\n X\n : A : B\n : C', remove('ev:1.1', 'ev:1.2'))).toBe(
      'timeline\n X\n : C',
    );
  });
});

// @verifies SPEC-TIMELINE-006 SPEC-TIMELINE-007
describe('IT-TIMESAFE タイムラインの安全な編集', () => {
  it('描画設定と重複する題を知らせ、設定を残して名前を変える', () => {
    const code =
      '---\nconfig:\n  timeline:\n    disableMulticolor: true\n---\ntimeline\n title One\n title Two\n A : X';
    const graph = graphOf(code);
    const notes = unsupportedNotes(graph)
      .map((t) => t.ja)
      .join(' ');
    expect(notes).toContain('設定');
    expect(notes).toContain('題');
    expect(graph.timeline?.title).toBe('Two');
    expect(run(code, rename('ev:1.1', 'Y'))).toBe(`${code.slice(0, -1)}Y`);
  });
  it('表示しない説明や曖昧な行を知らせ、空欄や危険な変更を理由付きで断る', () => {
    const code = 'timeline\n accTitle: 説明\n  A : x %% keep\n  B';
    const notes = unsupportedNotes(graphOf(code))
      .map((t) => t.ja)
      .join(' ');
    expect(notes).toContain('accTitle');
    expect(notes).toContain('%%');
    expect(run(code, remove('per:1'))).toMatchObject(refused);
    expect(run(code, rename('ev:1.1', 'y'))).toMatchObject(refused);
    expect(run(source, rename('per:1', ' '))).toMatchObject(refused);
    expect(run(source, add('event', null, '出来事'))).toMatchObject(refused);
    expect(run('timeline\n A : x\n %% keep\n : y\n B', move('per:1', 1))).toMatchObject(refused);
  });
  it('同名の時期でも、別の出来事や区分や向きの変化を見逃さない', () => {
    const code = 'timeline\n section 年\n A : x\n A : x';
    const before = graphOf(code);
    for (const after of [
      code.replace('x', 'z'),
      code.replace('年', '月'),
      code.replace('timeline', 'timeline TD'),
    ]) {
      expect(isExpectedEdit(before, graphOf(after), rename('ev:2.1', 'z'))).toBe(false);
    }
    expect(run(code, rename('ev:2.1', 'z'))).toBe(`${code.slice(0, -1)}z`);
  });
});
