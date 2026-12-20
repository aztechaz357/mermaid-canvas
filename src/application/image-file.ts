export type ImageFormat = 'svg' | 'png';
/** 書き出せる形式と、ボタンに出す名前。 */
export const FORMATS = [
  ['svg', 'SVG'],
  ['png', 'PNG'],
] as const;

type ImageKind = {
  /** 見えている配置のままか、本物の Mermaid で描いたものか */
  readonly drawnBy: 'canvas' | 'mermaid';
  readonly format: ImageFormat;
};

export type ImageFile = ImageKind & { readonly data: Uint8Array<ArrayBuffer> };

// @trace SPEC-EXPORT-001 SPEC-EXPORT-005 SPEC-VSC-009 SPEC-VSC-010
/** 図のファイル名から、画像のファイル名を決める。 */
export function imageFileName(source: string | null, { drawnBy, format }: ImageKind): string {
  const name = source?.replace(/\.[^.]+$/, '') || 'diagram';
  return `${name}${drawnBy === 'mermaid' ? '-mermaid' : ''}.${format}`;
}
