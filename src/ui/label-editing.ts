import { createContext } from 'react';

/** 図の中で選び、文字を編集する相手。`frame` は、枠か、シーケンス図の区切り */
export type LabelTarget = {
  readonly kind: 'node' | 'edge' | 'frame' | 'note';
  readonly id: string;
};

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
