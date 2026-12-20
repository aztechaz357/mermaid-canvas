/** 本文中の範囲。`start` を含み、`end` を含まない。単位は文字列の添字。 */
export type Range = { readonly start: number; readonly end: number };

export type Direction = 'TB' | 'BT' | 'LR' | 'RL';

/** `other` は、読めるが GUI ではまだ扱わない形。 */
export type NodeShape = 'rectangle' | 'rounded' | 'diamond' | 'other';

/** 本文にノードが現れた 1 か所。同じノードが何度も現れることがある。 */
export type NodeMention = {
  /** `A[開始]` の全体 */
  readonly range: Range;
  /** `A` の部分 */
  readonly idRange: Range;
};

export type FlowNode = {
  readonly id: string;
  readonly label: string;
  readonly shape: NodeShape;
  /** 今のラベルが書かれた範囲。引用符を含む。角かっこなどの中に書かれていなければ `null` */
  readonly labelRange: Range | null;
  /** 本文に現れた順 */
  readonly mentions: readonly NodeMention[];
};

/** `other` は、`-->` 以外の線。 */
export type EdgeKind = 'arrow' | 'other';

export type FlowEdge = {
  readonly id: string;
  /** ノードかサブグラフの ID */
  readonly from: string;
  readonly to: string;
  readonly label: string;
  readonly kind: EdgeKind;
  /** 矢印の部分。矢印のラベルを含み、前後の空白を含まない */
  readonly arrowRange: Range;
};

/** 本文から作る図のモデル。 */
export type FlowGraph = {
  readonly direction: Direction;
  readonly nodes: readonly FlowNode[];
  readonly edges: readonly FlowEdge[];
  readonly subgraphIds: readonly string[];
};
