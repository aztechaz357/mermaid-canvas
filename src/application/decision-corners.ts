import { isWithin } from '../domain/frame-connect.ts';
import type { Direction, FlowEdge, FlowGraph, NodeShape } from '../domain/graph.ts';
import { isFlowchart } from '../domain/plan-edit.ts';
import { centerOf } from './geometry.ts';
import type { Box, EdgeSides, GraphLayout, Point } from './layout-engine.ts';
import type { Side } from './right-angle-route.ts';

/** 図ごとに 1 度だけ計算して、覚えておく。図は書き換えないので、古くならない */
const perGraph = <T>(make: (graph: FlowGraph) => T) => {
  const known = new WeakMap<FlowGraph, T>();
  return (graph: FlowGraph): T => {
    const before = known.get(graph);
    if (before !== undefined) return before;
    const made = make(graph);
    known.set(graph, made);
    return made;
  };
};

const edgesByEnd = perGraph((graph) => {
  const edges = new Map<string, FlowEdge[]>();
  for (const e of graph.edges)
    for (const id of new Set([e.from, e.to])) {
      const known = edges.get(id);
      if (known) known.push(e);
      else edges.set(id, [e]);
    }
  return edges;
});

/** ノードか枠につながる線。本文の順に並ぶ */
export const edgesOf = (graph: FlowGraph, id: string): readonly FlowEdge[] =>
  edgesByEnd(graph).get(id) ?? [];

export const shapesOf = perGraph(
  ({ nodes }): ReadonlyMap<string, NodeShape> => new Map(nodes.map((n) => [n.id, n.shape])),
);

const directions = perGraph(() => new Map<string, Direction>());

type Places = Pick<GraphLayout, 'nodes' | 'frames'>;

/** 分岐 1 つの、線の角。 */
export type Decision = {
  readonly id: string;
  /** まっすぐ進む出口 */
  readonly main: FlowEdge;
  /** この分岐につながる線の、分岐の側の角 */
  readonly corners: ReadonlyMap<string, Side>;
};

type Flow = {
  /** 流れの向きに進んだ長さ */
  readonly along: (p: Point) => number;
  /** 流れを横切る向きの位置。右か下ほど大きい */
  readonly across: (p: Point) => number;
  readonly enter: Side;
  readonly leave: Side;
  /** 流れを横切る側の、位置の小さいほうと大きいほう */
  readonly before: Side;
  readonly after: Side;
};

const upright = { across: (p: Point) => p.x, before: 'left', after: 'right' } as const;
const sideways = { across: (p: Point) => p.y, before: 'top', after: 'bottom' } as const;
export const FLOWS: Readonly<Record<Direction, Flow>> = {
  TB: { ...upright, along: (p) => p.y, enter: 'top', leave: 'bottom' },
  BT: { ...upright, along: (p) => -p.y, enter: 'bottom', leave: 'top' },
  LR: { ...sideways, along: (p) => p.x, enter: 'left', leave: 'right' },
  RL: { ...sideways, along: (p) => -p.x, enter: 'right', leave: 'left' },
};

/** 線の付き方を揃えられる図か。スイムレーン図は、もともと角に寄せて描く */
export const isAlignable = (graph: FlowGraph): boolean =>
  (!!graph.state || isFlowchart(graph)) && !graph.swimlane;

/** 分岐の線を角に揃えられる図か */
export const hasDecisions = (graph: FlowGraph): boolean =>
  isAlignable(graph) && graph.nodes.some((n) => n.shape === 'diamond');

/** ノードのある所の、流れの向き。Mermaid と同じく、線が縁を横切る枠の中だけの向きは使わない。 */
export function directionAt(graph: FlowGraph, nodeId: string): Direction {
  const known = directions(graph);
  const direction = known.get(nodeId) ?? findDirection(graph, nodeId);
  known.set(nodeId, direction);
  return direction;
}

function findDirection(graph: FlowGraph, nodeId: string): Direction {
  let frame = graph.frames.find((f) => f.nodeIds.includes(nodeId));
  while (frame) {
    const { id, direction, parent } = frame;
    const isCrossed = () =>
      graph.edges.some((e) => isWithin(graph, e.from, id) !== isWithin(graph, e.to, id));
    if (direction && !isCrossed()) return direction;
    frame = graph.frames.find((f) => f.id === parent);
  }
  return graph.direction;
}

