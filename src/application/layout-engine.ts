import type { FlowGraph } from '../domain/graph.ts';

export type Size = { readonly width: number; readonly height: number };
export type Point = { readonly x: number; readonly y: number };
export type Box = Point & Size;

export type GraphSizes = {
  readonly nodes: ReadonlyMap<string, Size>;
  /** ラベルのある矢印だけ */
  readonly edgeLabels: ReadonlyMap<string, Size>;
};

export type EdgeRoute = {
  /** 始点から終点までの折れ線。2 点以上 */
  readonly points: readonly Point[];
  /** ラベルの中心。ラベルがなければ `null` */
  readonly labelCenter: Point | null;
};

export type GraphLayout = {
  /** 左上の座標と大きさ */
  readonly nodes: ReadonlyMap<string, Box>;
  readonly edges: ReadonlyMap<string, EdgeRoute>;
};

/** 自動配置の差し替え口。サブグラフにつないだ矢印は、まだ配置しない。 */
export interface LayoutEngine {
  layout(graph: FlowGraph, sizes: GraphSizes): GraphLayout;
}
