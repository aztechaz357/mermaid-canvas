import type { Box } from './layout-engine.ts';

// @trace SPEC-SEQ-012
/** 札の右下を、斜めに切る大きさ。 */
const CUT = 7;

/** 枠の種類を書く札の形。 */
export function tabPath({ x, y, width, height }: Box): string {
  const [right, bottom] = [x + width, y + height];
  return `M${x},${y} H${right} V${bottom - CUT} L${right - CUT * 1.2},${bottom} H${x} Z`;
}

/** 枠の題と区切りの文字は、Mermaid と同じく角かっこで囲む。 */
export const captionText = (text: string) => `[${text}]`;

/** 図に出す、枠の題。囲みの見出しと図の題は、書いたまま出す。 */
export const shownTitle = ({ word, title }: { readonly word: string; readonly title: string }) =>
  word === 'box' || word === 'title' ? title : captionText(title);

/** 参加者の囲みの線の色。 */
export const BOX_STROKE = '#8a90a0';

/** 参加者の囲みの塗り。色を書いていなければ塗らない。 */
export const boxFill = (color: string) => (color === '' ? 'none' : rectColor(color));

/** 図に出せる色だけを通す。ほかは、うすい灰色にする。 */
export function rectColor(written: string): string {
  return /^(?:#[\da-f]{3,8}|[a-z]+|(?:rgb|hsl)a?\([\d\s.,%/]+\))$/i.test(written)
    ? written
    : '#f0f0f4';
}
