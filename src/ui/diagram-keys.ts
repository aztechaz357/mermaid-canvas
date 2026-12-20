// @trace SPEC-EDIT-011 SPEC-HIST-002
/** 文字を入れる欄での操作か。そうなら、キーはその欄に効く。 */
export function isTyping({ target }: KeyboardEvent): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
}

/** 元に戻す・やり直すキーなら、どちらか。 */
export function historyKey(event: KeyboardEvent): 'undo' | 'redo' | null {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return null;
  const key = event.key.toLowerCase();
  if (key === 'y') return 'redo';
  if (key !== 'z') return null;
  return event.shiftKey ? 'redo' : 'undo';
}

// @trace SPEC-EXPORT-008
/** 重ねて開いた画面があるか。その間は、後ろの図を変えない。 */
export function isCovered(): boolean {
  return document.querySelector('dialog[open]') !== null;
}
