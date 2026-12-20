/** メッセージの番号を囲む丸の半径。 */
export const NUMBER_RADIUS = 11;

// @trace SPEC-SEQ-009
/** 丸に収まる、番号の文字の大きさ。 */
export function numberFont(number: string): number {
  if (number.length <= 2) return 12;
  return number.length <= 4 ? 9 : 6;
}
