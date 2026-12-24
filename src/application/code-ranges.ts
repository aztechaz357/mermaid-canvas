import type { FlowGraph, Range } from '../domain/graph.ts';

/** 図の中で選んだもの。`frame` は、枠か、シーケンス図の区切り。`member` は、属性か操作 */
export type Target = { readonly kind: string; readonly id: string };

const contains = (outer: Range, inner: Range) =>
  outer.start <= inner.start && inner.end <= outer.end;

/**
 * ノードを決めている所。何か所にも書いてあれば、中身や名前を書いた所を選び、なければ、はじめに
 * 現れた所を選ぶ。
 */
function nodeRange(graph: FlowGraph, id: string): Range | undefined {
  const { classes, er, sequence, gantt, journey, timeline, mindmap, block, usecase, requirement } =
    graph;
  const node = graph.nodes.find((n) => n.id === id);
  if (!node) return undefined;
  if (node.c4) return node.c4.range;
  if (usecase) {
    const own = usecase.statements.flatMap((s) => s.mentions).filter((m) => m.id === id);
    return (own.find((m) => m.label) ?? own.find((m) => m.declares) ?? own[0])?.range;
  }
  if (requirement)
    return requirement.statements.find((s) => s.kind === 'box' && s.nodeId === id)?.range;
  if (mindmap) return mindmap.places[id]?.statement;
  if (gantt) return gantt.tasks.find((t) => t.id === id)?.statement;
  if (journey) return journey.tasks.find((t) => t.id === id)?.range;
  if (timeline)
    return timeline.periods.flatMap((p) => [p, ...p.events]).find((i) => i.id === id)?.range;
  if (block) return block.grids.flatMap((g) => g.cells).find((c) => c.id === id)?.range;
  const [first] = node.mentions;
  if (classes) {
    const own = classes.statements.flatMap((s) =>
      s.kind === 'class' && s.mention.id === id ? [s] : [],
    );
    return (own.find((s) => s.body) ?? own.find((s) => s.label) ?? own[0])?.range ?? first?.range;
  }
  if (er) {
    const own = er.statements.flatMap((s) =>
      s.kind === 'entity' && s.mention.id === id ? [s] : [],
    );
    return (own.find((s) => s.block) ?? own.find((s) => s.alias) ?? own[0])?.range ?? first?.range;
  }
  if (sequence) {
    const own = sequence.statements.find(
      (s) => s.kind === 'participant' && s.refs.some((r) => r.id === id),
    );
    return own?.range ?? first?.range;
  }
  const { labelPlace } = node;
  const named =
    labelPlace.kind === 'written' && node.mentions.find((m) => contains(m.range, labelPlace.range));
  return (named || first)?.range;
}

function edgeRange(graph: FlowGraph, id: string) {
  const { edges, state, classes, er, sequence, requirement } = graph;
  const statements = [
    ...(state?.statements ?? []),
    ...(classes?.statements ?? []),
    ...(er?.statements ?? []),
    ...(sequence?.statements ?? []),
    ...(requirement?.statements ?? []),
  ];
  const own = statements.find((s) => 'edgeId' in s && s.edgeId === id);
  const edge = edges.find((e) => e.id === id);
  return own?.range ?? edge?.c4?.range ?? edge?.arrowRange;
}

/** 枠の見出し。範囲の全体しか分からない枠では、はじめの行 */
function frameRange(source: string, graph: FlowGraph, id: string): Range | undefined {
  const { sequence, block, c4, frames } = graph;
  const header =
    sequence?.statements.find((s) => s.key === id)?.frame?.header ??
    frames.find((f) => f.id === id)?.place?.header;
  if (header) return header;
  const whole =
    c4?.boundaries.find((b) => b.id === id)?.range ??
    block?.grids.flatMap((g) => g.cells).find((c) => c.id === id)?.range;
  if (!whole) return undefined;
  const lineEnd = source.indexOf('\n', whole.start);
  return { start: whole.start, end: lineEnd < 0 ? whole.end : Math.min(whole.end, lineEnd) };
}

function rangeOf(source: string, graph: FlowGraph, { kind, id }: Target): Range | undefined {
  if (kind === 'node') return nodeRange(graph, id);
  if (kind === 'edge') return edgeRange(graph, id);
  if (kind === 'frame') return frameRange(source, graph, id);
  if (kind === 'note') return graph.notes?.find((n) => n.id === id)?.range;
  for (const { classBox, attributeRows = [] } of graph.nodes) {
    const member = [...(classBox?.attributes ?? []), ...(classBox?.methods ?? [])].find(
      (m) => m.id === id,
    );
    const range = member
      ? (member.statement ?? member.range)
      : attributeRows.find((r) => r.id === id)?.range;
    if (range) return range;
  }
  return undefined;
}

// @trace SPEC-VIEW-021 SPEC-VIEW-022
/**
 * 選んだものを書いた、本文の範囲。前後の空白は除く。`source` は、`graph` のもとの本文。
 * 最後に選んだものが先頭に来る。
 */
export function codeRanges(source: string, graph: FlowGraph, targets: readonly Target[]): Range[] {
  return targets.toReversed().flatMap((target) => {
    const range = rangeOf(source, graph, target);
    if (!range) return [];
    const written = source.slice(range.start, range.end);
    const start = range.start + written.length - written.trimStart().length;
    const end = start + written.trim().length;
    return end > start ? [{ start, end }] : [];
  });
}
