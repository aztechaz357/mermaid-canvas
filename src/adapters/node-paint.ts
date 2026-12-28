import { contrastRatio, parseColor } from '@mermaid-js/core/theme';
import { CSS_COLORS } from '../domain/css-colors.ts';
import type { Paint } from '../domain/graph.ts';
import { type Text, text } from '../domain/text.ts';

const COLOR = new RegExp(
  `^(?:#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|${CSS_COLORS}|transparent|none)$`,
);
// 色の指定がないときの、文字の色
const INK = '#1f2240';
/** WCAG の、普通の大きさの文字に要るコントラスト */
const READABLE = 4.5;
const MAX_SHOWN = 40;

/** 塗りの上で標準の文字が読みにくければ、黒か白の、読めるほう。Mermaid と同じ決め方。 */
function inkOn(fill: string): string | undefined {
  const color = parseColor(fill);
  const ink = parseColor(INK);
  if (!color || !ink || color[3] < 0.5) return undefined;
  const [r, g, b, alpha] = color;
  const onWhite = (c: number) => c * alpha + 255 * (1 - alpha);
  const back = [onWhite(r), onWhite(g), onWhite(b), 1] as const;
  if (contrastRatio(ink, back) >= READABLE) return undefined;
  const [black, white] = [
    contrastRatio([0, 0, 0, 1], back),
    contrastRatio([255, 255, 255, 1], back),
  ];
  return black >= white ? '#000000' : '#ffffff';
}

/** 名前のある見た目の指定（`classDef`） */
type StyleClass = { readonly styles: readonly string[] } & (
  | { readonly id: string }
  | { readonly name: string }
);

// @trace SPEC-VIEW-026 SPEC-VIEW-027
/**
 * どの図でも、`style`・`classDef`・`class`・`:::` で付けた色をここで読む。許した色だけを使い、
 * ほかの指定は `unpainted` に集めて知らせる。
 */
export function paintReader(classes: readonly StyleClass[] = []) {
  const styles = new Map(classes.map((c) => ['id' in c ? c.id : c.name, c.styles]));
  const values = new Set<string>();
  const properties = new Set<string>();

  /** 後のものほど優先される、宣言の並びから決める */
  const read = (declarations: readonly string[]): Paint | undefined => {
    const paint: { fill?: string; stroke?: string; color?: string } = {};
    for (const declaration of declarations) {
      const at = declaration.indexOf(':');
      if (at < 0) continue;
      const property = declaration.slice(0, at).trim().toLowerCase();
      const written = declaration
        .slice(at + 1)
        .replace(/!important/gi, '')
        .trim();
      const value = written.toLowerCase();
      if (property !== 'fill' && property !== 'stroke' && property !== 'color') {
        if (property) properties.add(property.slice(0, MAX_SHOWN));
      } else if (COLOR.test(value)) {
        // 枠線の色には none と書けないので、同じ見た目の transparent にそろえる
        paint[property] = value === 'none' ? 'transparent' : value;
      } else values.add(`${property}:${written}`.slice(0, MAX_SHOWN));
    }
    const ink = paint.color ?? (paint.fill && inkOn(paint.fill));
    if (ink) paint.color = ink;
    return Object.keys(paint).length > 0 ? paint : undefined;
  };

  return {
    /** 付けた順のクラス、`styles` の順に重ねる。色の指定がなければ、何も足さない */
    paint: (names: readonly string[], own: readonly string[] = []) => {
      const paint = read([...names.flatMap((name) => styles.get(name) ?? []), ...own]);
      return paint ? { paint } : {};
    },
    /** 読んだもののうち、図に出せない指定の説明。`hasLineStyles` は、線の見た目の指定があるか */
    unpainted: (hasLineStyles = false): { readonly unpainted?: readonly Text[] } => {
      const unpainted: Text[] = [];
      if (values.size > 0) {
        const list = [...values].join(', ');
        unpainted.push(
          text(
            `Values that cannot be used as a color are not shown: ${list}`,
            `色として使えない指定は、図に出ません: ${list}`,
          ),
        );
      }
      if (properties.size > 0) {
        const list = [...properties].join(', ');
        unpainted.push(
          text(
            `Styles other than the fill, border and text colors are not shown: ${list}`,
            `塗り・線・文字の色のほかの指定は、図に出ません: ${list}`,
          ),
        );
      }
      if (hasLineStyles)
        unpainted.push(
          text(
            'Colors and widths of arrows (such as linkStyle) are not shown',
            '矢印の色や太さ（linkStyle など）は、図に出ません',
          ),
        );
      return unpainted.length > 0 ? { unpainted } : {};
    },
  };
}
