import type { FlowGraph } from './graph.ts';

/** 下に枝のある枝の、開閉。`count` は、下にある枝をすべて数えたもの */
export type Fold = { readonly isClosed: boolean; readonly count: number };

type Closed = ReadonlySet<string>;

// @trace SPEC-MIND-016
/** 閉じた枝と、そのうち、下の枝の場所を空けずに詰めたもの。`packed` は、いつも `closed` に含まれる。 */
export type Folding = { readonly closed: Closed; readonly packed: Closed };

export const ALL_OPEN: Folding = { closed: new Set(), packed: new Set() };

/** 閉じた枝を替える。開いた枝は、次に閉じたときに動かないよう、詰めた枝からも外す。 */
export function withClosed(now: Folding, closed: Closed): Folding {
  if (closed === now.closed) return now;
  const rest = [...now.packed].filter((id) => closed.has(id));
  return { closed, packed: rest.length === now.packed.size ? now.packed : new Set(rest) };
}

// @trace SPEC-MIND-012
/** 閉じた枝の下を除いた図と、下に枝のある枝ごとの開閉。本文の場所（`mindmap`）は、すべての枝のものを残す。 */
export function foldBranches(
  graph: FlowGraph,
  closed: Closed,
): { readonly graph: FlowGraph; readonly folds: ReadonlyMap<string, Fold> } {
  const folds = new Map<string, Fold>();
  if (!graph.mindmap) return { graph, folds };
  // 本文の順なので、親は必ず子より前にある
  const branches = Object.entries(graph.mindmap.places);
  const counts = new Map<string, number>();
  for (const [id, { parent }] of branches.toReversed())
    if (parent !== null) counts.set(parent, (counts.get(parent) ?? 0) + (counts.get(id) ?? 0) + 1);
  const hidden = new Set<string>();
  for (const [id, { parent }] of branches) {
    if (parent !== null && (closed.has(parent) || hidden.has(parent))) hidden.add(id);
    const count = counts.get(id);
    if (count) folds.set(id, { isClosed: closed.has(id), count });
  }
  if (hidden.size === 0) return { graph, folds };
  const nodes = graph.nodes.filter((n) => !hidden.has(n.id));
  const edges = graph.edges.filter((e) => !hidden.has(e.to));
  return { graph: { ...graph, nodes, edges }, folds };
}

/** `id` の枝が開いていれば閉じ、閉じていれば開く。 */
export function toggleFold(closed: Closed, id: string): Closed {
  const next = new Set(closed);
  if (!next.delete(id)) next.add(id);
  return next;
}

// @trace SPEC-MIND-013 SPEC-MIND-014
/** `id` の枝が見えるように、その上の枝を開く。 */
export function openAbove(graph: FlowGraph, closed: Closed, id: string): Closed {
  const above = new Set<string>();
  const parentOf = (branch: string) => graph.mindmap?.places[branch]?.parent ?? null;
  for (let at = parentOf(id); at !== null; at = parentOf(at)) above.add(at);
  const rest = [...closed].filter((branch) => !above.has(branch));
  return rest.length === closed.size ? closed : new Set(rest);
}

// @trace SPEC-MIND-013
/** 枝の ID は名前と順番で決まるので、図での操作の後は、今の ID（`kept`）に替える。消えた枝は、元に戻したときのために残す。 */
export function sameBranches(kept: ReadonlyMap<string, string>, closed: Closed): Closed {
  if (closed.size === 0) return closed;
  const used = new Set(kept.values());
  return new Set([...closed].flatMap((id) => kept.get(id) ?? (used.has(id) ? [] : id)));
}
