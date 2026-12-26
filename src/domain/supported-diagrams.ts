import { text } from './text.ts';

/** 図にできる種類の名前。知らせと文書のサイトで同じものを使い、片方だけ古くならないようにする。 */
export const SUPPORTED_DIAGRAMS = text(
  'flowcharts, state diagrams, sequence diagrams, class diagrams, ER diagrams, mind maps, Gantt charts, block diagrams, user journeys, timelines, C4 container diagrams, use case diagrams, requirement diagrams and swimlane diagrams',
  'フローチャート・状態遷移図・シーケンス図・クラス図・ER 図・マインドマップ・ガントチャート・ブロック図・ユーザージャーニー・タイムライン・C4 コンテナ図・ユースケース図・要求図・スイムレーン図',
);
