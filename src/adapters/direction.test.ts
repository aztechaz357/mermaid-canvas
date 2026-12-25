import { parseFlowchart } from '@mermaid-js/diagram-flowchart/language';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { facts, flowcharts } from '../../tests/support/flowcharts.ts';
import { hasErrors } from '../application/diagram-parser.ts';
import { isExpectedEdit } from '../application/edit-check.ts';
import { DIRECTIONS, type DirectionWord } from '../domain/direction.ts';
import { type GraphOperation, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

/** 向きを変えた本文。断られたら `断る: 理由` */
function change(source: string, direction: DirectionWord): string {
  const { graph } = mermaidParser.parse(source);
  const op: GraphOperation = { kind: 'setDirection', direction };
  const plan = planEdit(source, graph, op);
  if (!plan.ok) return `断る: ${plan.reason.ja}`;
  const after = applyEdits(source, plan.edits);
  const outcome = mermaidParser.parse(after);
  if (hasErrors(outcome)) return `誤り: ${after}`;
  return isExpectedEdit(graph, outcome.graph, op) ? after : `違う図: ${after}`;
}
const wordOf = (source: string) => mermaidParser.parse(source).graph.directionPlace?.word;

// @verifies SPEC-EDIT-022
describe('IT-DIRECTION 図の向きを読んで変える', () => {
  it.each([
    ['flowchart TB', 'TB'],
    ['graph TD;', 'TD'],
    ['flowchart BT', 'BT'],
    ['graph\tLR', 'LR'],
    ['swimlane RL', 'RL'],
    ['flowchart', 'TB'],
    ['graph >', 'LR'],
    ['graph <', 'RL'],
    ['graph ^', 'BT'],
    ['graph v', 'TB'],
  ])('%s の向きを読む', (header, word) => {
    expect(wordOf(`${header}\n  A --> B\n`)).toBe(word);
  });

  it.each([
    ['flowchart TB', 'flowchart RL'],
    ['graph  TD; X --> A', 'graph  RL; X --> A'],
    ['flowchart-elk LR', 'flowchart-elk RL'],
    ['swimlane-beta LR', 'swimlane-beta RL'],
    ['graph >', 'graph RL'],
    ['graph', 'graph RL'],
    ['%% LR\r\nflowchart LR  ', '%% LR\r\nflowchart RL  '],
    ['---\r\ntitle: LR\r\n---\r\n  graph LR', '---\r\ntitle: LR\r\n---\r\n  graph RL'],
  ])('%s の向きだけを変える', (header, changed) => {
    const body =
      '\r\n  subgraph S[LR]\r\n    direction TB\r\n    A[LR] --> B\r\n  end\r\n  %% LR\r\n  style A fill:#f9f\r\n';
    expect(change(header + body, 'RL')).toBe(changed + body);
  });

  it('TB と TD は、書き方だけを変える', () => {
    expect(change('graph TD\n  A', 'TB')).toBe('graph TB\n  A');
    expect(change('graph\n  A', 'TD')).toBe('graph TD\n  A');
  });

  it('今と同じ向きなら、何も変えない', () => {
    for (const header of ['graph', 'graph TB', 'graph v'])
      expect(change(`${header}\n  A`, 'TB')).toBe(`${header}\n  A`);
  });
});

// @verifies SPEC-EDIT-023
describe('IT-DIRECTIONSAFE 向きのほかは変えない', () => {
  it('フローチャートとスイムレーン図のほかでは、理由を示して断る', () => {
    for (const code of ['stateDiagram-v2\n  direction LR\n  A --> B', 'classDiagram\n  A <|-- B']) {
      expect(wordOf(code)).toBeUndefined();
      expect(change(code, 'RL')).toBe(
        '断る: この欄で向きを変えられるのは、フローチャートとスイムレーン図だけです',
      );
    }
    expect(change('', 'LR')).toBe('断る: フローチャートの見出しが本文にありません');
  });

  it('ほかの所も変わる書き換えは、見つけて断る', () => {
    const parse = (code: string) => mermaidParser.parse(code).graph;
    const op = { kind: 'setDirection', direction: 'LR' } as const;
    const before = parse('graph TB\n  subgraph S\n    direction TB\n    A\n  end');
    const ok = parse('graph LR\n  subgraph S\n    direction TB\n    A\n  end');
    const inside = parse('graph LR\n  subgraph S\n    direction LR\n    A\n  end');
    expect(isExpectedEdit(before, ok, op)).toBe(true);
    expect(isExpectedEdit(before, inside, op)).toBe(false);
    expect(isExpectedEdit(before, before, op)).toBe(false);
  });

  it('でたらめな本文でも、見出しの向きのほかは、枠の中の向きも含めて変わらない', async () => {
    const headers = fc.constantFrom('graph', 'graph TD', 'flowchart LR', 'flowchart <', 'graph BT');
    await fc.assert(
      fc.property(flowcharts(3), headers, fc.constantFrom(...DIRECTIONS), (code, header, to) => {
        const source = code
          .replace('flowchart TD', header)
          .replace(/( *subgraph S\d)(\r?\n)/g, '$1$2      direction BT$2');
        fc.pre(!hasErrors(mermaidParser.parse(source)));
        const after = change(source, to);
        const expected = `${header.split(' ')[0]} ${to}`;
        expect(after).toBe(wordOf(source) === to ? source : source.replace(header, expected));
        expect(facts(after)).toEqual(facts(source));
        const inside = (s: string) => parseFlowchart(s).model.subgraphs.map((g) => g.dir);
        expect(inside(after)).toEqual(inside(source));
      }),
      { numRuns: 2000 },
    );
  });
});
