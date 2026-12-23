import type { ChainMention, FlowGraph, Range } from '../domain/graph.ts';
import { codeRanges, type Target } from './code-ranges.ts';

/** カーソルの所に書いてある要素と、その記述。 */
export type CodeTarget = { readonly targets: readonly Target[]; readonly range: Range };

/** 名前だけを書いた所。文の中に、いくつもある */
function mentionsOf({ nodes, frames, statements, state, block }: FlowGraph) {
  const frameIds = new Set(frames.filter((f) => f.place).map((f) => f.id));
  const ends: ChainMention[] = [
    ...statements.flatMap((s) => (s.kind === 'chain' ? s.groups.flat() : [])),
    ...(state?.statements ?? []).flatMap((s) => (s.kind === 'transition' ? [s.from, s.to] : [])),
  ];
  const found: (readonly [Target, Range])[] = [
    ...nodes.flatMap(({ id, mentions }) =>
      mentions.map((m) => [{ kind: 'node', id }, m.range] as const),
    ),
    ...ends
      .filter((m) => frameIds.has(m.id))
      .map(({ id, range }) => [{ kind: 'frame', id }, range] as const),
    ...(block?.parts ?? []).map(({ kind, id, range }) => [{ kind, id }, range] as const),
  ];
  return found;
}

/** 要素と、それを書いた所のすべて。 */
function writtenPlaces(source: string, graph: FlowGraph) {
  const { nodes, edges, frames, notes = [], sequence, mindmap } = graph;
  const targets: Target[] = [
    ...nodes.map(({ id }) => ({ kind: 'node', id })),
    // マインドマップの線は、枝の文字に付いてくるだけで、書かれていない
    ...(mindmap ? [] : edges.map(({ id }) => ({ kind: 'edge', id }))),
    ...frames.map(({ id }) => ({ kind: 'frame', id })),
    ...(sequence?.statements ?? []).flatMap(({ key, frame }) =>
      key !== null && frame ? [{ kind: 'frame', id: key }] : [],
    ),
    ...notes.map(({ id }) => ({ kind: 'note', id })),
    ...nodes.flatMap(({ classBox, attributeRows = [] }) =>
      [...(classBox?.attributes ?? []), ...(classBox?.methods ?? []), ...attributeRows].map(
        ({ id }) => ({ kind: 'member', id }),
      ),
    ),
  ];
  return [
    ...targets.flatMap((target) =>
      codeRanges(source, graph, [target]).map((range) => [target, range] as const),
    ),
    ...mentionsOf(graph),
  ];
}

// @trace SPEC-VIEW-024
/**
 * カーソルの所に書いてある要素。重なっていれば、いちばん短い記述を選ぶ。何も書いていない所なら、
 * 同じ行でいちばん近いものにする。コメントと空行、要素のない行では `null`。
 */
export function targetsAt(source: string, graph: FlowGraph, offset: number): CodeTarget | null {
  const lineStart = source.lastIndexOf('\n', offset - 1) + 1;
  const nextLine = source.indexOf('\n', offset);
  const lineEnd = nextLine < 0 ? source.length : nextLine;
  const line = source.slice(lineStart, lineEnd).trim();
  if (line === '' || line.startsWith('%%')) return null;
  // 境目では、後ろのものを選ぶ
  const distance = ({ start, end }: Range) =>
    offset < start ? start - offset : offset < end ? 0 : offset - end + 0.5;
  const near = writtenPlaces(source, graph)
    .filter(([, { start, end }]) => start <= lineEnd && end > lineStart)
    .map(([target, range]) => ({ target, range, far: distance(range) }))
    .sort((a, b) => a.far - b.far || a.range.end - a.range.start - (b.range.end - b.range.start));
  const [first] = near;
  if (!first) return null;
  const { range } = first;
  const same = near.filter((n) => n.range.start === range.start && n.range.end === range.end);
  const targets = same.map((n) => n.target).filter((t) => t.kind === first.target.kind);
  const unique = targets.filter((t, i) => targets.findIndex((o) => o.id === t.id) === i);
  return { targets: unique, range };
}
