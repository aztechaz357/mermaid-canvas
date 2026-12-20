import type { Draft, DraftStore } from '../application/files.ts';

const KEY = 'mermaid-canvas:draft';

function isDraft(value: unknown): value is Draft {
  if (typeof value !== 'object' || value === null) return false;
  const { name, original, text } = value as Partial<Record<keyof Draft, unknown>>;
  return (
    (name === null || typeof name === 'string') &&
    typeof original === 'string' &&
    typeof text === 'string'
  );
}

// @trace SPEC-FILE-008
/** ブラウザの中に、下書きを 1 つだけ残す。 */
export const localDrafts: DraftStore = {
  load() {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
      return isDraft(value) ? value : null;
    } catch {
      return null;
    }
  },
  save(draft) {
    try {
      localStorage.setItem(KEY, JSON.stringify(draft));
      return true;
    } catch {
      return false;
    }
  },
};
