import type { DirectionPlace } from './direction.ts';
import type { DaysOff } from './gantt-date.ts';

import type { Text } from './text.ts';

/** 本文中の範囲。`start` を含み、`end` を含まない。単位は文字列の添字。 */
export type Range = { readonly start: number; readonly end: number };

export type Point = { readonly x: number; readonly y: number };

export type Direction = 'TB' | 'BT' | 'LR' | 'RL';

export type NodeShape =
  | 'rectangle'
  | 'rounded'
  | 'diamond'
  | 'circle'
  | 'cylinder'
  /** 状態遷移図の `[*]` と、`<<fork>>`・`<<join>>` */
  | 'start'
  | 'end'
  | 'bar'
  /** シーケンス図の人 */
  | 'actor'
  /** クラス図の、属性と操作を並べる箱 */
  | 'class'
  /** ER 図の、属性の表を付けた箱 */
  | 'entity'
  /** ガントチャートの棒、区切りの点、縦の線 */
  | 'task'
  | 'milestone'
  | 'vert'
  /** 要求図の、種類と項目を並べる箱 */
  | 'requirement'
  | 'element'
  /** 読めるが、GUI ではまだ扱わない形 */
  | 'other';

/** 状態遷移図の、いちばん外側の `[*]`。 */
export const START_ID = 'root_start';
export const END_ID = 'root_end';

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
  | { readonly kind: 'locked'; readonly reason: Text };

/** ノードの形を書き換えるときに、本文のどこに書くか。 */
export type ShapePlace =
  /** すでに書いてある。`range` は括弧の全体、`label` はその中で、引用符を含む */
  | { readonly kind: 'written'; readonly range: Range; readonly label: Range }
  /** 書かれていない。この位置に、かっこごと足せる */
  | { readonly kind: 'absent'; readonly insertAt: number }
  /** 安全に書き換えられない */
  | { readonly kind: 'locked'; readonly reason: Text };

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

/** クラスの属性か操作の 1 行。抽象は斜体、静的は下線になる */
export type ClassMember = {
  /** クラスの中で、本文に書いた順に決まる（`m:A#1`） */
  readonly id: string;
  /** 図に出る文字 */
  readonly text: string;
  readonly look: 'normal' | 'italic' | 'underline';
  /** 本文に書いたとおりの行。前後の空白を除く */
  readonly written: string;
  readonly range: Range;
  /** `A : +x` と書いたときの、その文の全体。`class A { … }` の中なら `null` */
  readonly statement: Range | null;
};

/** クラスの箱の、名前のほかに出すもの。 */
export type ClassBox = {
  /** `<<interface>>` の中の文字。なければ空 */
  readonly annotation: string;
  /** `Name~T~` の `T`。なければ空 */
  readonly type: string;
  readonly attributes: readonly ClassMember[];
  readonly methods: readonly ClassMember[];
};

/** ER 図のエンティティの属性。`keys` は `PK, FK` のように書いたとおり */
/** ER 属性の原文。名前が重複しても、エンティティ内の出現順で行を区別する。 */
export type AttributeRow = { readonly id: string; readonly written: string; readonly range: Range };
export type EntityAttribute = {
  readonly type: string;
  readonly name: string;
  readonly keys: string;
  readonly comment: string;
};

export type C4Field = 'label' | 'techn' | 'descr';
export type C4Item = {
  readonly macro: string;
  readonly range: Range;
  readonly techn: string;
  readonly descr: string;
  readonly places: Partial<Record<C4Field, Range>>;
  readonly locked: boolean;
};
export type C4Boundary = {
  /** 枠の ID。同じ別名の要素があるときだけ、別名と違う */
  readonly id: string;
  readonly alias: string;
  readonly macro: string;
  readonly range: Range;
  /** 種類から `{` まで。安全に消せなければ `null` */
  readonly header: Range | null;
  readonly label: LabelPlace;
  /** 名前のほかの引数。書き換えても変わらないことを確かめるために使う */
  readonly rest: string;
  /** この境界を指す、はじめの関係か色の指定 */
  readonly usedAt: Range | null;
  /** 2 か所で定義している */
  readonly locked: boolean;
};
export type C4Details = {
  /** 2 か所以上で定義した別名 */
  readonly duplicates: readonly string[];
  /** 入れ子の中も含む、すべての文 */
  readonly statements: readonly Range[];
  readonly styledRelations: readonly { from: string; to: string }[];
  readonly boundaries: readonly C4Boundary[];
  readonly settings: readonly string[];
  readonly references: readonly string[];
  readonly hidden: readonly Text[];
};
/** ユースケース図の線の種類。`reversed` は、始点の側に先が付く */
export type UsecaseArrow =
  | 'point'
  | 'reversedPoint'
  | 'line'
  | 'circle'
  | 'reversedCircle'
  | 'cross'
  | 'reversedCross'
  | 'include'
  | 'extend'
  | 'generalization';

