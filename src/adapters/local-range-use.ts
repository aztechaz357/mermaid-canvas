import type { RangeUseStore } from '../application/range-use.ts';

// 旧名のまま変えない。変えると、ブラウザに残っている内容を引き継げない
const KEY = 'mermaid-canvas:range-used';

// @trace SPEC-VIEW-043
/** ブラウザの中に、範囲で選んだことがあるかを残す。 */
export const localRangeUse: RangeUseStore = {
  isUsed() {
    try {
      return localStorage.getItem(KEY) !== null;
    } catch {
      return false;
    }
  },
  markUsed() {
    try {
      localStorage.setItem(KEY, 'true');
    } catch {
      // 残せなくても、開いている間は案内を出さない
    }
  },
};
