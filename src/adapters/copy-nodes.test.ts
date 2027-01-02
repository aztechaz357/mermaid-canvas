import { describe, expect, it } from 'vitest';
import { isExpectedEdit } from '../application/edit-check.ts';
import { copyNodes, pasteNodes, planEdit } from '../domain/plan-edit.ts';
import { applyEdits } from '../domain/text-edit.ts';
import { mermaidParser } from './mermaid-parser.ts';

// @verifies SPEC-EDIT-030
describe('IT-COPY ノードのコピーと貼り付け', () => {
  it('選択内の矢印だけを結び直し、改行とコメントを保つ', () => {
    const source = 'flowchart TD\r\n  A{甲} -.->|次| B((乙)) --> C\r\n  %% N1\r\n';
    const before = mermaidParser.parse(source).graph;
    const copy = copyNodes(
      source,
      before,
      new Map([
        ['A', { x: 10, y: 20 }],
        ['B', { x: 30, y: 120 }],
      ]),
    );
    if (!copy.ok) throw Error(copy.reason.ja);
    const op = pasteNodes(source, copy.value, 1);
    const plan = planEdit(source, before, op);
    if (!plan.ok) throw Error(plan.reason.ja);
    const result = applyEdits(source, plan.edits);
    expect(result).toBe(
      source.replace(
        'C\r\n',
        'C\r\n  N2{甲}\r\n  N2@{ x: 42, y: 52 }\r\n  N3((乙))\r\n  N3@{ x: 62, y: 152 }\r\n  N2 -.->|次| N3\r\n',
      ),
    );
    expect(isExpectedEdit(before, mermaidParser.parse(result).graph, op)).toBe(true);
    expect(
      isExpectedEdit(before, mermaidParser.parse(result.replace(' N3\r\n', ' C\r\n')).graph, op),
    ).toBe(false);
  });
  it('図にないノードを含む選択はまとめて断る', () => {
    const source = 'flowchart LR\n A';
    expect(
      copyNodes(
        source,
        mermaidParser.parse(source).graph,
        new Map([
          ['A', { x: 0, y: 0 }],
          ['B', { x: 1, y: 1 }],
        ]),
      ),
    ).toMatchObject({ ok: false, reason: { ja: expect.any(String), en: expect.any(String) } });
  });
});