export const boxOf = ({ nodes, frames }: Places, id: string): Box | undefined =>
  nodes.get(id) ?? frames.get(id);

// @trace SPEC-VIEW-038
/**
 * 線を角に揃える分岐と、それぞれの線の角。
 * 出口が 2 本か 3 本のものだけ。戻り線のための角が残らないものと、自分に戻る線のあるものは除く。
 */
export function decisionsOf(
  graph: FlowGraph,
  places: Places,
  skipped: ReadonlySet<string> = new Set(),
): Decision[] {
  if (!hasDecisions(graph)) return [];
  return graph.nodes.flatMap(({ id, shape }): Decision[] => {
    const box = places.nodes.get(id);
    if (shape !== 'diamond' || !box || skipped.has(id)) return [];
    const touching = edgesOf(graph, id);
    if (touching.some((e) => e.from === e.to)) return [];
    const flow = FLOWS[directionAt(graph, id)];
    const center = centerOf(box);
    const farOf = (e: FlowEdge) => {
      const far = boxOf(places, e.from === id ? e.to : e.from);
      return far ? centerOf(far) : center;
    };
    const isAhead = (e: FlowEdge) => flow.along(farOf(e)) > flow.along(center) + 1;

    const outs = touching.filter((e) => e.from === id);
    // 前へ戻る出口を、先へまっすぐ進む線にはしない
    const main = outs.find(isAhead) ?? outs[0];
    if (!main || outs.length < 2 || outs.length > 3) return [];
    const [near, far] = outs
      .filter((e) => e !== main)
      .sort((a, b) => flow.across(farOf(a)) - flow.across(farOf(b)));
    if (!near) return [];
    const corners = new Map<string, Side>([[main.id, flow.leave]]);
    let free: Side | null = null;
    if (far) {
      corners.set(near.id, flow.before);
      corners.set(far.id, flow.after);
    } else {
      const isBefore = flow.before === 'top' && flow.across(farOf(near)) < flow.across(center) - 1;
      corners.set(near.id, isBefore ? flow.before : flow.after);
      free = isBefore ? flow.after : flow.before;
    }
    for (const e of touching.filter((e) => e.to === id)) {
      const corner = isAhead(e) ? free : flow.enter;
      if (!corner) return [];
      corners.set(e.id, corner);
    }
    return [{ id, main, corners }];
  });
}

/** 線ごとに、両端のうち分岐につながる側の角をまとめる。 */
export function edgeSides(graph: FlowGraph, decisions: readonly Decision[]): EdgeSides {
  const sides = new Map<string, { source?: Side; target?: Side }>();
  for (const { id, corners } of decisions)
    for (const e of edgesOf(graph, id)) {
      const corner = corners.get(e.id);
      if (!corner) continue;
      const key = e.from === id ? 'source' : 'target';
      sides.set(e.id, { ...sides.get(e.id), [key]: corner });
    }
  return sides;
}

// @trace SPEC-VIEW-041
/** 流れに揃えるとき、線の端が付く側。分岐と枠は、決めないので `null` */
export function flowSide(graph: FlowGraph, id: string, which: 'source' | 'target'): Side | null {
  const shape = shapesOf(graph).get(id);
  if (!shape || shape === 'diamond') return null;
  const flow = FLOWS[directionAt(graph, id)];
  return which === 'source' ? flow.leave : flow.enter;
}

/** 流れをさかのぼる線の、両端の側。回り込む場所を、自動配置で空けておくために使う。 */
export function returnSides(graph: FlowGraph, places: Places): EdgeSides {
  return new Map(
    graph.edges.flatMap((e) => {
      const [from, to] = [boxOf(places, e.from), boxOf(places, e.to)];
      const { along } = FLOWS[directionAt(graph, e.from)];
      if (!from || !to || e.from === e.to || along(centerOf(to)) > along(centerOf(from)) + 1)
        return [];
      const [source, target] = [flowSide(graph, e.from, 'source'), flowSide(graph, e.to, 'target')];
      return [[e.id, { ...(source && { source }), ...(target && { target }) }] as const];
    }),
  );
}
