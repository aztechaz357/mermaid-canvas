import type { FlowEdge, FlowNode } from '../domain/graph.ts';

// @trace SPEC-C4-001 SPEC-C4-002 SPEC-C4-008
/** 名前の編集欄に種類・技術・説明を混ぜず、表示と書き出しには同じ文字を使う。 */
export function c4Caption(item: FlowNode | FlowEdge): string {
  const { label, c4 } = item;
  if (!c4) return label;
  const kind = 'shape' in item ? c4.macro : '';
  const detail = [kind, c4.techn].filter(Boolean).join(' · ');
  return [label, detail && `[${detail}]`, c4.descr].filter(Boolean).join('\n');
}
