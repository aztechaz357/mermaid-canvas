import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hasErrors } from '../application/diagram-parser.ts';
import { toSvg } from '../application/diagram-svg.ts';
import { unsupportedNotes } from '../application/diagram-view.ts';
import { isExpectedGanttEdit } from '../application/gantt-edit-check.ts';
import { layoutGantt, moveTime, timeOf, xAt } from '../application/gantt-layout.ts';
import { barLook } from '../application/gantt-shape.ts';
import { TASK_STATES, type TaskState } from '../domain/gantt-edit.ts';
import type { FlowGraph, GanttDetails } from '../domain/graph.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';
import { mermaidRenderer } from './mermaid-renderer.ts';

const chart = (...lines: string[]) =>
  ['gantt', 'dateFormat YYYY-MM-DD', ...lines].join('\n    ').concat('\n');
const graphOf = (source: string) => {
  const outcome = mermaidParser.parse(source);
  expect(outcome.problems.filter((p) => p.severity === 'error')).toEqual([]);
  return outcome.graph;
};
const detailsOf = (source: string) => graphOf(source).gantt as GanttDetails;
const day = (month: number, date: number, hour = 0) =>
  new Date(2024, month - 1, date, hour).getTime();
/** 始まりと終わりを、月/日 で並べる */
const spans = (source: string) =>
  detailsOf(source).tasks.map(({ start, end }) =>
    [start, end]
      .map((t) => new Date(t ?? Number.NaN))
      .map((d) => `${d.getMonth() + 1}/${d.getDate()}`)
      .join('-'),
  );
/** 書き換えた本文。書き換えた結果が、操作で決まる図と違えば失敗する。 */
function run(source: string, op: GraphOperation) {
  const before = graphOf(source);
  const plan = planEdit(source, before, op);
  if (!plan.ok) return plan;
  const after = applyEdits(source, plan.edits);
  expect(isExpectedGanttEdit(before, graphOf(after), op)).toBe(true);
  return after;
}
const refused = {
  ok: false,
  reason: { en: expect.stringMatching(/./), ja: expect.stringMatching(/./) },
};
const rename = (nodeId: string, label: string) => ({ kind: 'renameLabel', nodeId, label }) as const;
const add = (after: string | null, label: string) =>
  ({ kind: 'addTask', after, nodeId: 'N1', label }) as const;
const move = (nodeId: string, by: -1 | 1) => ({ kind: 'moveTask', nodeId, by }) as const;
const shift = (nodeId: string, start: number) => ({ kind: 'shiftTask', nodeId, start }) as const;
const resize = (nodeId: string, end: number) => ({ kind: 'resizeTask', nodeId, end }) as const;
const mark = (nodeId: string, state: TaskState, on: boolean) =>
  ({ kind: 'setTaskState', nodeId, state, on }) as const;
const remove = (...nodeIds: string[]) => ({ kind: 'remove', nodeIds, edgeIds: [] }) as const;

const A = '調べる :done, a1, 2024-01-01, 3d';
const B = '書く   :active, crit, after a1, 5d';
const C = '作る   : 2024-01-10, 2024-01-15';
const SOURCE = chart('section 設計', A, B, 'section 作る', C, '試す : 2d');

