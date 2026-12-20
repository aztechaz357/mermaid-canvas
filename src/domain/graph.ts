/** 本文中の範囲。`start` を含み、`end` を含まない。単位は文字列の添字。 */
export type Range = { readonly start: number; readonly end: number };

export type Point = { readonly x: number; readonly y: number };

export type Direction = 'TB' | 'BT' | 'LR' | 'RL';

/** `other` は、読めるが GUI ではまだ扱わない形。 */
export type NodeShape = 'rectangle' | 'rounded' | 'diamond' | 'circle' | 'cylinder' | 'other';

/** 本文にノードが現れた 1 か所。同じノードが何度も現れることがある。 */
export type NodeMention = {
  /** `A[開始]` の全体 */
  readonly range: Range;
  /** `A` の部分 */
  readonly idRange: Range;
};

/** ラベルを書き換えるときに、本文のどこに書くか。 */
export type LabelPlace =
  /** すでに書いてある。範囲は引用符を含む */
  | { readonly kind: 'written'; readonly range: Range }
  /** 書かれていない。この位置に、かっこごと足せる */
  | { readonly kind: 'absent'; readonly insertAt: number }
  /** 安全に書き換えられない */
  | { readonly kind: 'locked'; readonly reason: string };

/** 位置だけを書いた `@{ x: 1, y: 2 }`。 */
export type PositionBlock = {
  /** `@{` から `}` まで */
  readonly range: Range;
  /** `A@{ … }` だけの文なら、その文の全体。ほかと一緒に書かれていれば `null` */
  readonly statement: Range | null;
};

/** 利用者が決めたノードの位置。 */
export type NodePosition = {
  /** 左上の座標。決めていなければ `null` */
  readonly value: Point | null;
  /** 本文に現れた順 */
  readonly blocks: readonly PositionBlock[];
  /** 形やラベルの指定と混ざっていて、位置だけを安全に書き換えられない */
  readonly mixed: boolean;
};

export type FlowNode = {
  readonly id: string;
  /** 図に出る文字。文字参照は戻し、`<br>` は改行にしてある */
  readonly label: string;
  readonly shape: NodeShape;
  readonly labelPlace: LabelPlace;
  readonly position: NodePosition;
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
  readonly labelPlace: LabelPlace;
  /** 矢印の部分。矢印のラベルを含み、前後の空白を含まない */
  readonly arrowRange: Range;
};

export type ChainMention = NodeMention & { readonly id: string };

/** つながりの中の 1 つの矢印の記述。`A --> B & C` のように、複数の矢印を兼ねることがある。 */
export type ChainLink = {
  /** 前後の空白を含む */
  readonly range: Range;
  /** 左のノードごとに、右のノードの順で並べた矢印の ID */
  readonly edgeIds: readonly string[];
  /** `e1@-->` のように、矢印に ID が付いている */
  readonly isNamed: boolean;
};

/** ノードや矢印を指す文。 */
export type FlowStatement =
  | {
      readonly kind: 'chain';
      readonly range: Range;
      /** 直接入っているサブグラフ。いちばん外側なら `null` */
      readonly parent: string | null;
      /** `&` でまとめたノードの組。`links[i]` は `groups[i]` と `groups[i + 1]` を結ぶ */
      readonly groups: readonly (readonly ChainMention[])[];
      readonly links: readonly ChainLink[];
    }
  /** `style`・`class`・`click`。`targets` はノードの ID の並び */
  | { readonly kind: 'reference'; readonly range: Range; readonly targets: Range }
  /** `linkStyle 0,1 …`。`targets` は矢印の番号の並び */
  | { readonly kind: 'linkStyle'; readonly range: Range; readonly targets: Range };

/** 本文から作る図のモデル。 */
export type FlowGraph = {
  readonly direction: Direction;
  readonly nodes: readonly FlowNode[];
  readonly edges: readonly FlowEdge[];
  readonly subgraphIds: readonly string[];
  /** サブグラフの中も含め、本文に現れた順 */
  readonly statements: readonly FlowStatement[];
  /** 見出し（`flowchart TD`）を除く、いちばん外側の最後の文。なければ `null` */
  readonly lastStatement: Range | null;
  /** 見出しの範囲。見出しがなければ `null` */
  readonly header: Range | null;
};
