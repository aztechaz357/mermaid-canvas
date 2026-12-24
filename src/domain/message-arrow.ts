import type { FlowGraph } from './graph.ts';
import type { EditPlan } from './plan-edit.ts';
import { text } from './text.ts';

/** シーケンス図の矢印の記号。活性の `+` と `-` や、中央の丸の `()` は含まない */
export const MESSAGE_SIGNS = {
  arrow: '->>',
  dotted: '-->>',
  line: '->',
  dottedLine: '-->',
  cross: '-x',
  dottedCross: '--x',
  open: '-)',
  dottedOpen: '--)',
} as const;
/** 図から選べる、メッセージの矢印の種類 */
export type MessageArrow = keyof typeof MESSAGE_SIGNS;
export type MessageArrowChange = {
  readonly kind: 'setMessageArrow';
  readonly edgeId: string;
  readonly arrow: MessageArrow;
};

/** 前後の `()` と、活性の `+` か `-` を残して、矢印の記号を替える。 */
export function withArrow(sign: string, arrow: MessageArrow): string {
  const before = /^\(\)\s*/.exec(sign)?.[0] ?? '';
  // `-)` の `)` を、中央の丸の終わりと間違えない
  const after = /(?:\s*\(\))?(?:\s*[+-])?$/.exec(sign.slice(before.length))?.[0] ?? '';
  return before + MESSAGE_SIGNS[arrow] + after;
}

// @trace SPEC-SEQ-016
/** メッセージの矢印の種類を変える。 */
export function planMessageArrow(
  source: string,
  graph: FlowGraph,
  { edgeId, arrow }: MessageArrowChange,
): EditPlan {
  const edge = graph.edges.find((e) => e.id === edgeId);
  if (!edge)
    return {
      ok: false,
      reason: text('The message is not in the code', 'メッセージが本文にありません'),
    };
  if (edge.kind === arrow && !edge.isOtherArrow) return { ok: true, edits: [] };
  const { start, end } = edge.arrowRange;
  const insert = withArrow(source.slice(start, end), arrow);
  return { ok: true, edits: [{ range: edge.arrowRange, insert }] };
}