// @verifies SPEC-GANTT-001 SPEC-GANTT-002 SPEC-GANTT-005
describe('IT-GAREAD ガントチャートを読む', () => {
  it('タスクの日付と、区分と、印を読む', () => {
    const { nodes, gantt } = graphOf(SOURCE);
    expect(nodes.map((n) => [n.id, n.label, n.shape])).toEqual([
      ['t:a1', '調べる', 'task'],
      ['t:task1', '書く', 'task'],
      ['t:task2', '作る', 'task'],
      ['t:task3', '試す', 'task'],
    ]);
    expect(spans(SOURCE)).toEqual(['1/1-1/4', '1/4-1/9', '1/10-1/15', '1/15-1/17']);
    expect(gantt?.rows.map((r) => r.title)).toEqual([
      ...['設計', '調べる', '書く', '作る', '作る', '試す'],
    ]);
    expect(gantt?.tasks.map((t) => t.tags)).toEqual([['done'], ['active', 'crit'], [], []]);
  });

  it('区切りの点と縦の線は、別の形にする', () => {
    const { nodes } = graphOf(chart('出す :milestone, 2024-01-02, 0d', 'v :vert, 2024-01-03, 0d'));
    expect(nodes.map((n) => n.shape)).toEqual(['milestone', 'vert']);
  });

  it('見出しだけの本文は、誤りにしない', () => {
    expect(graphOf('gantt\n').nodes).toEqual([]);
  });

  it('読めない日付は、誤りとして場所と一緒に出す', () => {
    const source = chart('A : 2024-01-32, 1d');
    const [problem] = mermaidParser.parse(source).problems;
    expect(problem?.severity).toBe('error');
    expect(source.slice(problem?.range.start, problem?.range.end)).toContain('2024-01-32');
  });

  it('前のタスクを動かすと、after のタスクも動く', () => {
    const after = run(SOURCE, shift('t:a1', day(1, 3)));
    expect(spans(after as string).slice(0, 2)).toEqual(['1/3-1/6', '1/6-1/11']);
  });

  it('done・active・crit の見た目は、どれも違う', () => {
    const looks = [[], ['done'], ['active'], ['crit'], ['done', 'crit'], ['active', 'crit']];
    expect(new Set(looks.map((tags) => JSON.stringify(barLook(tags)))).size).toBe(looks.length);
  });

  it('done と active を両方付けたタスクは、Mermaid と同じく active の色にする', () => {
    expect(barLook(['done', 'active'])).toEqual(barLook(['active']));
    expect(barLook(['done', 'active', 'crit'])).toEqual(barLook(['active', 'crit']));
  });
});

// @verifies SPEC-GANTT-001
describe('IT-GALAYOUT ガントチャートを並べる', () => {
  const layoutOf = (graph: FlowGraph, available?: number) =>
    layoutGantt(
      graph,
      graph.gantt as GanttDetails,
      {
        nodes: new Map(graph.nodes.map((n) => [n.id, { width: 40, height: 20 }])),
        edgeLabels: new Map(),
        frameTitles: new Map(),
        sectionWidth: 40,
        tickWidth: 60,
      },
      available,
    );

  it('棒の幅は長さに比例し、行は重ならない', () => {
    const { nodes, gantt } = layoutOf(graphOf(SOURCE));
    const [a, b, c] = [...nodes.values()];
    expect((b?.width ?? 0) / (a?.width ?? 1)).toBeCloseTo(5 / 3);
    expect(b?.x).toBeCloseTo((a?.x ?? 0) + (a?.width ?? 0));
    expect(b?.y).toBeGreaterThan((a?.y ?? 0) + (a?.height ?? 0));
    expect(c?.y).toBeGreaterThan(b?.y ?? 0);
    expect(gantt?.bands.map((band) => band.height)).toEqual([72, 72]);
  });

  // @verifies SPEC-GANTT-009
  it('使える幅に収め、目盛りの文字は重ねない', () => {
    // 右の端の点の文字は、棒を並べる所の外に出る
    const graph = graphOf(`${SOURCE}    出す :milestone, 2024-01-17, 0d\n`);
    for (const available of [450, 600, 900]) {
      const { gantt } = layoutOf(graph, available);
      expect(gantt?.size.width).toBeLessThanOrEqual(available);
      expect(gantt?.size.width).toBeGreaterThan(available - 60);
      const shown = gantt?.ticks.filter((t) => t.label !== '').map((t) => t.x) ?? [];
      expect(shown.length).toBeGreaterThan(1);
      for (const [i, x] of shown.slice(1).entries())
        expect(x - (shown[i] ?? 0)).toBeGreaterThanOrEqual(60);
    }
    // 広い欄でも、狭すぎる欄でも、決まった幅より先へは変えない
    expect(layoutOf(graph, 5000)).toEqual(layoutOf(graph));
    expect(layoutOf(graph, 100)).toEqual(layoutOf(graph, 50));
  });

  it('横に引いた分を、日付だけの図では 1 日ずつにする', () => {
    const graph = graphOf(SOURCE);
    const { gantt } = layoutOf(graph);
    if (!gantt || !graph.gantt) throw new Error('ガントチャートではない');
    const width = xAt(gantt, day(1, 3)) - xAt(gantt, day(1, 1));
    const moved = (px: number) =>
      moveTime(graph.gantt as GanttDetails, gantt, day(1, 1), timeOf(gantt, px));
    expect(moved(width)).toBe(day(1, 3));
    expect(moved(width * 1.2)).toBe(day(1, 3));
    expect(moved(width * 0.1)).toBe(day(1, 1));
  });

  it('タスクが 1 つの時刻だけでも、場所が決まる', () => {
    const { nodes } = layoutOf(graphOf(chart('出す :milestone, 2024-01-02, 0d')));
    expect(Object.values(nodes.get('t:task1') ?? {}).every(Number.isFinite)).toBe(true);
  });

  // @verifies SPEC-GANTT-008
  it('SVG に、棒と日付と区分を書き出す', () => {
    const graph = graphOf(SOURCE);
    const { svg } = toSvg(graph, layoutOf(graph), { fontFamily: 'x', edgeLabels: new Map() });
    for (const text of ['調べる', '書く', '設計', '2024-01-01']) expect(svg).toContain(text);
  });
});

