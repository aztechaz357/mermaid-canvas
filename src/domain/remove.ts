import type { ChainMention, FlowGraph, FlowStatement, Range } from './graph.ts';
import { type Text, text } from './text.ts';
import { deleteStatement, eolOf, indentAt, type TextEdit } from './text-edit.ts';

type Chain = Extract<FlowStatement, { kind: 'chain' }>;
/** 書き直した文に現れるノード。`text` は \`A[開始]\` のような書き方の全体 */
export type Written = { readonly id: string; text: string };
/** 書き直した 1 つの文。`between` は、前の組との間の矢印 */
export type Piece = { readonly groups: Written[][]; readonly between: string[] };

type Removal = { readonly nodes: ReadonlySet<string>; readonly edges: ReadonlySet<string> };
export type RemovalPlan =
  | { readonly ok: true; readonly edits: readonly TextEdit[] }
  | { readonly ok: false; readonly reason: Text };

const slice = (source: string, { start, end }: Range) => source.slice(start, end);
export const isLoose = (piece: Piece | undefined) => piece?.groups.length === 1;
const isBare = ({ id, text }: Written) => id === text;
export const write = ({ groups, between }: Piece) =>
  groups.map((g, i) => (between[i - 1] ?? '') + g.map((w) => w.text).join(' & ')).join('');

/**
 * `&` でまとめた矢印のうち、残るものだけを書く。`linkStyle` の番号がずれないように、
 * もとの並び順を保つ。
 */
function writeRows(
  from: readonly ChainMention[],
  to: readonly ChainMention[],
  isKept: (row: number, column: number) => boolean,
  arrow: string,
): Piece[] {
  const rows: { sources: Written[]; targets: Written[]; key: string }[] = [];
  from.forEach((source, row) => {
    const kept = to.filter((_, column) => isKept(row, column));
    if (kept.length === 0) return;
    const key = to.map((_, column) => isKept(row, column)).join();
    const written = { id: source.id, text: source.id };
    const last = rows.at(-1);
    if (last?.key === key) last.sources.push(written);
    else {
      const targets = kept.map(({ id }) => ({ id, text: id }));
      rows.push({ sources: [written], targets, key });
    }
  });
  return rows.map(({ sources, targets }) => ({ groups: [sources, targets], between: [arrow] }));
}

/** 1 つの文を、残すものだけの文の並びに書き直す。変わらなければ `null`。 */
function rewriteChain(source: string, chain: Chain, removal: Removal): Piece[] | Text | null {
  const isGone = (m: ChainMention) => removal.nodes.has(m.id);
  const isTouched =
    chain.groups.flat().some(isGone) ||
    chain.links.some((l) => l.edgeIds.some((id) => removal.edges.has(id)));
  if (!isTouched) return null;

  const groups = chain.groups.map((g) => g.filter((m) => !isGone(m)));
  const toWritten = (group: readonly ChainMention[]): Written[] =>
    group.map((m) => ({ id: m.id, text: slice(source, m.range) }));

  const pieces: Piece[] = [];
  let current: Piece = { groups: [toWritten(groups[0] ?? [])], between: [] };
  let rowsBefore: Piece[] = [];

  /** 矢印のなくなったノードを、すぐ前後に書いた矢印の文に移すか、単独の文にする。 */
  const finish = (rowsAfter: Piece[]) => {
    if (!isLoose(current)) {
      pieces.push(current, ...rowsAfter);
      return;
    }
    const nearby = [...rowsBefore, ...rowsAfter].flatMap((p) => p.groups.flat());
    const alone = (current.groups[0] ?? []).filter((w) => {
      const place = nearby.find((n) => n.id === w.id && isBare(n));
      if (place) place.text = w.text;
      return !place;
    });
    pieces.push(...rowsAfter, ...alone.map((w) => ({ groups: [[w]], between: [] })));
  };

  for (const [i, link] of chain.links.entries()) {
    const [from = [], to = []] = chain.groups.slice(i, i + 2);
    const [keptFrom = [], keptTo = []] = groups.slice(i, i + 2);
    if (link.edgeIds.length !== from.length * to.length) {
      return text(
        'Delete an arrow written this way in the code',
        'この書き方の矢印は、コードで消してください',
      );
    }
    const isKept = (a: ChainMention, b: ChainMention) =>
      !isGone(a) &&
      !isGone(b) &&
      !removal.edges.has(link.edgeIds[from.indexOf(a) * to.length + to.indexOf(b)] ?? '');
    const pairs = keptFrom.flatMap((a) => keptTo.map((b) => isKept(a, b)));
    const keptCount = pairs.filter(Boolean).length;

    const arrow = slice(source, link.range);
    if (keptCount < link.edgeIds.length) {
      if (link.isNamed)
        return text(
          'Delete an arrow that has an ID in the code',
          'ID の付いた矢印は、コードで消してください',
        );
      if (/^\s*%%/m.test(arrow))
        return text(
          'Delete an arrow that has a comment inside it in the code',
          '途中にコメントのある矢印は、コードで消してください',
        );
    }
    if (keptCount > 0 && keptCount === pairs.length) {
      current.groups.push(toWritten(keptTo));
      current.between.push(arrow);
      continue;
    }
    const rows = writeRows(
      keptFrom,
      keptTo,
      (row, column) => pairs[row * keptTo.length + column] === true,
      ` ${arrow.trim()} `,
    );
    finish(rows);
    rowsBefore = rows;
    current = { groups: [toWritten(keptTo)], between: [] };
  }
  finish([]);
  return pieces;
}

