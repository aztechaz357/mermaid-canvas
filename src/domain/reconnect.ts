import { lineEndAt } from './append-line.ts';
import type { ChainMention, FlowGraph, FlowStatement, Frame, Range } from './graph.ts';
import type { EditPlan } from './plan-edit.ts';
import { dropNeedless, isLoose, type Piece, pointedIds, type Written, write } from './remove.ts';
import { type Text, text } from './text.ts';
import { deleteStatement, eolOf, indentAt, type TextEdit } from './text-edit.ts';

/** 矢印の片方の端を、`nodeId` のノードに付け替える。`from` が根元、`to` が先 */
export type Reconnection = {
  readonly kind: 'reconnect';
  readonly edgeId: string;
  readonly side: 'from' | 'to';
  readonly nodeId: string;
};

type Chain = Extract<FlowStatement, { kind: 'chain' }>;
/** `row` と `column` は、矢印の前後の組の中での番号 */
type Spot = {
  readonly chain: Chain;
  readonly link: number;
  readonly row: number;
  readonly column: number;
};

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });
const slice = (source: string, { start, end }: Range) => source.slice(start, end);
const bare = ({ id }: { readonly id: string }): Written => ({ id, text: id });

const IN_CODE = text(
  'Change an arrow written this way in the code',
  'この書き方の矢印は、コードで変えてください',
);

function findSpot(graph: FlowGraph, edgeId: string): Spot | null {
  for (const chain of graph.statements) {
    if (chain.kind !== 'chain') continue;
    for (const [link, { edgeIds }] of chain.links.entries()) {
      const at = edgeIds.indexOf(edgeId);
      const [from = [], to = []] = chain.groups.slice(link, link + 2);
      if (at < 0) continue;
      if (edgeIds.length !== from.length * to.length) return null;
      return { chain, link, row: Math.floor(at / to.length), column: at % to.length };
    }
  }
  return null;
}

/** 枠の中にそのノードを書くと、ノードの入る枠が変わるか。先に閉じた枠のものは変わらない */
function wouldEnter(graph: FlowGraph, nodeId: string, frame: Frame): boolean {
  const own = graph.frames.find((f) => f.nodeIds.includes(nodeId));
  if (own?.id === frame.id) return false;
  return !own?.place || !frame.place || own.place.close.start > frame.place.close.start;
}

/** 矢印を外に書かなければならない、いちばん外側の枠。その場に書いてよければ `null` */
function frameToLeave(graph: FlowGraph, nodeId: string, parent: string | null): Frame | null {
  const frame = graph.frames.find((f) => f.id === parent);
  if (!frame || !wouldEnter(graph, nodeId, frame)) return null;
  return frameToLeave(graph, nodeId, frame.parent) ?? frame;
}

/**
 * 1 本だけを変えた、文の並び。もとの矢印の順番を保つ。
 * `isApart` なら、変えた矢印は並びに入れず、別に返す。
 */
function split(
  source: string,
  { chain, link, row, column }: Spot,
  { side, nodeId }: Reconnection,
  isApart: boolean,
): { readonly pieces: Piece[]; readonly moved: Piece } | Text {
  const [from = [], to = []] = chain.groups.slice(link, link + 2);
  const { range, isNamed } = chain.links[link] ?? { range: chain.range, isNamed: false };
  const written = slice(source, range);
  const arrow = ` ${written.trim()} `;
  const between = chain.links.map((l) => slice(source, l.range));
  const next = bare({ id: nodeId });
  const swap = (group: readonly ChainMention[], at: number) =>
    group.map((m, i) => (i === at ? next : bare(m)));

  const head: Piece = {
    groups: chain.groups.slice(0, link + 1).map((g) => g.map(bare)),
    between: between.slice(0, link),
  };
  const tail: Piece = {
    groups: chain.groups.slice(link + 1).map((g) => g.map(bare)),
    between: between.slice(link + 1),
  };
  const moved: Piece = {
    groups: [
      [side === 'from' ? next : bare(from[row] ?? next)],
      [side === 'to' ? next : bare(to[column] ?? next)],
    ],
    between: [arrow],
  };

  let pieces: Piece[];
  if (!isApart && side === 'to' && from.length === 1) {
    const joined = {
      groups: [...head.groups, swap(to, column)],
      between: [...head.between, written],
    };
    pieces = [joined, tail];
  } else if (!isApart && side === 'from' && to.length === 1) {
    const joined = {
      groups: [swap(from, row), ...tail.groups],
      between: [written, ...tail.between],
    };
    pieces = [head, joined];
  } else {
    const rows = (sources: readonly ChainMention[], targets: readonly ChainMention[]): Piece[] =>
      sources.length > 0 && targets.length > 0
        ? [{ groups: [sources.map(bare), targets.map(bare)], between: [arrow] }]
        : [];
    const own = from.slice(row, row + 1);
    const arrows = [
      ...rows(from.slice(0, row), to),
      ...rows(own, to.slice(0, column)),
      ...(isApart ? [] : [moved]),
      ...rows(own, to.slice(column + 1)),
      ...rows(from.slice(row + 1), to),
    ];
    if (isNamed && from.length * to.length > 1)
      return text(
        'Change this arrow in the code, because it has an ID and is grouped with &',
        'ID の付いた矢印を & でまとめて書いているので、コードで変えてください',
      );
    if (/^\s*%%/m.test(written))
      return text(
        'Change an arrow that has a comment inside it in the code',
        '途中にコメントのある矢印は、コードで変えてください',
      );
    pieces = [head, ...arrows, tail];
  }
  return { pieces: withDefinitions(source, chain, pieces), moved };
}