/** ユースケース図で、アクターかユースケースを書いた 1 か所。 */
export type UsecaseMention = {
  readonly id: string;
  /** 前に書いた `actor` や、後ろの `@{ … }` を含む */
  readonly range: Range;
  /** 名前。引用符を含む */
  readonly name: Range;
  /** かっこの中の文字。引用符を含む。なければ `null` */
  readonly label: Range | null;
  /** 線の端に名前だけを書いたのではなく、宣言している */
  readonly declares: boolean;
};

/** ユースケース図の文。`mentions` は、文に書かれたアクターとユースケース */
export type UsecaseStatement = {
  readonly range: Range;
  readonly mentions: readonly UsecaseMention[];
} /** `parent` は、直接入っている境界の ID */ & (
  | { readonly kind: 'declare'; readonly parent: string | null }
  | { readonly kind: 'relation'; readonly edgeId: string }
  /** メモや色など、名前で相手を指す文。`word` は、利用者に見せる書き方の名前 */
  | { readonly kind: 'reference'; readonly word: string; readonly targets: readonly string[] }
);

export type UsecaseDetails = {
  /** 境界の中も含め、本文に現れた順 */
  readonly statements: readonly UsecaseStatement[];
  /** 要素と境界ごとの、種類と色。書き換えても変わらないことを確かめるために使う */
  readonly traits: Readonly<Record<string, string>>;
  readonly settings: readonly string[];
  readonly hidden: readonly Text[];
};

/** 要求図の要求の種類。本文に書く言葉 */
export type RequirementKind =
  | 'requirement'
  | 'functionalRequirement'
  | 'interfaceRequirement'
  | 'performanceRequirement'
  | 'physicalRequirement'
  | 'designConstraint';
/** `type` と `docRef` は要素の、ほかは要求の項目 */
export type RequirementField = 'id' | 'text' | 'risk' | 'verifyMethod' | 'type' | 'docRef';
/** 要求図の関係の種類 */
export type RelationWord =
  'contains' | 'copies' | 'derives' | 'satisfies' | 'verifies' | 'refines' | 'traces';
export type RequirementBox = {
  readonly kind: RequirementKind | 'element';
  /** 書いてある項目だけを持つ */
  readonly fields: Partial<Readonly<Record<RequirementField, string>>>;
};

/** 本文に書かれた名前。`label` は図に出る文字で、`range` は引用符を含む */
export type RequirementName = { readonly label: string; readonly range: Range };

export type RequirementStatement = { readonly range: Range } & (
  | {
      readonly kind: 'box';
      /** 同じ名前の 2 つ目からの定義は、図に出ないので `null` */
      readonly nodeId: string | null;
      readonly type: RequirementKind | 'element';
      readonly keyword: Range;
      readonly name: RequirementName;
      /** `{` のすぐ後ろ */
      readonly open: number;
      /** 書いた順。`range` は項目の名前から値まで */
      readonly fields: readonly {
        readonly key: RequirementField;
        readonly range: Range;
        readonly value: Range;
        /** 安全に書き換えられない理由 */
        readonly locked: Text | null;
      }[];
    }
  | {
      readonly kind: 'relation';
      /** 相手がなく、図に出ない関係では `null` */
      readonly edgeId: string | null;
      readonly word: RelationWord;
      readonly from: RequirementName;
      readonly to: RequirementName;
    }
  /** `style`・`class`・`:::` */
  | {
      readonly kind: 'reference';
      readonly word: string;
      readonly targets: readonly RequirementName[];
    }
);

