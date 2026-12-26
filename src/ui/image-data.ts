import type { SvgImage } from '../application/diagram-svg.ts';
import type { ImageFormat } from '../application/image-file.ts';

/** 貼り付けた先で拡大しても、ぼやけにくくする。 */
const PNG_SCALE = 2;
/** ブラウザが描ける画像の上限。超えると空の画像になる。 */
const MAX_SIDE = 16_000;
const MAX_AREA = 200_000_000;

// @trace SPEC-EXPORT-002 SPEC-EXPORT-009
export async function toPng({ svg, width, height }: SvgImage): Promise<Blob> {
  const scale = Math.min(
    PNG_SCALE,
    MAX_SIDE / width,
    MAX_SIDE / height,
    Math.sqrt(MAX_AREA / (width * height)),
  );
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(width * scale);
    canvas.height = Math.floor(height * scale);
    const context = canvas.getContext('2d');
    if (context) {
      // 暗い背景に貼っても読めるように、白で塗る
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
    }
    const png = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
    if (!png) throw new Error('Could not make a PNG');
    return png;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// @trace SPEC-EXPORT-002 SPEC-EXPORT-005
/** 画像のファイルの中身を作る。 */
export async function imageData(
  image: SvgImage,
  format: ImageFormat,
): Promise<Uint8Array<ArrayBuffer>> {
  if (format === 'svg') return new TextEncoder().encode(image.svg);
  return new Uint8Array(await (await toPng(image)).arrayBuffer());
}
