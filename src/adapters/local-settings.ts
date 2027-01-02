import { USUAL_VIEW, type ViewSettingsStore } from '../application/view-settings.ts';

// 旧名のまま変えない。変えると、ブラウザに残っている内容を引き継げない
const KEY = 'mermaid-canvas:view';

// @trace SPEC-VIEW-040 SPEC-VIEW-042 SPEC-VIEW-049
/** ブラウザの中に、図の見せ方の設定を残す。 */
export const localSettings: ViewSettingsStore = {
  load() {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
      if (typeof value !== 'object' || value === null) return USUAL_VIEW;
      return {
        toCorners: 'toCorners' in value && value.toCorners === true,
        toFlow: 'toFlow' in value && value.toFlow === true,
        hasJumps: 'hasJumps' in value && value.hasJumps === true,
      };
    } catch {
      return USUAL_VIEW;
    }
  },
  save(settings) {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      // 残せなくても、開いている間は使える
    }
  },
};
