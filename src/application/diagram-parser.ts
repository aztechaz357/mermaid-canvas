import type { FlowGraph, Range } from '../domain/graph.ts';

export type Problem = {
  readonly severity: 'error' | 'warning';
  readonly message: string;
  readonly range: Range;
};

export type ParseOutcome = {
  /** 誤りがあるときは、読めた部分だけの図 */
  readonly graph: FlowGraph;
  readonly problems: readonly Problem[];
};

/** 本文を図のモデルに変える部品の差し替え口。誤りは例外ではなく `problems` で返す。 */
export interface DiagramParser {
  parse(source: string): ParseOutcome;
}

export function hasErrors(outcome: ParseOutcome): boolean {
  return outcome.problems.some((p) => p.severity === 'error');
}
