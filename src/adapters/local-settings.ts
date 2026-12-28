import { USUAL_VIEW, type ViewSettingsStore } from '../application/view-settings.ts';

const KEY = 'mermaid-canvas:view';

// @trace SPEC-VIEW-040 SPEC-VIEW-042
/** ブラウザの中に、図の見せ方の設定を残す。 */
export const localSettings: ViewSettingsStore = {
  load() {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
      if (typeof value !== 'object' || value === null) return USUAL_VIEW;
      return {
        toCorners: 'toCorners' in value && value.toCorners === true,
        toFlow: 'toFlow' in value && value.toFlow === true,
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