/** 要求図だけにあるもの。 */
export type RequirementDetails = {
  /** 本文に現れた順 */
  readonly statements: readonly RequirementStatement[];
  /** 要求と要素ごとの色。書き換えても変わらないことを確かめるために使う */
  readonly traits: Readonly<Record<string, string>>;
  readonly settings: readonly string[];
  readonly hidden: readonly Text[];
};

/** 本文で指定した色。CSS の色だけで、指定のないものは持たない */
export type Paint = {
  readonly fill?: string;
  readonly stroke?: string;
  readonly color?: string;
};

export type FlowNode = {
  /** 要求図のときだけある */
  readonly requirement?: RequirementBox;
  readonly c4?: C4Item;
  readonly id: string;
  /** 図に出る文字。文字参照は戻し、`<br>` は改行にしてある */
  readonly label: string;
  readonly shape: NodeShape;
  /** フローチャートとスイムレーン図で、色を指定したときだけある */
  readonly paint?: Paint;
  /** フローチャートのノードだけにある */
  readonly shapePlace?: ShapePlace;
  readonly labelPlace: LabelPlace;
  readonly position: NodePosition;
  /** 本文に現れた順 */
  readonly mentions: readonly NodeMention[];
  /** `shape` が `class` のときだけある */
  readonly classBox?: ClassBox;
  /** `shape` が `entity` のときだけある */
  readonly attributes?: readonly EntityAttribute[];
  readonly attributeRows?: readonly AttributeRow[];
};

/**
 * `dotted` は点線の矢印、`line` と `dottedLine` は先のない線。
 * `thick` と `thickLine` は、それぞれの太い線。`other` は、`--x` や `<-->` などの、ほかの線。
 * `cross` と `open` は、シーケンス図の `-x` と `-)`。
 */
export type EdgeKind =
  | 'arrow'
  | 'dotted'
  | 'thick'
  | 'line'
  | 'dottedLine'
  | 'thickLine'
  | 'cross'
  | 'dottedCross'
  | 'open'
  | 'dottedOpen'
  | 'other';

/** ER 図の線の端の数。1、0 か 1、0 以上、1 以上 */
export type Cardinality = 'onlyOne' | 'zeroOrOne' | 'zeroOrMore' | 'oneOrMore';

/**
 * クラス図と ER 図の線の、端に付く形。`extension` は白い三角、`composition` と `aggregation` は
 * 黒と白のひし形、`dependency` は矢印、`lollipop` は丸。ER 図では、数の記号（鳥の足の形）。
 */
export type EndMark =
  | 'none'
  | 'extension'
  | 'composition'
  | 'aggregation'
  | 'dependency'
  | 'lollipop'
  /** ユースケース図の、塗りつぶした丸とばつ印 */
  | 'dot'
  | 'cross'
  /** 要求図の contains の、中に十字のある丸 */
  | 'containment'
  | Cardinality;

/** クラス図と ER 図の線。 */
export type Relation = {
  readonly start: EndMark;
  readonly end: EndMark;
  readonly dotted: boolean;
};

export type FlowEdge = {
  /** 要求図のときだけある、関係の種類 */
  readonly requirement?: RelationWord;
  /** ユースケース図のときだけある。`name` は `e1@-->` の `e1` で、なければ `null` */
  readonly usecase?: { readonly arrow: UsecaseArrow; readonly name: string | null };
  readonly c4?: C4Item;
  readonly id: string;
  /** ノードかサブグラフの ID */
  readonly from: string;
  readonly to: string;
  readonly label: string;
  readonly kind: EdgeKind;
  /** シーケンス図で、図から選べない矢印。`kind` は近い形にしてある */
  readonly isOtherArrow?: true;
  readonly labelPlace: LabelPlace;
  /** 矢印の部分。矢印のラベルを含み、前後の空白を含まない */
  readonly arrowRange: Range;
  /** `--->` のように長く書いて、離す段の数。書かなければ 1 段 */
  readonly length?: number;
  /** シーケンス図で `autonumber` を書いたときだけある、メッセージの番号 */
  readonly number?: string;
  /** シーケンス図で、送る相手の活性を始めるか（`+`）、自分の活性を終えるか（`-`） */
  readonly activation?: Activation;
  /** クラス図と ER 図のときだけある。`startText` と `endText` は多重度で、なければ空 */
  readonly relation?: Relation & { readonly startText: string; readonly endText: string };
};

