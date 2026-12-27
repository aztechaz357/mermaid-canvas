import { lineEndAt } from './append-line.ts';
import { isWithin } from './frame-connect.ts';
import type { FlowGraph, Frame, FramePlace, Point, StateDetails, StateStatement } from './graph.ts';
import { IN_CODE, insertInside, MISSING } from './group-edit.ts';
import type { EditPlan } from './plan-edit.ts';
import { type Text, text } from './text.ts';
import {
  applyEdits,
  deleteStatement,
  eolOf,
  indentAt,
  type TextEdit,
  wholeLine,
} from './text-edit.ts';

/** 状態かノードを、今ある枠の中へ移す。`frameId` が `null` なら、どの枠からも出す */
export type FrameMove = {
  readonly kind: 'placeInFrame';
  readonly nodeId: string;
  readonly frameId: string | null;
  /** フローチャートで、位置を決めてあるノードを離した所。なければ、自動配置に任せる */
  readonly at?: Point;
};

/** 枠を中身ごと、別の枠の中へ移す。`parent` が `null` なら、どの枠からも出す */
export type FrameNest = {
  readonly kind: 'nestFrame';
  readonly frameId: string;
  readonly parent: string | null;
};

/** 状態を枠に入れることのある文 */
type Placing = Exclude<StateStatement, { kind: 'reference' }>;

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });

export const ONLY_STATES = text(
  'This operation is for nested states in state diagrams',
  '状態遷移図の、入れ子の状態で使う操作です',
);

const ON_PSEUDO = text(
  'This is connected to the start or end inside the frame. Delete that arrow first',
  '枠の中の開始か終了とつながっています。先にその矢印を消してください',
);

const idsOf = (s: Placing): string[] => {
  if (s.kind === 'state') return [s.mention.id];
  return s.kind === 'note' ? [s.target] : [s.from.id, s.to.id];
};

/** 状態が直接入っている枠の ID。どの枠にもなければ `null` */
export const frameOf = (graph: FlowGraph, nodeId: string): string | null =>
  graph.frames.find((f) => f.nodeIds.includes(nodeId))?.id ?? null;

/** 相手の矢印を外に出すと、今の枠から外れるもの。枠なら、今の枠の中に書いてあれば外れない */
function dependsOn(graph: FlowGraph, id: string, parent: string | null): boolean {
  const frame = graph.frames.find((f) => f.id === id);
  if (!frame) return frameOf(graph, id) === parent;
  const outer = graph.frames.find((f) => f.id === parent)?.place;
  const at = frame.place?.header.start;
  const isInside = !!outer && at !== undefined && outer.header.start < at && at < outer.close.start;
  return frame.parent === parent && !isInside;
}

/** いちばん外側の枠。 */
function outermost(graph: FlowGraph, frameId: string | null): Frame | undefined {
  const frame = graph.frames.find((f) => f.id === frameId);
  return frame && frame.parent !== null ? outermost(graph, frame.parent) : frame;
}

/** いちばん外側の枠ごとの、すぐ前とすぐ後に書く文 */
type Around = Map<FramePlace, { before: string[]; after: string[] }>;

/** 枠のすぐ前か後に書く文に加える。いちばん外側の枠の場所が決められなければ `false` */
function putOut(
  graph: FlowGraph,
  around: Around,
  parent: string | null,
  lines: readonly string[],
  side: 'before' | 'after',
): boolean {
  const place = outermost(graph, parent)?.place;
  if (!place || isLocked(graph, parent)) return false;
  const written = around.get(place) ?? { before: [], after: [] };
  written[side].push(...lines);
  around.set(place, written);
  return true;
}

/** 書いた場所を 1 つに決められない枠か。 */
const isLocked = (graph: FlowGraph, id: string | null) =>
  id !== null && !graph.frames.find((f) => f.id === id)?.place;

/** 枠の中の開始か終了とつながる矢印。外に出すと、別の開始や終了になる */
function touchesPseudo(graph: FlowGraph, statements: readonly Placing[]): boolean {
  const pseudo = new Set(
    graph.nodes.filter((n) => n.shape === 'start' || n.shape === 'end').map((n) => n.id),
  );
  return statements.some((s) => idsOf(s).some((id) => pseudo.has(id)));
}

