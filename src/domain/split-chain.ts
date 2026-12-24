import type { ChainMention, FlowGraph, FlowStatement, Range } from './graph.ts';
import { dropNeedless, isLoose, type Piece, pointedIds, type Written, write } from './remove.ts';
import { type Text, text } from './text.ts';
import { deleteStatement, eolOf, indentAt, type TextEdit } from './text-edit.ts';

type Chain = Extract<FlowStatement, { kind: 'chain' }>;
/** `row` と `column` は、矢印の前後の組の中での番号 */
export type ArrowSpot = {
  readonly chain: Chain;
  readonly link: number;
  readonly row: number;
  readonly column: number;
};

/** 1 本の矢印に加える変更 */
export type ArrowChange = {
  /** 片方の端を、別のノードにする */
  readonly swap?: { readonly side: 'from' | 'to'; readonly nodeId: string };
  /** 矢印の書き方を変える。文字を含む */
  readonly arrow?: string;
};

const slice = (source: string, { start, end }: Range) => source.slice(start, end);
const bare = ({ id }: { readonly id: string }): Written => ({ id, text: id });

/** 矢印を書いた所。書き方が分からなければ `null` */
export function findSpot(graph: FlowGraph, edgeId: string): ArrowSpot | null {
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

/**
 * 1 本だけを変えた、文の並び。もとの矢印の順番を保つ。
 * `isApart` なら、変えた矢印は並びに入れず、別に返す。
 */
function toPieces(
  source: string,
  { chain, link, row, column }: ArrowSpot,
  { swap, arrow: changed }: ArrowChange,
  isApart: boolean,
): { readonly pieces: Piece[]; readonly moved: Piece } | Text {
  const [from = [], to = []] = chain.groups.slice(link, link + 2);
  const { range, isNamed } = chain.links[link] ?? { range: chain.range, isNamed: false };
  const written = slice(source, range);
  const arrow = ` ${written.trim()} `;
  const between = chain.links.map((l) => slice(source, l.range));
  const next = swap && bare({ id: swap.nodeId });
  const swapped = (group: readonly ChainMention[], at: number) =>
    group.map((m, i) => (next && i === at ? next : bare(m)));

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
      swapped(from, swap?.side === 'from' ? row : -1).slice(row, row + 1),
      swapped(to, swap?.side === 'to' ? column : -1).slice(column, column + 1),
    ],
    between: [changed === undefined ? arrow : ` ${changed} `],
  };

  let pieces: Piece[];
  if (!isApart && swap?.side === 'to' && from.length === 1) {
    const joined = {
      groups: [...head.groups, swapped(to, column)],
      between: [...head.between, written],
    };
    pieces = [joined, tail];
  } else if (!isApart && swap?.side === 'from' && to.length === 1) {
    const joined = {
      groups: [swapped(from, row), ...tail.groups],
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

/**
 * 1 本の矢印だけを変えるように、その文を書き直す。もとの矢印の順番を保つ。
 * `isApart` なら、変えた矢印は文から除き、`moved` として返す。
 */
export function splitChain(
  source: string,
  graph: FlowGraph,
  spot: ArrowSpot,
  change: ArrowChange,
  isApart = false,
): { readonly edit: TextEdit; readonly moved: string } | Text {
  const { chain } = spot;
  const parts = toPieces(source, spot, change, isApart);
  if ('en' in parts) return parts;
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
  const edit =
    pieces.length === 0
      ? deleteStatement(source, chain.range)
      : {
          range: chain.range,
          insert: pieces.map(write).join(eol + indentAt(source, chain.range.start)),
        };
  return { edit, moved: write(parts.moved) };
}