/** 枠の題やメモを書いた場所。変えるときに、`range` を `before`・文字・`after` で置き換える */
export type TextPlace =
  | {
      readonly kind: 'place';
      readonly range: Range;
      readonly before: string;
      readonly after: string;
      /** 行を分けて書くメモのときだけある、次の行までの改行と字下げ */
      readonly lineBreak?: string;
    }
  | { readonly kind: 'locked'; readonly reason: Text };

/** メモ。 */
export type Note = {
  /** 本文に現れた順に決まる */
  readonly id: string;
  /** 図に出る文字 */
  readonly label: string;
  /** 付いている状態・クラス・参加者。クラス図の全体へのメモでは空 */
  readonly targets: readonly string[];
  /** 状態遷移図とクラス図では、`left` が相手の前、`right` が後ろに並ぶ */
  readonly side: 'left' | 'right' | 'over';
  /** 直接入っている枠。シーケンス図では使わない */
  readonly parent: string | null;
  /** シーケンス図の `wrap:`。幅に合わせて折り返す */
  readonly wraps?: boolean;
  readonly range: Range;
  readonly place: TextPlace;
};

/** 枠を書いた場所。 */
export type FramePlace = {
  /** `subgraph S[題]` や `state S {` */
  readonly header: Range;
  /** `end` か `}` */
  readonly close: Range;
  /** 中の `direction` の文 */
  readonly directions: readonly Range[];
  /** 中の最後の文 */
  readonly last: Range | null;
  readonly title: TextPlace;
};