// @verifies SPEC-GANTT-008
describe('IT-GADRAW ガントチャートを本物の Mermaid で描く', () => {
  it('記号を入れた名前が、そのまま描かれる', async () => {
    const after = run(chart(A), rename('t:a1', 'a: b; #1 <c>')) as string;
    const { svg } = await mermaidRenderer.render(after);
    expect(svg).toContain('a: b; #1 &lt;c');
  });
});

// @verifies SPEC-GANTT-007
describe('IT-GANOTE ガントチャートの、まだ出せないもの', () => {
  it('詰めた表示・リンク・今日の線の見た目を知らせる', () => {
    const source = `---\ndisplayMode: compact\n---\n${chart(A, 'click a1 href "https://example.com"', 'todayMarker stroke-width:5px')}`;
    expect(unsupportedNotes(graphOf(source))).toHaveLength(3);
    expect(unsupportedNotes(graphOf(SOURCE))).toEqual([]);
  });
});

// @verifies SPEC-GANTT-003
describe('IT-GATASK タスクを足し、変え、消し、並べ替える', () => {
  it('選んだタスクの次に、その終わりの日から 1 日のタスクを足す', () => {
    expect(run(SOURCE, add('t:a1', '新しい'))).toBe(
      SOURCE.replace(A, `${A}\n    新しい :N1, 2024-01-04, 1d`),
    );
  });

  it('選んでいなければ、最後に足す', () => {
    expect(run(SOURCE, add(null, '新しい'))).toBe(`${SOURCE}    新しい :N1, 2024-01-17, 1d\n`);
  });

  it('タスクのない図にも足せる', () => {
    for (const source of ['gantt', 'gantt\n', chart(), chart('section 設計')])
      expect(detailsOf(run(source, add(null, '新しい')) as string).tasks).toHaveLength(1);
  });

  it('名前だけを変える', () => {
    expect(run(SOURCE, rename('t:task1', '下書き'))).toBe(SOURCE.replace('書く   ', '下書き   '));
  });

  it('空の名前にはできない', () => {
    expect(run(SOURCE, rename('t:a1', ' '))).toEqual(refused);
  });

  it('タスクを消す', () => {
    expect(run(SOURCE, remove('t:task1'))).toBe(SOURCE.replace(`\n    ${B}`, ''));
  });

  it('after や click が指すタスクは消せない', () => {
    expect(run(SOURCE, remove('t:a1'))).toEqual(refused);
    expect(run(chart(A, C, 'click a1 href "x"'), remove('t:a1'))).toEqual(refused);
    expect(detailsOf(run(SOURCE, remove('t:a1', 't:task1')) as string).tasks).toHaveLength(2);
  });

  it('となりのタスクと入れ替える', () => {
    expect(run(SOURCE, move('t:task1', -1))).toBe(
      SOURCE.replace(`${A}\n    ${B}`, `${B}\n    ${A}`),
    );
    expect(run(SOURCE, move('t:a1', 1))).toBe(SOURCE.replace(`${A}\n    ${B}`, `${B}\n    ${A}`));
  });

  it('区分の境目をこえて、となりの区分へ移す', () => {
    expect(run(SOURCE, move('t:task1', 1))).toBe(
      SOURCE.replace(`${B}\n    section 作る`, `section 作る\n    ${B}`),
    );
  });

  it('端のタスクは、それより先へは動かない', () => {
    expect(run(SOURCE, move('t:a1', -1))).toBe(SOURCE);
    expect(run(SOURCE, move('t:task3', 1))).toBe(SOURCE);
  });

  it('始まりの日のないタスクは、いちばん上にはできない', () => {
    const source = chart(A, '次 : 2d');
    expect(run(source, move('t:task1', -1))).toEqual(refused);
    expect(run(source, remove('t:a1'))).toEqual(refused);
  });

  it('1 行に 2 つ書いたタスクは、動かさない', () => {
    expect(run(chart('A : 2024-01-01, 1d; B : 2d'), move('t:task1', 1))).toEqual(refused);
  });
});

