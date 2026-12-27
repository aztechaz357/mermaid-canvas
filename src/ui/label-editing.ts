import { createContext, type MouseEvent } from 'react';
import type { Target } from '../application/code-ranges.ts';
import type { RequirementField } from '../domain/graph.ts';
import type { Fold } from '../domain/mindmap-fold.ts';

/**
 * 図の中で選び、文字を編集する相手。`frame` は、枠か、シーケンス図の区切り。
 * `member` は、クラス図の属性か操作。`annotation` と `typeParameter` はクラスの種類と型引数で、
 * ID はクラスの ID。`requirementId` から `docRef` までは、要求図の項目。`startText` と `endText` は線の両端の多重度で、ID は線の ID
 */
export type LabelTarget = {
  readonly kind:
    | 'node'
    | 'edge'
    | 'frame'
    | 'note'
    | 'member'
    | 'actors'
    | 'techn'
    | 'descr'
    | 'annotation'
    | 'typeParameter'
    | 'requirementId'
    | 'requirementText'
    | 'elementType'
    | 'docRef'
    | 'startText'
    | 'endText';
  readonly id: string;
};

/** 要求図で、文字で書く項目 */
export const FIELD_OF: Partial<Readonly<Record<LabelTarget['kind'], RequirementField>>> = {
  requirementId: 'id',
  requirementText: 'text',
  elementType: 'type',
  docRef: 'docRef',
};

/** 選ぶ相手の種類。種類・型引数・多重度は、文字を編集するだけで選ばない */
export type ChosenKind = 'node' | 'edge' | 'frame' | 'note' | 'member';

type LabelEditing = {
  readonly target: LabelTarget | null;
  readonly commit: (target: LabelTarget, label: string) => void;
  readonly cancel: () => void;
  /** 選んでいるもの */
  readonly chosen?: readonly LabelTarget[];
  /** コードのカーソルがある所の要素 */
  readonly pointed?: readonly Target[];
  readonly choose?: (event: MouseEvent, target: LabelTarget) => void;
  /** 文字の編集を始める */
  readonly edit?: (target: LabelTarget) => void;
  /** ガントチャートのタスクの右の端を `width` だけ引いた。`isDone` は、離したとき */
  readonly resize?: (id: string, width: number, isDone: boolean) => void;
  /** マインドマップで、下に枝のある枝の開閉 */
  readonly folds?: ReadonlyMap<string, Fold>;
  readonly fold?: (id: string) => void;
  /** シーケンス図で、参加者の縦の線から引き始めた高さ。箱から引いていれば `null` */
  readonly pullHeight?: number | null;
  /** シーケンス図で、その高さで続いている参加者の活性の数。0 なら活性の途中ではない */
  readonly activationDepth?: (id: string, y: number) => number;
};

/** 図の中のノードと矢印に、どれを編集中かを伝える。 */
export const LabelEditingContext = createContext<LabelEditing>({
  target: null,
  commit: () => {},
  cancel: () => {},
});