/** ノードを囲む枠。`region` は、入れ子の状態の中を `--` で区切った部分 */
export type Frame = {
  readonly id: string;
  readonly kind:
    | 'subgraph'
    | 'lane'
    | 'state'
    | 'region'
    | 'namespace'
    | 'block'
    | 'c4'
    | 'boundary';
  /** 図に出る文字。なければ空 */
  readonly title: string;
  /** 直接入っている枠。いちばん外側なら `null` */
  readonly parent: string | null;
  /** 直接入っているノード */
  readonly nodeIds: readonly string[];
  /** 枠の中だけの向き。書かれていなければ `null` */
  readonly direction: Direction | null;
  /** 図から変えられる枠のときだけある */
  readonly place?: FramePlace;
  /** フローチャートとスイムレーン図で、色を指定したときだけある */
  readonly paint?: Paint;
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
  /** `style`・`class`・`click`。`targets` はノードの ID の並びの範囲で、`ids` はその中身 */
  | {
      readonly kind: 'reference';
      readonly range: Range;
      readonly targets: Range;
      readonly ids: readonly string[];
    }
  /** `linkStyle 0,1 …`。`targets` は矢印の番号の並び */
  | { readonly kind: 'linkStyle'; readonly range: Range; readonly targets: Range };

/** 状態遷移図の文。`parent` は直接入っている状態で、いちばん外側なら `null` */
export type StateStatement =
  | {
      readonly kind: 'state';
      readonly range: Range;
      readonly parent: string | null;
      readonly mention: ChainMention;
      /** `A : 文字` などの、文字の部分 */
      readonly description: Range | null;
    }
  | {
      readonly kind: 'transition';
      /** 矢印の文字を含む */
      readonly range: Range;
      readonly parent: string | null;
      readonly edgeId: string;
      readonly from: ChainMention;
      readonly to: ChainMention;
    }
  /** `note` は、図に出ないメモでは `null` */
  | {
      readonly kind: 'note';
      readonly range: Range;
      readonly parent: string | null;
      readonly target: string;
      readonly note: Note | null;
    }
  /** `class`・`style`・`click`。`targets` は状態の ID の並び */
  | { readonly kind: 'reference'; readonly range: Range; readonly targets: Range };

/** 状態遷移図だけにあるもの。 */
export type StateDetails = {
  /** 入れ子の中も含め、本文に現れた順 */
  readonly statements: readonly StateStatement[];
  /** 状態ごとの、入っている枠と色。書き換えても変わらないことを確かめるために使う */
  readonly traits: Readonly<Record<string, string>>;
};

/** クラス図の文。`parent` は直接入っている namespace の文の `key` で、いちばん外側なら `null` */
export type ClassStatement = { readonly range: Range; readonly parent: string | null } & (
  | {
      readonly kind: 'class';
      readonly mention: ChainMention;
      /** `["文字"]` の全体 */
      readonly label: Range | null;
      /** `{ … }` の全体と、中の属性と操作の行 */
      readonly body: { readonly range: Range; readonly members: readonly Range[] } | null;
    }
  | {
      readonly kind: 'relation';
      readonly edgeId: string;
      readonly from: ChainMention;
      readonly to: ChainMention;
      /** 両端の多重度。引用符を含む */
      readonly startLabel: Range | null;
      readonly endLabel: Range | null;
    }
  /** `A : +x` */
  | { readonly kind: 'member'; readonly mention: ChainMention }
  /** `<<interface>> A` や `note for A`。`target` がなければ、図全体へのメモ */
  | { readonly kind: 'about'; readonly target: string | null; readonly note?: Note }
  | {
      readonly kind: 'namespace';
      readonly key: string;
      /** 入っている枠の名前も含めて決まる、枠の ID */
      readonly frameId: string;
      /** 書いてある名前。`P.Q` のように、外側の名前を含むことがある */
      readonly name: Range;
      /** `["文字"]` の全体 */
      readonly label: Range | null;
      /** 名前から `{` まで */
      readonly header: Range;
      /** `}` */
      readonly close: Range;
      /** 中の最後の文 */
      readonly last: Range | null;
    }
  /** `style`・`cssClass`・`click` など。`targets` はクラスの ID の並び */
  | { readonly kind: 'reference'; readonly targets: Range }
);

/** 種類（`<<interface>>`）を書いた 1 か所。 */
export type AnnotationPlace = {
  /** `<<` と `>>` の間 */
  readonly name: Range;
  /** 外すときに消す範囲 */
  readonly remove: Range;
  /** `class A <<x>>`、`{ … }` の中の行、`<<x>> A` や `A : <<x>>` の文 */
  readonly kind: 'header' | 'body' | 'statement';
};

/** クラス図だけにあるもの。 */
export type ClassDetails = {
  /** クラスごとの、種類を書いた場所。本文に現れた順 */
  readonly annotations: Readonly<Record<string, readonly AnnotationPlace[]>>;
  /** クラスごとの種類。図に出るのは、はじめの 1 つ */
  readonly annotationNames: Readonly<Record<string, readonly string[]>>;
  /** namespace の中も含め、本文に現れた順 */
  readonly statements: readonly ClassStatement[];
  /** クラスごとの、属性・色など。書き換えても変わらないことを確かめるために使う */
  readonly traits: Readonly<Record<string, string>>;
  /** 足したばかりのクラスの、`traits` の値 */
  readonly blankTrait: string;
};

/** ER 図の文。`parent` は直接入っている subgraph の文の `key` で、いちばん外側なら `null` */
export type ErStatement = { readonly range: Range; readonly parent: string | null } & (
  | {
      readonly kind: 'entity';
      readonly block: Range | null;
      readonly mention: ChainMention;
      /** `[表示名]` の中。引用符を含む */
      readonly alias: Range | null;
    }
  | {
      readonly kind: 'relationship';
      /** 図に出ない、subgraph につないだ線では `null` */
      readonly edgeId: string | null;
      readonly from: ChainMention;
      readonly to: ChainMention;
      /** `||--o{` や `one or more to zero or one` */
      readonly line: Range;
      /** `:` の後の文字。引用符を含む */
      readonly label: Range;
    }
  /** `key` は文ごとに違う。同じ名前の subgraph を、何か所にも書けるため */
  | { readonly kind: 'subgraph'; readonly key: string; readonly name: string }
  /** `style`・`class`。`targets` はエンティティの ID の並び */
  | { readonly kind: 'reference'; readonly targets: Range }
);

/** ER 図だけにあるもの。 */
export type ErDetails = {
  /** subgraph の中も含め、本文に現れた順 */
  readonly statements: readonly ErStatement[];
  /** エンティティごとの所属と色。属性行は別に比べる。 */
  readonly traits: Readonly<Record<string, string>>;
  /** 足したばかりのエンティティの、`traits` の値 */
  readonly blankTrait: string;
  /** subgraph につないだ線の数。図には出ない */
  readonly hiddenLines: number;
};

/** マインドマップの 1 つの枝が、本文のどこにあるか。 */
export type MindmapPlace = {
  /** 親の枝。根なら `null` */
  readonly parent: string | null;
  /** 枝の文。形と文字を含む */
  readonly statement: Range;
  /** 枝の文と、その後ろの `::icon()`・`:::` の行の終わり */
  readonly end: number;
  /** 行の先頭の字下げ。書いたとおりの文字 */
  readonly indent: string;
  /** 形の中の文字。形がなく、名前がそのまま文字なら `null` */
  readonly text: Range | null;
};

export type MindmapDetails = {
  /** 枝の ID ごとの場所。本文に現れた順 */
  readonly places: Readonly<Record<string, MindmapPlace>>;
  /** 枝ごとの、書いたとおりの形・アイコン・クラス。書き換えても変わらないことを確かめるために使う */
  readonly traits: Readonly<Record<string, string>>;
  /** 1 段の字下げ。本文に親子がなければ空白 2 つ */
  readonly unit: string;
  /** アイコン・クラス・Markdown の文字がいくつあるか。図には出ない */
  readonly hidden: { readonly icons: number; readonly classes: number; readonly markdown: number };
};

/** ガントチャートの 1 つのタスクが、本文のどこにあり、いつからいつまでか。 */
export type GanttTask = {
  /** ノードの ID */
  readonly id: string;
  readonly statement: Range;
  /** `done`・`crit` など。書いた順 */
  readonly tags: readonly string[];
  /** 本文に書いてある印。同じ印を重ねて書いてあれば、その数だけある。範囲は次の印か欄の手前まで */
  readonly marks: readonly { readonly tag: string; readonly range: Range }[];
  /** 印の後ろの、`,` で区切った欄。読み取れなければ `null` */
  readonly fields: readonly Range[] | null;
  /** 欄の文字。`fields` と同じ順 */
  readonly written: readonly string[];
  /** 始まりの決め方。`previous` は書いてなく、前のタスクの終わりから始まる */
  readonly startBy: 'date' | 'after' | 'previous';
  readonly endBy: 'date' | 'duration' | 'until';
  /** `after`・`until` が指すタスク。なければ、書いたままの名前に `?` を付ける */
  readonly refers: readonly string[];
  readonly start: number | null;
  /** 休みの日で延びた分を含む */
  readonly end: number | null;
  /** 棒を描く終わり。終わりに続く休みの日は含まない */
  readonly drawnEnd: number | null;
};

/** ガントチャートだけにあるもの。タスクはノードとして持つ。 */
export type GanttDetails = {
  /** 本文に現れた順。`nodes` と同じ */
  readonly tasks: readonly GanttTask[];
  /** 区分とタスクの文。本文に現れた順。区分の `id` は `null` */
  readonly rows: readonly {
    readonly id: string | null;
    readonly title: string;
    readonly range: Range;
  }[];
  /** `click` の文と、それが指すタスク */
  readonly clicks: readonly { readonly range: Range; readonly targets: readonly string[] }[];
  readonly title: string;
  readonly dateFormat: string;
  /** 終わりの日付を、その日の終わりとする */
  readonly inclusiveEnd: boolean;
  readonly daysOff: DaysOff;
  /** 日付の目盛り */
  readonly ticks: readonly { readonly time: number; readonly label: string }[];
  /** 色を付ける、休みの期間 */
  readonly shaded: readonly { readonly start: number; readonly end: number }[];
  readonly topAxis: boolean;
  /** 今日の線。描かないなら `null` */
  readonly today: number | null;
  /** 設定や題の文。書き換えても変わらないことを確かめるために使う */
  readonly settings: readonly string[];
  /** 日付が決まらないときに使う、今日の始まり */
  readonly midnight: number;
  /** まだ図に出せないもの。詰めた表示、リンク、今日の線の見た目 */
  readonly hidden: readonly ('compact' | 'click' | 'todayStyle')[];
};

/** 矢印に付ける、活性の始まりと終わり。 */
export type Activation = 'start' | 'end';

/** シーケンス図の枠（`alt` など）か、その区切り（`else` など）。 */
export type SequenceFrame = {
  /** `alt`・`loop`・`else` など、種類を表す言葉。`rect` もある */
  readonly word: string;
  /** 条件などの文字。`rect` では、書かれたとおりの色 */
  readonly title: string;
  readonly labelPlace: LabelPlace;
  /** `box` の色。書かれていなければ持たない */
  readonly color?: string;
  /** 始まりの行の、種類と文字の範囲 */
  readonly header: Range;
};

/** 参加者の囲み。`key` は、その文の `key` */
export type SequenceBox = {
  readonly key: string;
  readonly members: readonly string[];
  /** Mermaid が描くか。先に現れた参加者を書き直しただけの囲みは、描かれない */
  readonly isDrawn: boolean;
};

/** シーケンス図の文。枠は、中の文より先に並ぶ */
export type SequenceStatement = {
  /** `moment` は `create` と `destroy`。`section` は `else` などで始まる、枠の後半 */
  readonly kind:
    | 'participant'
    | 'moment'
    | 'message'
    | 'note'
    | 'activation'
    | 'block'
    | 'section'
    | 'other';
  readonly range: Range;
  /** 直接入っている枠の `key`。いちばん外側なら空 */
  readonly parent: string;
  /** 枠か、図に出ている題でなければ `null` */
  readonly key: string | null;
  /** 文に書かれた参加者 */
  readonly refs: readonly ChainMention[];
  /** メッセージの ID */
  readonly edgeId: string | null;
  /** 枠と区切りと題のときだけある */
  readonly frame?: SequenceFrame;
  /** `kind` が `note` のときだけある */
  readonly note?: Note;
  /** 参加者と文字を除いた部分。メッセージなら矢印、枠なら種類、メモなら置き場所 */
  readonly rest: string;
  /** 活性の始まり（1）と終わり（-1） */
  readonly turns: readonly { readonly id: string; readonly by: number }[];
};

/** シーケンス図の、図にそのまま出せないもの。`activation` は終わりのない活性、`box` は Mermaid が描かない囲み */
export type SequenceFeature = 'activation' | 'arrow' | 'box' | 'lifetime';

/** シーケンス図だけにあるもの。参加者はノード、メッセージは矢印として持つ。 */
export type SequenceDetails = {
  /** 枠の中も含め、本文に現れた順 */
  readonly statements: readonly SequenceStatement[];
  /** 本文に現れた順。描かれないものも含む */
  readonly boxes: readonly SequenceBox[];
  /** 参加者ごとの、種類とリンク。書き換えても変わらないことを確かめるために使う */
  readonly traits: Readonly<Record<string, string>>;
  /** 途中で現れるか、いなくなる参加者と、そのときのメッセージの番号。なければ -1 */
  readonly lifetimes: readonly { readonly id: string; readonly messages: readonly number[] }[];
  /** 本文に現れた順 */
  readonly hidden: readonly SequenceFeature[];
};

/** ブロック図の 1 つの箱・枠・空き。幅と置き場所は最初の記述で決まる。 */
export type BlockCell = {
  readonly id: string;
  readonly span: number;
  readonly space: boolean;
  readonly range: Range;
  /** 幅の数字。指定がなければ挿入位置、書き換えられなければ null */
  readonly width: Range | null;
  readonly linked: boolean;
  readonly traits: string;
};

export type BlockGrid = {
  readonly parent: string | null;
  readonly columns: number;
  readonly count: Range | null;
  readonly cells: readonly BlockCell[];
  readonly title: LabelPlace | null;
  readonly first: Range | null;
  readonly last: Range | null;
};

export type BlockDetails = {
  readonly grids: readonly BlockGrid[];
  /** 線の両端を含め、本文に現れた順。削除するときに使う */
  readonly parts: readonly {
    readonly kind: 'node' | 'edge';
    readonly id: string;
    readonly range: Range;
    readonly bare: boolean;
  }[];
  readonly settings: readonly string[];
  readonly references: readonly string[];
  readonly hidden: readonly Text[];
};

/** 作業の ID は本文の順に決まり、並べ替えると振り直される。 */
export type JourneyTask = {
  readonly id: string;
  readonly title: string;
  readonly range: Range;
  readonly score: number;
  readonly scoreRange: Range;
  readonly actors: readonly string[];
  readonly actorRanges: readonly Range[];
  /** 人の欄の始まりのコロン。欄がなければ null */
  readonly separator: number | null;
  /** Mermaid が読み飛ばす欄やコメントと区別できない書き方 */
  readonly ambiguous: boolean;
};

export type TimelineItem = {
  readonly id: string;
  readonly label: string;
  /** 出来事では先頭のコロンも含む。 */
  readonly range: Range;
  readonly name: Range;
  readonly ambiguous: boolean;
};
export type TimelinePeriod = TimelineItem & {
  /** 最初の区分より前は -1。同名の区分は出現順で区別する。 */
  readonly section: number;
  readonly events: readonly TimelineItem[];
};
export type TimelineDetails = {
  readonly title: string;
  readonly vertical: boolean;
  readonly sections: readonly { title: string; range: Range }[];
  readonly periods: readonly TimelinePeriod[];
  readonly settings: readonly string[];
  readonly hidden: readonly Text[];
};

export type JourneyDetails = {
  readonly title: string;
  readonly rows: readonly (
    | JourneyTask
    | { readonly id: null; readonly title: string; readonly range: Range }
  )[];
  readonly tasks: readonly JourneyTask[];
  readonly settings: readonly string[];
  readonly hidden: readonly Text[];
};

/** 本文から作る図のモデル。 */
export type FlowGraph = {
  readonly direction: Direction;
  /** フローチャートとスイムレーン図だけにある */
  readonly directionPlace?: DirectionPlace;
  readonly nodes: readonly FlowNode[];
  readonly edges: readonly FlowEdge[];
  /** 外側の枠が先に並ぶ */
  readonly frames: readonly Frame[];
  /** サブグラフの中も含め、本文に現れた順 */
  readonly statements: readonly FlowStatement[];
  /** 本文に現れた順。フローチャートにはない */
  readonly notes?: readonly Note[];
  /** 色などの見た目の指定のうち、図に出せないものの説明。なければ持たない */
  readonly unpainted?: readonly Text[];
  /** 状態遷移図のときだけある。`statements` の代わりに使う */
  readonly state?: StateDetails;
  /** クラス図のときだけある。`statements` の代わりに使う */
  readonly classes?: ClassDetails;
  /** ER 図のときだけある。`statements` の代わりに使う */
  readonly er?: ErDetails;
  /** マインドマップのときだけある。`statements` の代わりに使う */
  readonly mindmap?: MindmapDetails;
  /** ガントチャートのときだけある。`statements` の代わりに使う */
  readonly gantt?: GanttDetails;
  readonly journey?: JourneyDetails;
  readonly timeline?: TimelineDetails;
  readonly block?: BlockDetails;
  readonly c4?: C4Details;
  /** スイムレーン図のときだけある。図に使われない指定の説明を持つ。ほかはフローチャートと同じ */
  readonly swimlane?: { readonly hidden: readonly Text[] };
  /** ユースケース図のときだけある。`statements` の代わりに使う */
  readonly usecase?: UsecaseDetails;
  /** 要求図のときだけある。`statements` の代わりに使う */
  readonly requirement?: RequirementDetails;
  /** シーケンス図のときだけある。`statements` の代わりに使う */
  readonly sequence?: SequenceDetails;
  /** 見出し（`flowchart TD`）を除く、いちばん外側の最後の文。なければ `null` */
  readonly lastStatement: Range | null;
  /** 見出しの範囲。見出しがなければ `null` */
  readonly header: Range | null;
};