// @verifies SPEC-GANTT-004 SPEC-GANTT-006
describe('IT-GADATE タスクの始まりと長さを変える', () => {
  it('長さで書いたタスクは、始まりの日だけを書き換える', () => {
    expect(run(SOURCE, shift('t:a1', day(1, 2)))).toBe(SOURCE.replace('2024-01-01', '2024-01-02'));
  });

  it('終わりの日で書いたタスクは、両方の日を書き換える', () => {
    expect(run(SOURCE, shift('t:task2', day(1, 12)))).toBe(
      SOURCE.replace('2024-01-10, 2024-01-15', '2024-01-12, 2024-01-17'),
    );
  });

  it('始まりを書いていないタスクには、始まりの日を書き足す', () => {
    expect(run(SOURCE, shift('t:task3', day(1, 20)))).toBe(
      SOURCE.replace(': 2d', ': 2024-01-20, 2d'),
    );
  });

  it('after で決めた始まりと、until で決めた終わりは変えられない', () => {
    expect(run(SOURCE, shift('t:task1', day(1, 6)))).toEqual(refused);
    const source = chart('A : 2024-01-01, until b', 'B :b, 2024-01-05, 1d');
    expect(run(source, resize('t:task1', day(1, 3)))).toEqual(refused);
  });

  it('長さは、もとの単位で書く', () => {
    expect(run(SOURCE, resize('t:a1', day(1, 6)))).toBe(SOURCE.replace('3d', '5d'));
    expect(run(SOURCE, resize('t:task2', day(1, 13)))).toBe(
      SOURCE.replace('2024-01-15', '2024-01-13'),
    );
    const weeks = chart('A : 2024-01-01, 1w');
    expect(run(weeks, resize('t:task1', day(1, 15)))).toBe(weeks.replace('1w', '2w'));
    expect(run(weeks, resize('t:task1', day(1, 4)))).toBe(weeks.replace('1w', '3d'));
  });

  it('長さを 0 にはできない', () => {
    expect(run(SOURCE, resize('t:a1', day(1, 1)))).toEqual(refused);
  });

  it('休みの日を数えずに、引いた所までの長さにする', () => {
    // 1/5 は金曜日
    const source = chart('excludes weekends', 'A : 2024-01-05, 1d');
    expect(run(source, resize('t:task1', day(1, 10)))).toBe(source.replace('1d', '3d'));
    // 土曜日の終わりまで引いても、金曜日で終わる
    expect(run(source, resize('t:task1', day(1, 7)))).toBe(source);
  });

  it('終わりの日を含む書き方では、その日までにする', () => {
    const source = chart('inclusiveEndDates', 'A : 2024-01-01, 2024-01-03');
    expect(spans(source)).toEqual(['1/1-1/4']);
    expect(run(source, resize('t:task1', day(1, 6)))).toBe(source.replace('01-03', '01-05'));
    expect(run(source, shift('t:task1', day(1, 2)))).toBe(
      source.replace('01-01, 2024-01-03', '01-02, 2024-01-04'),
    );
  });

  it('ほかの日付の書式と時刻も、書いてあるとおりの書式で書く', () => {
    for (const [format, from, to] of [
      ['DD/MM/YYYY', '01/01/2024', '03/01/2024'],
      ['D MMM YYYY', '1 Jan 2024', '3 Jan 2024'],
      ['YYYY-MM-DD HH:mm', '2024-01-01 00:00', '2024-01-03 00:00'],
      ['YYYY-MM-DDTHH:mm', '2024-01-01T00:00', '2024-01-03T00:00'],
    ] as const) {
      const source = `gantt\n  dateFormat ${format}\n  A : ${from}, 2d\n`;
      expect(run(source, shift('t:task1', day(1, 3)))).toBe(source.replace(from, to));
    }
    const hours = 'gantt\n  dateFormat YYYY-MM-DD HH:mm\n  A : 2024-01-01 09:00, 2h\n';
    expect(run(hours, resize('t:task1', day(1, 1, 14)))).toBe(hours.replace('2h', '5h'));
  });

  it('書けない日付の書式なら、理由を出す', () => {
    const source = 'gantt\n  dateFormat Do MMMM YYYY\n  A : 1st January 2024, 2d\n';
    const { graph } = mermaidParser.parse(source);
    const id = graph.nodes[0]?.id ?? '';
    expect(planEdit(source, graph, shift(id, day(1, 3)))).toEqual(refused);
  });

  it('書式のない本文でも、日付を書き換えられる', () => {
    const source = 'gantt\n  A : 2024-01-01, 2d\n';
    const start = detailsOf(source).tasks[0]?.start ?? 0;
    expect(run(source, shift('t:task1', start + 86_400_000))).toBe(
      source.replace('01-01', '01-02'),
    );
  });
});

