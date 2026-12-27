import { lineEndAt } from './append-line.ts';
import type { FlowGraph, FlowStatement, Frame, Range } from './graph.ts';
import { insertInside } from './group-edit.ts';
import type { EditPlan, GraphOperation } from './plan-edit.ts';
import { type Text, text } from './text.ts';
import { deleteStatement, eolOf, indentAt, type TextEdit } from './text-edit.ts';

export type SwimlaneOperation =
  /** ノードを別のレーンへ移す。`lane` が `null` なら、レーンの外へ出す */
  | {
      readonly kind: 'placeInLane';
      readonly nodeIds: readonly string[];
      readonly lane: string | null;
    }
  /** レーンを 1 つ前（-1）か後ろ（1）へ動かす */
  | { readonly kind: 'moveLane'; readonly frameId: string; readonly by: -1 | 1 };

type Chain = Extract<FlowStatement, { kind: 'chain' }>;

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });
const slice = (source: string, { start, end }: Range) => source.slice(start, end);

const MISSING = text('The lane is not in the code', 'レーンが本文にありません');
export const ONLY_LANES = text(
  'This operation is for swimlane diagrams',
  'スイムレーン図で使う操作です',
);
export const IN_CODE = text(
  'Change this frame in the code, because it is written in two or more places',
  '2 か所以上に書いた枠は、コードで変えてください',
);
export const RENUMBERED = text(
  'This would change the order of the arrows, and the numbers in linkStyle would mean other arrows. Change it in the code',
  '矢印の順番が変わり、linkStyle の番号が別の矢印を指すようになります。コードで変えてください',
);

/** いちばん外側の枠。 */
export const lanesOf = (graph: FlowGraph): Frame[] => graph.frames.filter((f) => f.parent === null);

/** 枠が入っているレーンの ID。枠がレーンなら、その ID。 */
function laneAround(graph: FlowGraph, frameId: string | null): string | null {
  const frame = graph.frames.find((f) => f.id === frameId);
  return frame && frame.parent !== null ? laneAround(graph, frame.parent) : (frame?.id ?? null);
}

/** ノードが入っているレーンの ID。どのレーンにもなければ `null` */
export const laneOf = (graph: FlowGraph, nodeId: string): string | null =>
  laneAround(graph, graph.frames.find((f) => f.nodeIds.includes(nodeId))?.id ?? null);

const chainsOf = (graph: FlowGraph) =>
  graph.statements.filter((s): s is Chain => s.kind === 'chain');

/** 文を動かしても、矢印の順番を番号で指す `linkStyle` に影響しないか。 */
export function keepsNumbers(graph: FlowGraph, placeOf: (at: number) => number): boolean {
  if (!graph.statements.some((s) => s.kind === 'linkStyle')) return true;
  const places = graph.edges.map((e) => placeOf(e.arrowRange.start));
  return places.every((p, i) => i === 0 || (places[i - 1] ?? p) <= p);
}

/** レーンの中の文に現れる ID。 */
const idsInside = (graph: FlowGraph, laneId: string) =>
  new Set(
    chainsOf(graph)
      .filter((s) => laneAround(graph, s.parent) === laneId)
      .flatMap((s) => s.groups.flat().map((m) => m.id)),
  );

const nameOf = (graph: FlowGraph, id: string) => graph.nodes.find((n) => n.id === id)?.label ?? id;

/** 外すと、ほかのレーンにも書いてあるノードが、そちらに移ってしまうレーンなら、その理由。 */
function keptElsewhere(graph: FlowGraph, frameId: string): EditPlan | null {
  const lane = laneAround(graph, frameId);
  if (lane === null) return null;
  const own = graph.nodes.filter((n) => laneOf(graph, n.id) === lane).map((n) => n.id);
  for (const other of lanesOf(graph)) {
    if (other.id === lane) continue;
    const inside = idsInside(graph, other.id);
    const id = own.find((o) => inside.has(o));
    if (id === undefined) continue;
    const name = nameOf(graph, id);
    const title = other.title || other.id;
    return refuse(
      text(
        `"${name}" is also written in the lane "${title}", so removing this frame could move it there. Delete one of them in the code first`,
        `「${name}」は「${title}」のレーンにも書かれているので、外すとそちらに移ることがあります。先に、片方の記述をコードで消してください`,
      ),
    );
  }
  return null;
}

