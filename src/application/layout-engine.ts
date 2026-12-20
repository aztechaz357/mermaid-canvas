import type { FlowGraph, Point } from '../domain/graph.ts';

export type { Point };

export type Size = { readonly width: number; readonly height: number };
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

/** シーケンス図で、参加者から下に伸びる縦の線。 */
export type Lifeline = { readonly x: number; readonly top: number; readonly bottom: number };

export type GraphLayout = {
  /** 左上の座標と大きさ */
  readonly nodes: ReadonlyMap<string, Box>;
  readonly edges: ReadonlyMap<string, EdgeRoute>;
  /** シーケンス図のときだけある。`size` は左上を原点とした、図の全体 */
  readonly sequence?: { readonly lifelines: readonly Lifeline[]; readonly size: Size };
};

/** 自動配置の差し替え口。サブグラフにつないだ矢印は、まだ配置しない。 */
export interface LayoutEngine {
  layout(graph: FlowGraph, sizes: GraphSizes): GraphLayout;
}
