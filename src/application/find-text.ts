import type { FlowGraph } from '../domain/graph.ts';

export type Found = { readonly kind: 'node' | 'edge'; readonly id: string };

/** 全角と半角、大文字と小文字の違いをなくす。 */
const normalize = (text: string) => text.normalize('NFKC').toLowerCase();

// @trace SPEC-VIEW-018
/** 名前に `query` を含むノードと、文字に含む矢印。ノードが先で、それぞれ本文の順。 */
export function findText(graph: Pick<FlowGraph, 'nodes' | 'edges'>, query: string): Found[] {
  const wanted = normalize(query).trim();
  if (wanted === '') return [];
  const has = ({ label }: { readonly label: string }) => {
    const text = normalize(label);
    // 改行は、日本語なら続けて、英語なら空白で区切って打つ
    return ['', ' '].some((gap) => text.replaceAll('\n', gap).includes(wanted));
  };
  return [
    ...graph.nodes.filter(has).map(({ id }) => ({ kind: 'node', id }) as const),
    ...graph.edges.filter(has).map(({ id }) => ({ kind: 'edge', id }) as const),
  ];
}