/** 文を消し、移す先の中と、枠のすぐ前と後に書く。 */
function rewrite(
  source: string,
  graph: FlowGraph,
  {
    gone,
    rest,
    moved,
    target,
    inside,
    around,
  }: {
    readonly gone: ReadonlySet<Placing>;
    readonly rest: readonly Placing[];
    /** 移すもの。もとの枠には残さない */
    readonly moved: ReadonlySet<string>;
    readonly target: Frame | undefined;
    readonly inside: string[];
    readonly around: Around;
  },
  extra: readonly TextEdit[] = [],
): EditPlan {
  const edits: TextEdit[] = [...extra];
  /** 出した矢印の相手を、もとの枠に残すために書いた ID */
  const kept = new Set<string>();
  for (const s of gone) {
    const left =
      s.kind !== 'transition'
        ? []
        : idsOf(s).filter((id) => {
            if (moved.has(id) || kept.has(id) || !dependsOn(graph, id, s.parent)) return false;
            const last = rest.findLast((o) => o.parent !== null && idsOf(o).includes(id));
            if (last?.parent === s.parent) return false;
            kept.add(id);
            return true;
          });
    edits.push(
      left.length === 0
        ? deleteStatement(source, s.range)
        : { range: s.range, insert: left.join(eolOf(source) + indentAt(source, s.range.start)) },
    );
  }
  if (target?.place && inside.length > 0) edits.push(insertInside(source, target.place, inside));
  // 同じ位置から始まる消す範囲があるので、必ず後に置く
  const eol = eolOf(source);
  for (const [{ header, close }, { before, after }] of around) {
    const indent = indentAt(source, header.start);
    if (before.length > 0) {
      const at = wholeLine(source, { start: header.start, end: lineEndAt(source, header.start) })
        ? header.start - indent.length
        : header.start;
      const lead = at === header.start ? '' : indent;
      const insert = before
        .map((l) => (l === '' ? '' : lead) + l + eol + (lead ? '' : indent))
        .join('');
      edits.push({ range: { start: at, end: at }, insert });
    }
    if (after.length > 0) {
      const at = lineEndAt(source, close.end);
      edits.push({
        range: { start: at, end: at },
        insert: after.map((l) => eol + (l === '' ? '' : indent + l)).join(''),
      });
    }
  }
  return accept(...edits);
}

// @trace SPEC-GROUP-009 SPEC-GROUP-010
/**
 * 状態は、枠の中の文のうち、最後に現れたものの枠に入る。枠の外の文は、入る枠を変えない。
 * そこで、移す先より後ろの枠に残る文を枠の外へ出し、移す先に状態を書く。
 */
export function planFrameMove(
  source: string,
  graph: FlowGraph,
  { statements }: StateDetails,
  { nodeId, frameId }: FrameMove,
): EditPlan {
  const node = graph.nodes.find((n) => n.id === nodeId);
  if (!node) return refuse(text('The state is not in the code', '状態が本文にありません'));
  if (node.shape === 'start' || node.shape === 'end')
    return refuse(
      text('A start or end cannot be moved to another frame', '開始と終了は、ほかの枠へ移せません'),
    );
  const target = graph.frames.find((f) => f.id === frameId);
  if (frameId !== null && !target) return refuse(MISSING);
  const current = frameOf(graph, nodeId);
  if (current === frameId) return accept();
  if (isLocked(graph, frameId) || isLocked(graph, current)) return refuse(IN_CODE);

  /** ここより前の枠の文は、残しておいても、移す先に書いた状態が勝つ */
  const goal = target?.place?.close.start ?? 0;
  const placing = statements.filter((s): s is Placing => s.kind !== 'reference');
  const own = placing.filter((s) => idsOf(s).includes(nodeId));
  const isBare = (s: Placing) => source.slice(s.range.start, s.range.end) === nodeId;
  const isKind = (s: Placing) => source.slice(s.range.start, s.range.end).includes('<<');

  /** 矢印より後に書いた `<<choice>>` は効いていない。前へ動かすと効いてしまう */
  const isIdle = node.shape === 'rounded';

  /** 状態だけを書いた文。`<<choice>>` などは矢印より前になければ効かないので、後ろへは動かさない */
  const declared = own.filter(
    (s) =>
      s.kind === 'state' &&
      s.parent !== frameId &&
      (target !== undefined || s.parent !== null) &&
      !(s.parent === null && isKind(s) && (isIdle || s.range.start < goal)),
  );
  /** 枠の外へ出す矢印とメモ */
  const lifted = own.filter(
    (s) => s.kind !== 'state' && s.parent !== null && s.parent !== frameId && s.range.start >= goal,
  );
  if (touchesPseudo(graph, lifted)) return refuse(ON_PSEUDO);

  const inside: string[] = [];
  const around: Around = new Map();
  const takeOut = (s: Placing, side: 'before' | 'after') =>
    putOut(graph, around, s.parent, [source.slice(s.range.start, s.range.end)], side);

  const gone = new Set<Placing>([...declared, ...lifted]);
  for (const s of own) {
    if (!gone.has(s) || (s.kind === 'state' && isBare(s))) continue;
    const isEarlyKind = isKind(s) && s.kind === 'state' && (isIdle || s.range.start < goal);
    if (s.kind === 'state' && target && !isEarlyKind)
      inside.push(source.slice(s.range.start, s.range.end));
    else if (!takeOut(s, s.kind === 'state' && isKind(s) && !isIdle ? 'before' : 'after'))
      return refuse(IN_CODE);
  }

  const rest = placing.filter((s) => !gone.has(s));
  if (target) {
    const last = rest.findLast((s) => s.parent !== null && idsOf(s).includes(nodeId));
    if (inside.length === 0 && last?.parent !== frameId) inside.push(nodeId);
  } else if (own.every((s) => gone.has(s) && isBare(s))) {
    const only = own.at(-1);
    if (!only || !takeOut(only, 'after')) return refuse(IN_CODE);
  }

  return rewrite(source, graph, { gone, rest, moved: new Set([nodeId]), target, inside, around });
}