// @verifies SPEC-GANTT-010 SPEC-GANTT-006
describe('IT-GASTATE タスクの状態を変える', () => {
  it('印のないタスクに、ID や日付の前へ状態を書き足す', () => {
    expect(run(SOURCE, mark('t:task2', 'done', true))).toBe(
      SOURCE.replace(': 2024-01-10', ': done, 2024-01-10'),
    );
    const source = chart('A :a1, 2024-01-01, 3d', 'B :2d');
    expect(run(source, mark('t:a1', 'active', true))).toBe(source.replace(':a1', ':active, a1'));
    expect(run(source, mark('t:task1', 'crit', true))).toBe(source.replace(':2d', ':crit, 2d'));
  });

  it('ほかの状態と区切りの点の印を残し、選んだ状態だけを足す', () => {
    expect(run(SOURCE, mark('t:a1', 'crit', true))).toBe(SOURCE.replace('a1, 2', 'crit, a1, 2'));
    const source = chart('出す :crit , milestone,2024-01-02, 0d');
    expect(run(source, mark('t:task1', 'done', true))).toBe(source.replace(',2024', ',done, 2024'));
  });

  it('選んだ状態だけを消し、ほかの状態・after・長さを残す', () => {
    expect(run(SOURCE, mark('t:a1', 'done', false))).toBe(SOURCE.replace(':done, a1', ':a1'));
    expect(run(SOURCE, mark('t:task1', 'active', false))).toBe(SOURCE.replace(':active, ', ':'));
    expect(run(SOURCE, mark('t:task1', 'crit', false))).toBe(SOURCE.replace('crit, ', ''));
  });

  it('付いている状態は重ねて足さず、付いていない状態は消しても変わらない', () => {
    expect(run(SOURCE, mark('t:a1', 'done', true))).toBe(SOURCE);
    expect(run(SOURCE, mark('t:a1', 'crit', false))).toBe(SOURCE);
  });

  it('重ねて書いてある状態は、まとめて消す', () => {
    const source = chart('A :done, crit,done , a1, 2024-01-01, 3d');
    expect(run(source, mark('t:a1', 'done', false))).toBe(
      source.replace(':done, crit,done , a1', ':crit,a1'),
    );
  });

  it('1 行に 2 つ書いたタスクでも、選んだ方だけを変える', () => {
    const source = chart('A :done, 2024-01-01, 1d; B :done, 2d');
    expect(run(source, mark('t:task2', 'done', false))).toBe(source.replace('B :done, ', 'B :'));
  });

  it('ほかの状態まで変わった書き換えは、見つけて断る', () => {
    const op = mark('t:task1', 'crit', false);
    const both = graphOf(SOURCE.replace('active, crit, ', ''));
    expect(isExpectedGanttEdit(graphOf(SOURCE), both, op)).toBe(false);
  });

  it('ガントチャートでない図では、理由を出す', () => {
    const { graph } = mermaidParser.parse('flowchart TD\n  A\n');
    expect(planEdit('flowchart TD\n  A\n', graph, mark('A', 'done', true))).toEqual(refused);
  });
});