function moveLane(source: string, graph: FlowGraph, frameId: string, by: -1 | 1): EditPlan {
  const lanes = lanesOf(graph);
  const at = lanes.findIndex((f) => f.id === frameId);
  if (at < 0)
    return refuse(
      graph.frames.some((f) => f.id === frameId)
        ? text(
            'Only the outermost lanes can be reordered',
            '並べ替えられるのは、いちばん外側のレーンだけです',
          )
        : MISSING,
    );
  const pair = [lanes[at], lanes[at + by]];
  const [before, after] = by === 1 ? pair : pair.toReversed();
  if (!before || !after)
    return refuse(text('It cannot be moved any further', 'これより先には動かせません'));
  if (!before.place || !after.place) return refuse(IN_CODE);

  const others = idsInside(graph, after.id);
  const shared = [...idsInside(graph, before.id)].find((id) => others.has(id));
  if (shared !== undefined) {
    const name = nameOf(graph, shared);
    return refuse(
      text(
        `"${name}" is written in both lanes, so swapping them would move it to the other lane. Delete one of them in the code first`,
        `「${name}」は両方のレーンに書かれているので、入れ替えると別のレーンに移ります。先に、片方の記述をコードで消してください`,
      ),
    );
  }
  const rangeOf = ({ header, close }: NonNullable<Frame['place']>): Range => ({
    start: header.start,
    end: close.end,
  });
  const [first, second] = [rangeOf(before.place), rangeOf(after.place)];
  const isIn = (range: Range, at: number) => range.start <= at && at < range.end;
  const place = (at: number) =>
    isIn(first, at) ? second.start : isIn(second, at) ? first.start : at;
  if (!keepsNumbers(graph, place)) return refuse(RENUMBERED);
  return accept(
    { range: first, insert: slice(source, second) },
    { range: second, insert: slice(source, first) },
  );
}

/**
 * 所属は、枠の中の文に現れるかどうかで決まる。移すノードの文を今のレーンから消し、移す先に書く。
 * 矢印の文は、消すと矢印もなくなるので、レーンのすぐ後に出す。
 */
