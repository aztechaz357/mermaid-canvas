import type { FlowGraph } from '../domain/graph.ts';
import { hasErrors, type ParseOutcome, type Problem } from './diagram-parser.ts';

/** 画面に出す図の状態。 */
export type DiagramView = {
  readonly graph: FlowGraph;
  /** 本文に誤りがあり、`graph` が今の本文と合っていないかもしれない */
  readonly stale: boolean;
  readonly problems: readonly Problem[];
};

// @trace SPEC-VIEW-011
/** 誤りがある間は、直近の正しい図を残す。 */
export function nextView(previous: DiagramView | null, outcome: ParseOutcome): DiagramView {
  const stale = hasErrors(outcome);
  return {
    graph: stale && previous ? previous.graph : outcome.graph,
    stale,
    problems: outcome.problems,
  };
}

// @trace SPEC-VIEW-013 SPEC-STATE-007
/** まだ正確に表示できない要素の説明。 */
export function unsupportedNotes(graph: FlowGraph): string[] {
  const notes: string[] = [];
  if (graph.subgraphIds.length > 0) {
    const frame = graph.state ? '入れ子の状態の枠' : 'サブグラフの枠';
    notes.push(`${frame}と、枠につないだ矢印は出ません`);
  }
  if (graph.state?.hasNotes) notes.push('メモは出ません');
  if (graph.nodes.some((n) => n.shape === 'other')) {
    notes.push('四角・角丸・ひし形・丸・円柱以外の形は、点線の四角で出ます');
  }
  if (graph.edges.some((e) => e.kind === 'other')) notes.push('--> 以外の線は、点線で出ます');
  return notes;
}
