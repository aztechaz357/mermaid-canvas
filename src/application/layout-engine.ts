import type { FlowGraph, Point } from '../domain/graph.ts';

export type { Point };

export type Size = { readonly width: number; readonly height: number };
export type Box = Point & Size;

export type GraphSizes = {
  readonly nodes: ReadonlyMap<string, Size>;
  /** ラベルのある矢印だけ */
  readonly edgeLabels: ReadonlyMap<string, Size>;
  /** 題のある枠だけ */
  readonly frameTitles: ReadonlyMap<string, Size>;
  /** クラス図の、多重度のある線だけ */
  readonly endLabels?: ReadonlyMap<string, { readonly start?: Size; readonly end?: Size }>;
};

export type EdgeRoute = {
  /** 始点から終点までの折れ線。2 点以上 */
  readonly points: readonly Point[];
  /** ラベルの中心。ラベルがなければ `null` */
  readonly labelCenter: Point | null;
  /** シーケンス図の番号の、丸の中心。番号がなければ持たない */
  readonly badge?: Point;
  /** 途中の点を、角ではなく曲線の制御点にする */
  readonly smooth?: boolean;
  /** 多重度の中心。なければ持たない */
  readonly startLabel?: Point;
  readonly endLabel?: Point;
};

/** 枠の場所と、題の場所。 */
export type FrameBox = Box & { readonly title: Box | null };

/** シーケンス図で、参加者から下に伸びる縦の線。 */
export type Lifeline = { readonly x: number; readonly top: number; readonly bottom: number };

export type GraphLayout = {
  /** 左上の座標と大きさ */
  readonly nodes: ReadonlyMap<string, Box>;
  readonly edges: ReadonlyMap<string, EdgeRoute>;
  readonly frames: ReadonlyMap<string, FrameBox>;
  /** シーケンス図のときだけある。`size` は左上を原点とした、図の全体 */
  readonly sequence?: {
    readonly lifelines: readonly Lifeline[];
    /** 活性の帯。始まった順で、後のものを上に重ねる */
    readonly bars: readonly Box[];
    readonly size: Size;
  };
};

/** 自動配置の差し替え口。 */
export interface LayoutEngine {
  layout(graph: FlowGraph, sizes: GraphSizes): GraphLayout;
}