function placeInLane(
  source: string,
  graph: FlowGraph,
  { nodeIds, lane }: Extract<SwimlaneOperation, { kind: 'placeInLane' }>,
): EditPlan {
  const missing = nodeIds.find((id) => !graph.nodes.some((n) => n.id === id));
  if (missing !== undefined)
    return refuse(
      text(`Node ${missing} is not in the code`, `ノード ${missing} が本文にありません`),
    );
  const target = lanesOf(graph).find((f) => f.id === lane);
  if (lane !== null && !target) return refuse(MISSING);
  const moved = new Set(nodeIds.filter((id) => laneOf(graph, id) !== lane));
  if (moved.size === 0) return accept();
  if (target && !target.place) return refuse(IN_CODE);

  const isMoved = (m: { readonly id: string }) => moved.has(m.id);
  const chains = chainsOf(graph);
  const touched = chains.filter(
    (s) => s.groups.flat().some(isMoved) && laneAround(graph, s.parent) !== lane,
  );
  /** 矢印がなく、ノードだけを書いた文 */
  const plain = touched.filter((s) => s.links.length === 0);
  const linked = touched.filter((s) => s.links.length > 0 && s.parent !== null);
  const rest = chains.filter((s) => !plain.includes(s) && !linked.includes(s));
  const isWritten = (id: string, statements: readonly Chain[]) =>
    statements.some((s) => s.groups.flat().some((m) => m.id === id));

  const edits: TextEdit[] = [];
  const replace = (s: Chain, lines: readonly string[]) => {
    const eol = eolOf(source) + indentAt(source, s.range.start);
    edits.push(
      lines.length === 0
        ? deleteStatement(source, s.range)
        : { range: s.range, insert: lines.join(eol) },
    );
  };
  /** 今のレーンごとの、すぐ後に書く行 */
  const outside = new Map<string, string[]>();
  const putAfter = (s: Chain, line: string) => {
    const id = laneAround(graph, s.parent) ?? '';
    outside.set(id, [...(outside.get(id) ?? []), line]);
  };

  const inside: string[] = [];
  for (const s of plain) {
    const mentions = s.groups.flat();
    for (const m of mentions.filter(isMoved)) {
      const line = slice(source, m.range);
      if (target) inside.push(line);
      // 矢印の端にも書いてあれば、ID だけの行は要らない
      else if (line !== m.id || !isWritten(m.id, [...rest, ...linked])) putAfter(s, line);
    }
    const kept = mentions.filter((m) => !isMoved(m)).map((m) => slice(source, m.range));
    replace(s, kept.length > 0 ? [kept.join(' & ')] : []);
  }

  /** 文を外に出しても、もとの枠に残すもの */
  const stays = (id: string, parent: string | null) =>
    !moved.has(id) &&
    graph.frames.some(
      (f) => (f.id === parent && f.nodeIds.includes(id)) || (f.id === id && f.parent === parent),
    );
  const left = new Set<string>();
  for (const s of linked) {
    const lines = s.groups.flat().flatMap(({ id }) => {
      const key = JSON.stringify([s.parent, id]);
      const others = rest.filter((o) => o.parent === s.parent);
      if (!stays(id, s.parent) || left.has(key) || isWritten(id, others)) return [];
      left.add(key);
      return [id];
    });
    replace(s, lines);
    putAfter(s, slice(source, s.range));
  }

  if (target?.place) {
    const here = rest.filter((s) => laneAround(graph, s.parent) === lane);
    const written = new Set(plain.flatMap((s) => s.groups.flat().map((m) => m.id)));
    for (const id of moved) if (!written.has(id) && !isWritten(id, here)) inside.push(id);
    if (inside.length > 0) edits.push(insertInside(source, target.place, inside));
  }
  const ends = new Map<string, number>();
  for (const [id, lines] of outside) {
    const close = graph.frames.find((f) => f.id === id)?.place?.close;
    if (!close) return refuse(IN_CODE);
    const at = lineEndAt(source, close.end);
    const eol = eolOf(source) + indentAt(source, close.start);
    ends.set(id, at);
    // 同じ位置から始まる消す範囲があるので、必ず後に置く
    edits.push({ range: { start: at, end: at }, insert: lines.map((l) => eol + l).join('') });
  }
  const moves = (at: number) => {
    const s = linked.find(({ range }) => range.start <= at && at < range.end);
    return (s && ends.get(laneAround(graph, s.parent) ?? '')) ?? at;
  };
  return keepsNumbers(graph, moves) ? accept(...edits) : refuse(RENUMBERED);
}

// @trace SPEC-SWIMLANE-004 SPEC-SWIMLANE-005
/** スイムレーン図だけの操作。ほかの操作は、フローチャートと同じでよいので `null` を返す */
export function planSwimlaneEdit(
  source: string,
  graph: FlowGraph,
  op: GraphOperation,
): EditPlan | null {
  switch (op.kind) {
    case 'moveLane':
      return moveLane(source, graph, op.frameId, op.by);
    case 'placeInLane':
      return placeInLane(source, graph, op);
    case 'removeFrame':
      return keptElsewhere(graph, op.frameId);
    case 'moveNode':
      return refuse(
        text(
          'Positions in a swimlane diagram are automatic. Drop the node on another lane to move it there',
          'スイムレーン図の位置は自動で決まります。別のレーンの上で離すと、そのレーンに移ります',
        ),
      );
    default:
      return null;
  }
}
