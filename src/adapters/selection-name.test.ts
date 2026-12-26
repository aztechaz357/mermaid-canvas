import { describe, expect, it } from 'vitest';
import { selectionName } from '../application/selection-name.ts';
import { mermaidParser } from './mermaid-parser.ts';

const graphOf = (source: string) => mermaidParser.parse(source).graph;

// @verifies SPEC-VIEW-032
describe('IT-SELNAME 選んだものの呼び名', () => {
  it.each([
    ['flowchart LR\n  A["甲<br>一"] --> B', 'ノード「甲 一」', 'Node “甲 一”'],
    ['sequenceDiagram\n  A->>B: 頼む', '参加者「A」', 'Participant “A”'],
    ['classDiagram\n  class A', 'クラス「A」', 'Class “A”'],
    ['stateDiagram-v2\n  A --> B', '状態「A」', 'State “A”'],
    ['erDiagram\n  A ||--o{ B : x', 'エンティティ「A」', 'Entity “A”'],
  ])('%s のノードを、図種に合った名前で呼ぶ', (source, ja, en) => {
    const graph = graphOf(source);
    expect(selectionName(graph, [{ kind: 'node', id: 'A' }])).toEqual({ en, ja });
  });

  it('矢印は、文字があれば文字で、なければ両端の名前で呼ぶ', () => {
    const graph = graphOf('flowchart LR\n  A[甲] -->|はい| B[乙]\n  B --> A');
    const names = graph.edges.map((e) => selectionName(graph, [{ kind: 'edge', id: e.id }]).ja);
    expect(names).toEqual(['矢印「はい」', '矢印「乙 → 甲」']);
  });

  it('枠・開始と終了・いくつもの選択を、見分けられるように呼ぶ', () => {
    const flow = graphOf('flowchart LR\n  subgraph s [受付]\n    A\n  end\n  B');
    expect(selectionName(flow, [{ kind: 'frame', id: 's' }]).ja).toBe('枠「受付」');
    const both = ['A', 'B'].map((id) => ({ kind: 'node', id }));
    expect(selectionName(flow, both)).toEqual({ en: '2 selected', ja: '2 個を選択中' });
    const state = graphOf('stateDiagram-v2\n  [*] --> A\n  A --> [*]');
    const start = state.nodes.find((n) => n.shape === 'start')?.id ?? '';
    expect(selectionName(state, [{ kind: 'node', id: start }]).ja).toBe('開始');
  });
});
