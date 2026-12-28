import type { FlowGraph, Point } from '../domain/graph.ts';
import type { MessagePlace } from '../domain/sequence-edit.ts';

/** 活性の帯と、色を決める参加者の列番号。 */
export type ActivationBar = Box & { readonly participantIndex: number };

import type { JourneyLayout } from './journey-layout.ts';
import type { Side } from './right-angle-route.ts';
import type { TimelineLayout } from './timeline-layout.ts';

export type { Point };

export type Size = { readonly width: number; readonly height: number };
export type Box = Point & Size;

export type GraphSizes = {
  readonly nodes: ReadonlyMap<string, Size>;
  /** ラベルのある矢印だけ */
  readonly edgeLabels: ReadonlyMap<string, Size>;
  /** 題のある枠だけ */
  readonly frameTitles: ReadonlyMap<string, Size>;
  /** メモの文字の大きさと、折り返した文字 */
  readonly notes?: ReadonlyMap<string, Size & { readonly text: string }>;
  /** クラス図の、多重度のある線だけ */
  readonly endLabels?: ReadonlyMap<string, { readonly start?: Size; readonly end?: Size }>;
  /** ER 図の、エンティティの表の列の幅 */
  readonly entityWidths?: ReadonlyMap<string, readonly number[]>;
  /** ガントチャートの、いちばん長い区分の題の幅 */
  readonly sectionWidth?: number;
  /** ガントチャートの、いちばん長い目盛りの文字の幅 */
  readonly tickWidth?: number;
  readonly timelineText?: ReadonlyMap<string, Size>;
  readonly journeyText?: ReadonlyMap<string, Size>;
  /** マインドマップの、折り返したノードの文字 */
  readonly nodeTexts?: ReadonlyMap<string, string>;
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
export type FrameBox = Box & {
  readonly title: Box | null;
  /** レーンの、題を書く帯 */
  readonly band?: Box;
  /** 題を左に倒して、下から上へ書く。`title` は倒した後の場所 */
  readonly turned?: boolean;
};

/** シーケンス図で、参加者から下に伸びる縦の線。 */
export type Lifeline = { readonly x: number; readonly top: number; readonly bottom: number };

/** シーケンス図の枠か区切りの、題の行。`title` は文字の場所で、文字がなければ `null` */
export type SequenceCaption = Box & {
  readonly id: string;
  readonly text: string;
  readonly title: Box | null;
};

/** メモ。`text` は、幅に合わせて折り返した文字 */
export type NoteBox = {
  readonly box: Box;
  readonly text: string;
  /** 付いている相手につなぐ点線。シーケンス図と、全体へのメモでは `null` */
  readonly line: EdgeRoute | null;
};

/** シーケンス図の枠。外側の枠が先に並ぶ */
export type SequenceFrameBox = {
  readonly box: Box;
  readonly word: string;
  /** `rect` の色。ほかの枠では空 */
  readonly color: string;
  /** 種類を書く札 */
  readonly tab: Box;
  /** はじめが枠の題で、後は区切り。`rect` では空 */
  readonly captions: readonly SequenceCaption[];
};

/** シーケンス図の、参加者の囲み（`box`）。`color` は、書かれていなければ空 */
export type SequenceBoxPlace = {
  readonly box: Box;
  readonly color: string;
  readonly caption: SequenceCaption;
};

/** ガントチャートの、棒の後ろに描くものと、時刻と横の位置の対応。 */
export type GanttLayout = {
  readonly size: Size;
  /** 棒を並べる所 */
  readonly plot: Box;
  /** `plot` の左右の端の時刻 */
  readonly start: number;
  readonly end: number;
  /** 区分ごとの帯。`slot` は区分の順番 */
  readonly bands: readonly (Box & { readonly slot: number })[];
  readonly shaded: readonly Box[];
  readonly ticks: readonly { readonly x: number; readonly label: string }[];
  /** 目盛りの文字の中心の高さ。上にも出すなら 2 つ */
  readonly tickRows: readonly number[];
  readonly today: number | null;
  /** 図の題と区分の題。`at` は文字の中心 */
  readonly titles: readonly { readonly text: string; readonly at: Point }[];
  /** 棒の文字を、棒の中と右のどちらに置くか、下に置くか */
  readonly labels: ReadonlyMap<string, 'inside' | 'right' | 'below'>;
};

/** シーケンス図で、この高さから下に足すメッセージの場所 */
export type MessageSlot = { readonly y: number; readonly place: MessagePlace };

export type GraphLayout = {
  /** 左上の座標と大きさ */
  readonly nodes: ReadonlyMap<string, Box>;
  readonly edges: ReadonlyMap<string, EdgeRoute>;
  readonly frames: ReadonlyMap<string, FrameBox>;
  /** スイムレーン図で、どのレーンにも入っていないノードを置く、題のないレーン */
  readonly looseLane?: FrameBox;
  readonly notes?: ReadonlyMap<string, NoteBox>;
  readonly gantt?: GanttLayout;
  readonly journey?: JourneyLayout;
  readonly timeline?: TimelineLayout;
  /** 分岐のひし形につながる線を、角に揃える */
  readonly toCorners?: boolean;
  /** 処理の線を、流れの向きに揃えて引き直す配置 */
  readonly toFlow?: boolean;
  /** 交わる線の片方を、円弧で飛び越えさせる */
  readonly hasJumps?: boolean;
  /** シーケンス図のときだけある。`size` は左上を原点とした、図の全体 */
  readonly sequence?: {
    readonly lifelines: readonly Lifeline[];
    /** 活性の帯。始まった順で、後のものを上に重ねる */
    readonly bars: readonly ActivationBar[];
    readonly frames: readonly SequenceFrameBox[];
    /** 参加者の囲み。いちばん後ろに描く */
    readonly boxes: readonly SequenceBoxPlace[];
    /** 図の題。なければ持たない */
    readonly title?: SequenceCaption;
    readonly size: Size;
    /** 上から順 */
    readonly slots: readonly MessageSlot[];
  };
};

/** 矢印の端を付ける、ノードの辺。決めない端は持たない */
export type EdgeSides = ReadonlyMap<string, { readonly source?: Side; readonly target?: Side }>;

/** 自動配置の差し替え口。 */
export interface LayoutEngine {
  /** `sides` を渡すと、その辺の真ん中から出入りする線に合わせて、ノードを並べる */
  layout(graph: FlowGraph, sizes: GraphSizes, sides?: EdgeSides): GraphLayout;
}