/**
 * ほかの文に現れるノードは、ID だけの文を残さなくてよい。サブグラフの中では、同じ枠の中で見る。
 * `click` などは前に書かれたノードにしか効かないので、`pointed` のノードは、前にあるときだけ省く。
 */
export function dropNeedless(
  chains: readonly { chain: Chain; pieces: Piece[] }[],
  untouched: readonly Chain[],
  pointed: ReadonlySet<string>,
) {
  type Place = { readonly id: string; readonly parent: string | null; readonly at: number };
  const places = new Set<Place>(
    untouched.flatMap(({ groups, parent, range }) =>
      groups.flat().map(({ id }) => ({ id, parent, at: range.start })),
    ),
  );
  const own = new Map<Piece, Place>();
  for (const { chain, pieces } of chains) {
    for (const piece of pieces) {
      for (const { id } of piece.groups.flat()) {
        const place = { id, parent: chain.parent, at: chain.range.start };
        places.add(place);
        own.set(piece, place);
      }
    }
  }
  return chains.map(({ chain, pieces }) => ({
    chain,
    pieces: pieces.filter((piece) => {
      const place = own.get(piece);
      const [only] = piece.groups.flat();
      if (!place || !only || !isLoose(piece) || !isBare(only)) return true;
      const isElsewhere = [...places].some(
        (p) =>
          p !== place &&
          p.id === place.id &&
          (!place.parent || p.parent === place.parent) &&
          (!pointed.has(p.id) || p.at < place.at),
      );
      if (isElsewhere) places.delete(place);
      return !isElsewhere;
    }),
  }));
}

/** `click` などが指しているノード。 */
export const pointedIds = (source: string, graph: FlowGraph): ReadonlySet<string> =>
  new Set(
    graph.statements.flatMap((s) =>
      s.kind === 'reference' ? slice(source, s.targets).split(/\s*,\s*/) : [],
    ),
  );

/** `style A,B` や `linkStyle 0,1` の並びから、消したものを除く。 */
export function rewriteTargets(
  source: string,
  statement: { readonly range: Range; readonly targets: Range },
  keep: (target: string) => string | null,
): TextEdit[] {
  const before = slice(source, statement.targets).split(/\s*,\s*/);
  const after = before.map(keep);
  if (after.every((t, i) => t === before[i])) return [];
  const kept = after.filter((t) => t !== null);
  if (kept.length === 0) return [deleteStatement(source, statement.range)];
  return [{ range: statement.targets, insert: kept.join(',') }];
}

/**
 * 枠の ID だけの文が要らないか。枠は見出しで決まるので、ふつうは残さなくてよい。
 * ほかの枠の中に ID を書いたことで入れ子になっている枠は、なくすと外に出てしまう。
 */
function isNeedlessFrame(graph: FlowGraph, chain: Chain, piece: Piece): boolean {
  const [only] = piece.groups.flat();
  const frame = isLoose(piece) && graph.frames.find((f) => f.id === only?.id);
  if (!frame) return false;
  if (chain.parent === null) return true;
  const outer = graph.frames.find((f) => f.id === chain.parent)?.place;
  const at = frame.place?.header.start;
  return !!outer && at !== undefined && outer.header.start < at && at < outer.close.start;
}

// @trace SPEC-EDIT-010 SPEC-MOVE-006 SPEC-GROUP-007
/** ノードと、つながる矢印と、それらを指す文を消す。 */
export function planRemoval(
  source: string,
  graph: FlowGraph,
  nodeIds: readonly string[],
  edgeIds: readonly string[],
): RemovalPlan {
  const removal: Removal = { nodes: new Set(nodeIds), edges: new Set(edgeIds) };
  const rewritten: { chain: Chain; pieces: Piece[] }[] = [];
  const untouched: Chain[] = [];
  for (const s of graph.statements) {
    if (s.kind !== 'chain') continue;
    const pieces = rewriteChain(source, s, removal);
    if (pieces && 'en' in pieces) return { ok: false, reason: pieces };
    if (pieces) rewritten.push({ chain: s, pieces });
    else untouched.push(s);
  }

  const pointed = pointedIds(source, graph);
  const kept = dropNeedless(rewritten, untouched, pointed).map(({ chain, pieces }) => ({
    chain,
    pieces: pieces.filter((p) => !isNeedlessFrame(graph, chain, p)),
  }));
  const edits = kept.map(({ chain, pieces }): TextEdit => {
    if (pieces.length === 0) return deleteStatement(source, chain.range);
    const separator = eolOf(source) + indentAt(source, chain.range.start);
    return { range: chain.range, insert: pieces.map(write).join(separator) };
  });

  const gone = graph.edges.flatMap((e, i) =>
    removal.edges.has(e.id) || removal.nodes.has(e.from) || removal.nodes.has(e.to) ? [i] : [],
  );
  for (const s of graph.statements) {
    if (s.kind === 'reference') {
      edits.push(...rewriteTargets(source, s, (id) => (removal.nodes.has(id) ? null : id)));
    } else if (s.kind === 'linkStyle') {
      const renumber = (written: string) => {
        const n = Number(written);
        return gone.includes(n) ? null : String(n - gone.filter((g) => g < n).length);
      };
      edits.push(...rewriteTargets(source, s, renumber));
    }
  }
  return { ok: true, edits };
}