/** `edits` で中を書き換えた、枠の行。中の字下げは、枠の始まりからの深さで残す */
function blockLines(
  source: string,
  { header, close }: FramePlace,
  edits: readonly TextEdit[],
): string[] {
  const depth = indentAt(source, header.start);
  const local = edits.map(({ range, insert }) => ({
    range: { start: range.start - header.start, end: range.end - header.start },
    insert,
  }));
  return applyEdits(source.slice(header.start, close.end), local)
    .split(/\r?\n/)
    .map((l) => {
      if (l.trim() === '') return '';
      return l.startsWith(depth) ? l.slice(depth.length) : l.trimStart();
    });
}

// @trace SPEC-GROUP-011
/**
 * 枠も、状態と同じく、枠の中で最後に現れた所に入る。枠の始まりから終わりまでを移し、
 * 移す先より後ろの枠に残る、移すものの矢印とメモを、枠の外へ出す。
 */
export function planFrameNest(
  source: string,
  graph: FlowGraph,
  { statements }: StateDetails,
  { frameId, parent }: FrameNest,
): EditPlan {
  const frame = graph.frames.find((f) => f.id === frameId);
  const target = graph.frames.find((f) => f.id === parent);
  if (!frame || (parent !== null && !target)) return refuse(MISSING);
  if (parent === frameId || (parent !== null && isWithin(graph, parent, frameId)))
    return refuse(
      text(
        'A frame cannot go into itself or a frame inside it',
        '枠を、自分やその中の枠には入れられません',
      ),
    );
  if (frame.parent === parent) return accept();
  const { place } = frame;
  if (!place || isLocked(graph, parent) || isLocked(graph, frame.parent)) return refuse(IN_CODE);

  const block = { start: place.header.start, end: place.close.end };
  const isInBlock = (at: number) => block.start <= at && at < block.end;
  // ほかの文で外の枠に入っていても、この枠の中に書いてあれば、移す範囲と重なる
  if (target?.place && isInBlock(target.place.header.start))
    return refuse(
      text(
        'The destination is written inside this frame',
        '入れる先の枠が、この枠の中に書かれています',
      ),
    );
  /** 枠を書いてある所の、すぐ外側の枠。ほかの文で決まる `frame.parent` とは、違うことがある */
  const around = graph.frames.findLast(
    (f) => f.place && f.place.header.start < block.start && block.end <= f.place.close.start,
  );
  const isPlaced = (around?.id ?? null) === parent;

  const placing = statements.filter((s): s is Placing => s.kind !== 'reference');
  const contents = new Set(
    [...graph.nodes, ...graph.frames].map((x) => x.id).filter((id) => isWithin(graph, id, frameId)),
  );
  const outside = placing.filter((s) => s.parent !== null && !isInBlock(s.range.start));
  /** 枠の中の矢印の相手など、ほかの枠にあるもの。枠を後ろへ動かすと、中に取られることがある */
  const guests = new Set(
    [
      ...placing.filter((s) => isInBlock(s.range.start)).flatMap(idsOf),
      ...graph.frames.filter((f) => f.place && isInBlock(f.place.header.start)).map((f) => f.id),
    ].filter((id) => id !== frameId && !contents.has(id)),
  );
  /** 囲む枠を中で指していると、その枠の外へ移したとき、囲む枠のほうが中に入る */
  const leaves = (id: string) =>
    isWithin(graph, frameId, id) && parent !== id && !(parent && isWithin(graph, parent, id));
  if ([...guests].some(leaves))
    return refuse(
      text(
        'The frame refers to a frame around it, so it cannot leave that frame',
        '枠の中で、外側の枠を指しています。その枠の外へは移せません',
      ),
    );
  const parentOf = (id: string) =>
    graph.frames.find((f) => f.id === id)?.parent ?? frameOf(graph, id);
  const outer = outermost(graph, around?.id ?? null)?.place;
  /** 枠の外へ出すとき、相手が取られるなら、外側の枠の後ろではなく前に書く */
  const goesBefore =
    !target &&
    !!outer &&
    outside.some((s) => s.range.start < outer.close.start && idsOf(s).some((id) => guests.has(id)));
  const goal = target?.place?.close.start ?? 0;
  const own = outside.filter((s) => s.parent !== parent && idsOf(s).includes(frameId));
  const declared = own.filter((s) => s.kind === 'state');
  /** 中のものは、枠が前へ動いて、後ろに残った文に取られるときだけ出す */
  const taken = outside.filter(
    (s) =>
      s.range.start >= goal &&
      (target || (goesBefore && s.range.start > outer.header.start)) &&
      !isPlaced &&
      idsOf(s).some((id) => contents.has(id)),
  );
  const lifted = [
    ...new Set([...own.filter((s) => s.kind !== 'state' && s.range.start >= goal), ...taken]),
  ];
  if (touchesPseudo(graph, lifted)) return refuse(ON_PSEUDO);

  const inside: string[] = [];
  const written: Around = new Map();
  if (!isPlaced) {
    /** 後ろの枠へ動かすと連れて行ってしまう、ほかの枠の状態。中の文を外に出して、もとの枠に残す */
    const strays = [...guests].filter(
      (id) =>
        target &&
        parentOf(id) !== parent &&
        !outside.some((s) => s.range.start >= goal && idsOf(s).includes(id)),
    );
    const held = placing.filter((s) => isInBlock(s.range.start));
    const cut = held.filter((s) => idsOf(s).some((id) => strays.includes(id)));
    if (touchesPseudo(graph, cut)) return refuse(ON_PSEUDO);
    const stay = held.filter((s) => !cut.includes(s));
    const left = new Set<string>();
    const inner = cut.map((s): TextEdit => {
      // 外に出した矢印の、中のほうの状態は、ID だけの行で残す
      const ids = idsOf(s).filter(
        (id) =>
          !left.has(id) &&
          frameOf(graph, id) === s.parent &&
          contents.has(id) &&
          stay.findLast((o) => idsOf(o).includes(id))?.parent !== s.parent,
      );
      for (const id of ids) left.add(id);
      if (ids.length === 0) return deleteStatement(source, s.range);
      const insert = ids.join(eolOf(source) + indentAt(source, s.range.start));
      return { range: s.range, insert };
    });
    for (const s of cut) {
      const line = source.slice(s.range.start, s.range.end);
      if (s.kind === 'state' && line === s.mention.id) continue;
      if (!putOut(graph, written, parent, [line], 'after')) return refuse(IN_CODE);
    }
    const lines = blockLines(source, place, inner);
    if (target) inside.push(...lines, ...[...guests].filter((id) => parentOf(id) === parent));
    else if (!putOut(graph, written, around?.id ?? null, lines, goesBefore ? 'before' : 'after'))
      return refuse(IN_CODE);
  }
  const gone = new Set<Placing>([...declared, ...lifted]);
  for (const s of outside) {
    if (!gone.has(s)) continue;
    const line = source.slice(s.range.start, s.range.end);
    // 名前だけの宣言は、移した枠の中にもあるので消す
    if (s.kind === 'state' && line === s.mention.id) continue;
    if (s.kind === 'state' && declared.includes(s) && target) inside.push(line);
    else if (!putOut(graph, written, s.parent, [line], 'after')) return refuse(IN_CODE);
  }
  const rest = placing.filter((s) => !gone.has(s));
  if (target && isPlaced && inside.length === 0) {
    const last = rest.findLast((s) => s.parent !== null && idsOf(s).includes(frameId));
    if (last && last.parent !== parent && last.range.start > block.start) inside.push(frameId);
  }
  return rewrite(
    source,
    graph,
    { gone, rest, moved: new Set([frameId, ...contents]), target, inside, around: written },
    isPlaced ? [] : [deleteStatement(source, block)],
  );
}
