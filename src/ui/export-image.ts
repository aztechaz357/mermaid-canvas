import type { SvgImage } from '../application/diagram-svg.ts';

export type ImageFormat = 'svg' | 'png';

/** 貼り付けた先で拡大しても、ぼやけにくくする。 */
const PNG_SCALE = 2;
/** ブラウザが描ける画像の上限。超えると空の画像になる。 */
const MAX_SIDE = 16_000;
const MAX_AREA = 200_000_000;

async function toPng({ svg, width, height }: SvgImage): Promise<Blob> {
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
    if (!png) throw new Error('PNG を作れない');
    return png;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// @trace SPEC-EXPORT-002 SPEC-EXPORT-005
/** 画像をファイルとしてダウンロードする。 */
export async function saveImage(image: SvgImage, format: ImageFormat, name: string): Promise<void> {
  const blob =
    format === 'png' ? await toPng(image) : new Blob([image.svg], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name}.${format}`;
  link.click();
  // すぐに消すと、ダウンロードが始まらないブラウザがある
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
