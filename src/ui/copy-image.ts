import { type Text, text } from '../domain/text.ts';

// @trace SPEC-EXPORT-009 SPEC-EXPORT-010
/**
 * PNG をクリップボードに入れる。できなければ理由を返す。
 * 押した直後でないと断るブラウザがあるので、画像ができるのを待たずに渡し始める。
 */
export async function copyImage(png: Promise<Blob>): Promise<Text | null> {
  // 渡す前に断られたときも、画像の失敗を放置しない
  const isMade = png.then(
    () => true,
    () => false,
  );
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write)
    return text(
      'Copying images is not supported here. Save the image with ↓ PNG instead',
      'ここでは、画像のコピーに対応していません。代わりに「↓ PNG」で保存してください',
    );
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    return null;
  } catch (error) {
    if (!(await isMade))
      return text(
        'Could not make the image. If the diagram is too large, export it as SVG',
        '画像を作れませんでした。図が大きすぎるときは、SVG で書き出してください',
      );
    if (error instanceof DOMException && error.name === 'NotAllowedError')
      return text(
        'Copying to the clipboard is not allowed. Allow it, or save the image with ↓ PNG instead',
        'クリップボードへのコピーが許可されていません。許可するか、代わりに「↓ PNG」で保存してください',
      );
    return text(
      'Could not copy the image. Save it with ↓ PNG instead',
      '画像をコピーできませんでした。代わりに「↓ PNG」で保存してください',
    );
  }
}
