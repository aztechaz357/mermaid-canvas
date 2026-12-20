/** 文字を入れる欄での操作か。そうなら、キーはその欄に効く。 */
export function isTyping({ target }: KeyboardEvent): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
}

/** 重ねて開いた画面があるか。その間は、後ろの図を変えない。 */
export function isCovered(): boolean {
  return document.querySelector('dialog[open]') !== null;
}
