import type { FlowGraph } from '../domain/graph.ts';
import type { EdgeRoute, Point } from './layout-engine.ts';
import { cornerRadius, type LineJump, toward, withoutStraightPoints } from './route-path.ts';

/** 円弧の半径。場所が足りないときは、`SMALLEST` まで小さくする */
const RADIUS = 6;
const SMALLEST = 3;
/** 線の先の形と重ならないように、線の端から空ける長さ */
const END_ROOM = 14;
/** 曲線を、いくつの線分に分けて調べるか */
const CURVE_STEPS = 8;
/** これより近い円弧は、1 つにつなげる */
const MERGE = 2;
/** 図を分けるます目の大きさ。同じます目を通る線分だけを比べる */
const CELL = 100;

/** 線の一部。曲線の上は、飛び越える側にはしないので、`on` を持たない */
type Piece = {
  readonly from: Point;
  readonly to: Point;
  /** 元の線分と、その始まりから `from` までの長さと、円弧を置ける範囲 */
  readonly on: {
    readonly segment: number;
    readonly offset: number;
    readonly low: number;
    readonly high: number;
  } | null;
};

const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

/** 実際に描く形を、線分に分ける。 */
function piecesOf(given: EdgeRoute): Piece[] {
  const route = withoutStraightPoints(given);
  const { points } = route;
  const pieces: Piece[] = [];
  for (const [i, to] of points.entries()) {
    const from = points[i - 1];
    if (!from) continue;
    const length = distance(from, to);
    if (length === 0) continue;
    const isLast = i === points.length - 1;
    const [before, after] = [
      i === 1 ? 0 : Math.min(cornerRadius(route, i - 1), length / 2),
      isLast ? 0 : Math.min(cornerRadius(route, i), length / 2),
    ];
    const on = {
      segment: i - 1,
      offset: before,
      low: i === 1 ? END_ROOM : before,
      high: length - (isLast ? END_ROOM : after),
    };
    pieces.push({ from: toward(from, to, before), to: toward(to, from, after), on });
    const next = points[i + 1];
    if (!next) continue;
    // 角の丸みは小さいので、曲線の線だけを細かく分ける
    const [start, end] = [toward(to, from, after), toward(to, next, cornerRadius(route, i))];
    const steps = route.smooth ? CURVE_STEPS : 2;
    const at = (t: number): Point => ({
      x: (1 - t) ** 2 * start.x + 2 * t * (1 - t) * to.x + t ** 2 * end.x,
      y: (1 - t) ** 2 * start.y + 2 * t * (1 - t) * to.y + t ** 2 * end.y,
    });
    for (let k = 0; k < steps; k++)
      pieces.push({ from: at(k / steps), to: at((k + 1) / steps), on: null });
  }
  return pieces;
}

const shapes = new WeakMap<EdgeRoute, readonly Piece[]>();
/** ドラッグ中もほとんどの線は変わらないので、覚えておく */
function shapeOf(route: EdgeRoute): readonly Piece[] {
  const pieces = shapes.get(route) ?? piecesOf(route);
  shapes.set(route, pieces);
  return pieces;
}

const cellOf = (at: number) => Math.floor(at / CELL);

/** 2 つの線分が交わる所までの、それぞれの長さ。触れるだけか、重なっていれば `null` */
function crossing(a: Piece, b: Piece): readonly [number, number] | null {
  const [ax, ay] = [a.to.x - a.from.x, a.to.y - a.from.y];
  const [bx, by] = [b.to.x - b.from.x, b.to.y - b.from.y];
  const turn = ax * by - ay * bx;
  if (Math.abs(turn) < 0.001) return null;
  const [dx, dy] = [b.from.x - a.from.x, b.from.y - a.from.y];
  const s = (dx * by - dy * bx) / turn;
  const t = (dx * ay - dy * ax) / turn;
  // 線分のつなぎ目は、片方だけに入れる
  if (s < 0 || s >= 1 || t < 0 || t >= 1) return null;
  return [s * Math.hypot(ax, ay), t * Math.hypot(bx, by)];
}

/** 線分の始まりから、`length` だけ進んだ点 */
function along({ from, to }: Piece, length: number): Point {
  const t = length / (distance(from, to) || 1);
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
}

const flatness = ({ from, to }: Piece) => Math.abs(to.x - from.x) / (distance(from, to) || 1);

/** 線を飛び越えて描ける図か。線を 1 本ずつ上から順に読む図などは除く */
export const canJump = (graph: FlowGraph): boolean =>
  graph.edges.length > 1 &&
  !(graph.sequence || graph.mindmap || graph.gantt || graph.journey || graph.timeline);

// @trace SPEC-VIEW-048
/**
 * 交わる線の片方を、円弧で飛び越えさせる所。
 * 横に近いほうの線が飛び越え、同じなら後に書いた線が飛び越える。
 */
export function lineJumps(
  routes: ReadonlyMap<string, EdgeRoute>,
): ReadonlyMap<string, readonly LineJump[]> {
  const found = new Map<string, LineJump[]>();
  /** 円弧を置けたか */
  const jump = (id: string, { on }: Piece, length: number, radius: number): boolean => {
    if (!on) return false;
    const at = on.offset + length;
    if (at - radius < on.low || at + radius > on.high) return false;
    const jumps = found.get(id) ?? [];
    jumps.push({ segment: on.segment, from: at - radius, to: at + radius, radius });
    found.set(id, jumps);
    return true;
  };
  const cells = new Map<string, { readonly id: string; readonly piece: Piece }[]>();
  for (const [id, route] of routes)
    for (const piece of shapeOf(route)) {
      const { from, to } = piece;
      const [left, right] = [cellOf(Math.min(from.x, to.x)), cellOf(Math.max(from.x, to.x))];
      const [top, bottom] = [cellOf(Math.min(from.y, to.y)), cellOf(Math.max(from.y, to.y))];
      for (let x = left; x <= right; x++)
        for (let y = top; y <= bottom; y++) {
          const key = `${x},${y}`;
          const cell = cells.get(key) ?? [];
          // 同じます目では、後に書いた線を必ず後に調べる
          for (const other of cell) {
            if (other.id === id) continue;
            const at = crossing(other.piece, piece);
            if (!at) continue;
            const { x: atX, y: atY } = along(piece, at[1]);
            // いくつものます目を通る線分どうしは、交わる所のます目でだけ数える
            if (cellOf(atX) !== x || cellOf(atY) !== y) continue;
            const [first, second] = [
              [other.id, other.piece, at[0]],
              [id, piece, at[1]],
            ] as const;
            const isFlatter = flatness(other.piece) > flatness(piece) + 0.01;
            const order = isFlatter ? [first, second] : [second, first];
            for (let radius = RADIUS; radius >= SMALLEST; radius--)
              if (order.some(([line, on, length]) => jump(line, on, length, radius))) break;
          }
          cell.push({ id, piece });
          cells.set(key, cell);
        }
    }
  return new Map([...found].map(([id, jumps]) => [id, merged(jumps)]));
}

/** 近い円弧を、1 つにつなげる。 */
function merged(jumps: readonly LineJump[]): LineJump[] {
  const result: LineJump[] = [];
  for (const next of [...jumps].sort((a, b) => a.segment - b.segment || a.from - b.from)) {
    const last = result.at(-1);
    if (last?.segment === next.segment && next.from < last.to + MERGE)
      result[result.length - 1] = {
        ...last,
        to: Math.max(last.to, next.to),
        radius: Math.min(last.radius, next.radius),
      };
    else result.push(next);
  }
  return result;
}
