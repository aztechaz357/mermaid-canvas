import type { Text } from '../domain/text.ts';
import type { SvgImage } from './diagram-svg.ts';

export type RenderedDiagram = SvgImage & {
  /** Mermaid が反映しなかった指定など、利用者に見せる説明。Mermaid の文は英語だけ */
  readonly notes: readonly (Text | string)[];
};

/** 本物の Mermaid で描く差し替え口。描けなければ失敗する。 */
export interface DiagramRenderer {
  render(source: string): Promise<RenderedDiagram>;
}
