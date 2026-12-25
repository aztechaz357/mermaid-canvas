import { contrastRatio, parseColor } from '@mermaid-js/core/theme';
import type { FlowParseResult } from '@mermaid-js/diagram-flowchart/language';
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

// @trace SPEC-VIEW-026 SPEC-VIEW-027
/**
 * `style`・`classDef`・`class`・`:::` で付けた色を読む。許した色だけを使い、
 * ほかの指定は `hidden` に集めて知らせる。
 */
export function paintReader({
  classes,
  vertices,
  subgraphs,
  edges,
  defaultStyle,
}: FlowParseResult['model']) {
  const styles = new Map(classes.map((c) => [c.id, c.styles]));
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
  const inClasses = (names: readonly string[]) => names.flatMap((name) => styles.get(name) ?? []);
  const vertexOf = new Map(vertices.map((v) => [v.id, v]));
  const paintOf = (paint: Paint | undefined) => (paint ? { paint } : {});

  return {
    /** すべてのノードに、`default` と `node` のクラスが先に付く */
    node: (id: string) => {
      const vertex = vertexOf.get(id);
      const names = ['default', 'node', ...(vertex?.classes ?? [])];
      return paintOf(read([...inClasses(names), ...(vertex?.styles ?? [])]));
    },
    /** `style` や矢印に枠の名前を書くと、ノードの一覧にも入り、そちらの指定が使われる */
    frame: (id: string) => {
      const vertex = vertexOf.get(id);
      const names = vertex?.classes ?? subgraphs.find((s) => s.id === id)?.classes ?? [];
      return paintOf(read([...inClasses(names), ...(vertex?.styles ?? [])]));
    },
    /** 読んだもののうち、図に出せない指定の説明 */
    hidden: (): Text[] => {
      const [value, property] = [[...values], [...properties]];
      return [
        ...(value.length > 0
          ? [
              text(
                `Values that cannot be used as a color are not shown: ${value.join(', ')}`,
                `色として使えない指定は、図に出ません: ${value.join(', ')}`,
              ),
            ]
          : []),
        ...(property.length > 0
          ? [
              text(
                `Styles other than the fill, border and text colors are not shown: ${property.join(', ')}`,
                `塗り・線・文字の色のほかの指定は、図に出ません: ${property.join(', ')}`,
              ),
            ]
          : []),
        ...(defaultStyle || edges.some((e) => e.style?.length || e.classes?.length)
          ? [
              text(
                'Colors and widths of arrows (such as linkStyle) are not shown',
                '矢印の色や太さ（linkStyle など）は、図に出ません',
              ),
            ]
          : []),
      ];
    },
  };
}
