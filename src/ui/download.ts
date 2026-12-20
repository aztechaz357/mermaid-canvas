import type { ImageFile } from '../application/image-file.ts';

const TYPES = { svg: 'image/svg+xml', png: 'image/png' } as const;

// @trace SPEC-EXPORT-001 SPEC-EXPORT-002 SPEC-EXPORT-005
/** 画像を、ブラウザのダウンロードとして渡す。 */
export function download({ data, format }: ImageFile, name: string): void {
  const url = URL.createObjectURL(new Blob([data], { type: TYPES[format] }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // すぐに消すと、ダウンロードが始まらないブラウザがある
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