/** 矢印のないものを 1 つずつの文にし、`A[開始]` のような書き方を、最初に現れる所に戻す。 */
function withDefinitions(source: string, chain: Chain, pieces: readonly Piece[]): Piece[] {
  const inArrows = new Set(
    pieces.filter((p) => !isLoose(p)).flatMap((p) => p.groups.flat().map((w) => w.id)),
  );
  const alone = new Set<string>();
  const spread = pieces.flatMap((piece) => {
    if (!isLoose(piece)) return [piece];
    return piece.groups.flat().flatMap((w): Piece[] => {
      if (inArrows.has(w.id) || alone.has(w.id)) return [];
      alone.add(w.id);
      return [{ groups: [[w]], between: [] }];
    });
  });
  const places = spread.flatMap((p) => p.groups.flat());
  for (const { id, range } of chain.groups.flat()) {
    const written = slice(source, range);
    if (written === id) continue;
    const place = places.find((w) => w.id === id && w.text === id);
    if (place) place.text = written;
    // 同じノードを違う書き方で 2 回書いてあると、書く所が足りなくなる
    else spread.push({ groups: [[{ id, text: written }]], between: [] });
  }
  return spread;
}

// @trace SPEC-EDIT-014 SPEC-EDIT-015 SPEC-EDIT-016
/** 矢印の端を付け替える。ほかの矢印とまとめて書いてあれば、順番を変えずに文を分ける。 */
export function planReconnect(source: string, graph: FlowGraph, op: Reconnection): EditPlan {
  const index = graph.edges.findIndex((e) => e.id === op.edgeId);
  const edge = graph.edges[index];
  if (!edge) return refuse(text('The arrow is not in the code', '矢印が本文にありません'));
  if (!graph.nodes.some((n) => n.id === op.nodeId))
    return refuse(
      text(`Node ${op.nodeId} is not in the code`, `ノード ${op.nodeId} が本文にありません`),
    );
  if (edge[op.side] === op.nodeId) return { ok: true, edits: [] };
  if (edge[op.side === 'to' ? 'from' : 'to'] === op.nodeId)
    return refuse(text('A node cannot be connected to itself', '自分自身にはつなげません'));
  const spot = findSpot(graph, op.edgeId);
  if (!spot) return refuse(IN_CODE);

  const { chain } = spot;
  const frame = frameToLeave(graph, op.nodeId, chain.parent);
  const parts = split(source, spot, op, frame !== null);
  if ('en' in parts) return refuse(parts);
  const others = graph.statements.filter((s): s is Chain => s.kind === 'chain' && s !== chain);
  const isFrame = (id: string | undefined) => graph.frames.some((f) => f.id === id);
  const [rest] = dropNeedless(
    // 枠の ID だけの文は書けない
    [{ chain, pieces: parts.pieces.filter((p) => !isLoose(p) || !isFrame(p.groups[0]?.[0]?.id)) }],
    others,
    pointedIds(source, graph),
  );
  const pieces = rest?.pieces ?? [];
  const eol = eolOf(source);
  const edits: TextEdit[] = [
    pieces.length === 0
      ? deleteStatement(source, chain.range)
      : {
          range: chain.range,
          insert: pieces.map(write).join(eol + indentAt(source, chain.range.start)),
        },
  ];
  if (!frame) return { ok: true, edits };

  if (!frame.place) return refuse(IN_CODE);
  const { header, close } = frame.place;
  const inside = graph.edges.flatMap(({ arrowRange: { start } }, i) =>
    start >= header.start && start < close.end ? [i] : [],
  );
  const line = write(parts.moved);
  if (inside.at(-1) === index) {
    const at = lineEndAt(source, close.end);
    // 消す範囲と同じ位置から始まることがあるので、後に置く
    edits.push({
      range: { start: at, end: at },
      insert: eol + indentAt(source, close.start) + line,
    });
  } else if (inside[0] === index) {
    const at = header.start;
    edits.push({ range: { start: at, end: at }, insert: line + eol + indentAt(source, at) });
  } else
    return refuse(
      text(
        'Writing it outside the frame would change the order of the arrows. Change it in the code',
        '枠の外に書くと、矢印の順番が変わります。コードで変えてください',
      ),
    );
  return { ok: true, edits };
}
