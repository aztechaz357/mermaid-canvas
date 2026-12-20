import { createContext } from 'react';

type LabelEditing = {
  readonly editingId: string | null;
  readonly commit: (nodeId: string, label: string) => void;
  readonly cancel: () => void;
};

/** 図の中のノードに、どれを編集中かを伝える。 */
export const LabelEditingContext = createContext<LabelEditing>({
  editingId: null,
  commit: () => {},
  cancel: () => {},
});