// @verifies SPEC-GANTT-006
describe('IT-GAPROP どんなガントチャートでも、操作したところだけが変わる', () => {
  const date = fc.integer({ min: 1, max: 28 }).map((d) => `2024-02-${String(d).padStart(2, '0')}`);
  const length = fc.integer({ min: 1, max: 9 }).chain((n) => fc.constantFrom(`${n}d`, `${n}w`));
  const task = fc
    .record({
      tags: fc.subarray(['done', 'active', 'crit', 'milestone']),
      id: fc.boolean(),
      start: fc.oneof(date, fc.constant('after t0'), fc.constant('after task1')),
      end: length,
      isShort: fc.boolean(),
    })
    .map((t) => (n: number) => {
      const fields = t.id ? [`t${n}`, t.start, t.end] : t.isShort ? [t.end] : [t.start, t.end];
      return `T${n} :${[...t.tags, ...fields].join(', ')}`;
    });
  const source = fc
    .record({
      tasks: fc.array(fc.oneof({ weight: 4, arbitrary: task }, fc.constant('section')), {
        maxLength: 6,
      }),
      works: fc.boolean(),
      eol: fc.constantFrom('\n', '\r\n'),
    })
    .map(({ tasks, works, eol }) =>
      [
        'gantt',
        '  dateFormat YYYY-MM-DD',
        ...(works ? ['  excludes weekends'] : []),
        '  First :t0, 2024-02-01, 3d',
        ...tasks.map((t, n) =>
          t === 'section' ? `  section S${n}` : `  ${(t as (n: number) => string)(n + 1)}`,
        ),
        '',
      ].join(eol),
    );

  it('書き換えるか、理由を出すかのどちらかになる', async () => {
    let applied = 0;
    await fc.assert(
      fc.property(
        source,
        fc.nat(),
        fc.nat(6),
        fc.integer({ min: -9, max: 9 }),
        (text, n, kind, by) => {
          const outcome = mermaidParser.parse(text);
          if (hasErrors(outcome)) return;
          const { graph } = outcome;
          const tasks = graph.gantt?.tasks ?? [];
          const self = tasks[n % tasks.length];
          if (!self || self.start === null || self.end === null) return;
          const later = (time: number) => new Date(time).setDate(new Date(time).getDate() + by);
          const op = [
            rename(self.id, '名前: 変更'),
            add(self.id, '新しい'),
            move(self.id, by < 0 ? -1 : 1),
            shift(self.id, later(self.start)),
            resize(self.id, later(self.end)),
            remove(self.id),
            mark(self.id, TASK_STATES[n % 3] ?? 'done', by < 0),
          ][kind] as GraphOperation;
          const plan = planEdit(text, graph, op);
          if (!plan.ok) return;
          const after = mermaidParser.parse(applyEdits(text, plan.edits));
          // 順番で決まる ID を指す図では、確かめて断ることがある
          if (/after task1/.test(text)) return;
          expect(hasErrors(after)).toBe(false);
          expect(isExpectedGanttEdit(graph, after.graph, op)).toBe(true);
          applied++;
        },
      ),
      { numRuns: 400 },
    );
    expect(applied).toBeGreaterThan(50);
  });

  it('順番で決まる ID の指す先が変わる書き換えは、見つけて断る', () => {
    const text = chart('A : 2024-01-01, 1d', 'B : 2024-01-05, 1d', 'C :c, after task2, 1d');
    const before = graphOf(text);
    const op = move('t:task1', 1);
    const plan = planEdit(text, before, op);
    if (!plan.ok) throw new Error('書き換えの案が出ない');
    expect(isExpectedGanttEdit(before, graphOf(applyEdits(text, plan.edits)), op)).toBe(false);
  });
});
