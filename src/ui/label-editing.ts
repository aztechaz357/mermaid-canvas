import { createContext } from 'react';

/** ラベルを編集する相手。 */
export type LabelTarget = { readonly kind: 'node' | 'edge'; readonly id: string };

type LabelEditing = {
  readonly target: LabelTarget | null;
  readonly commit: (target: LabelTarget, label: string) => void;
  readonly cancel: () => void;
};

/** 図の中のノードと矢印に、どれを編集中かを伝える。 */
export const LabelEditingContext = createContext<LabelEditing>({
  target: null,
  commit: () => {},
  cancel: () => {},
});
