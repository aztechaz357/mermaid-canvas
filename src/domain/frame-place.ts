import { lineEndAt } from './append-line.ts';
import type { FlowGraph, Frame, FramePlace, StateDetails, StateStatement } from './graph.ts';
import { IN_CODE, insertInside, MISSING } from './group-edit.ts';
import type { EditPlan } from './plan-edit.ts';
import { type Text, text } from './text.ts';
import { deleteStatement, eolOf, indentAt, type TextEdit, wholeLine } from './text-edit.ts';

/** 状態を、今ある枠の中へ移す。`frameId` が `null` なら、どの枠からも出す */
export type FrameMove = {
  readonly kind: 'placeInFrame';
  readonly nodeId: string;
  readonly frameId: string | null;
};

/** 状態を枠に入れることのある文 */
type Placing = Exclude<StateStatement, { kind: 'reference' }>;

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });

export const ONLY_STATES = text(
  'This operation is for nested states in state diagrams',
  '状態遷移図の、入れ子の状態で使う操作です',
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
  const isLocked = (id: string | null) =>
    id !== null && !graph.frames.find((f) => f.id === id)?.place;
  if (isLocked(frameId) || isLocked(current)) return refuse(IN_CODE);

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
  const pseudo = new Set(
    graph.nodes.filter((n) => n.shape === 'start' || n.shape === 'end').map((n) => n.id),
  );
  if (lifted.some((s) => idsOf(s).some((id) => pseudo.has(id))))
    return refuse(
      text(
        'This state is connected to the start or end inside the frame. Delete that arrow first',
        'この状態は、枠の中の開始か終了とつながっています。先にその矢印を消してください',
      ),
    );

  const inside: string[] = [];
  /** いちばん外側の枠ごとの、すぐ前とすぐ後に書く文 */
  const around = new Map<FramePlace, { before: string[]; after: string[] }>();
  const putOut = (s: Placing, side: 'before' | 'after'): boolean => {
    const place = outermost(graph, s.parent)?.place;
    if (!place || isLocked(s.parent)) return false;
    const lines = around.get(place) ?? { before: [], after: [] };
    lines[side].push(source.slice(s.range.start, s.range.end));
    around.set(place, lines);
    return true;
  };

  const gone = new Set<Placing>([...declared, ...lifted]);
  for (const s of own) {
    if (!gone.has(s) || (s.kind === 'state' && isBare(s))) continue;
    const isEarlyKind = isKind(s) && s.kind === 'state' && (isIdle || s.range.start < goal);
    if (s.kind === 'state' && target && !isEarlyKind)
      inside.push(source.slice(s.range.start, s.range.end));
    else if (!putOut(s, s.kind === 'state' && isKind(s) && !isIdle ? 'before' : 'after'))
      return refuse(IN_CODE);
  }

  const rest = placing.filter((s) => !gone.has(s));
  if (target) {
    const last = rest.findLast((s) => s.parent !== null && idsOf(s).includes(nodeId));
    if (inside.length === 0 && last?.parent !== frameId) inside.push(nodeId);
  } else if (own.every((s) => gone.has(s) && isBare(s))) {
    const only = own.at(-1);
    if (!only || !putOut(only, 'after')) return refuse(IN_CODE);
  }

  const edits: TextEdit[] = [];
  /** 出した矢印の相手を、もとの枠に残すために書いた ID */
  const kept = new Set<string>();
  for (const s of gone) {
    const left =
      s.kind !== 'transition'
        ? []
        : idsOf(s).filter((id) => {
            if (id === nodeId || kept.has(id) || !dependsOn(graph, id, s.parent)) return false;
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
      const insert = before.map((l) => lead + l + eol + (lead ? '' : indent)).join('');
      edits.push({ range: { start: at, end: at }, insert });
    }
    if (after.length > 0) {
      const at = lineEndAt(source, close.end);
      edits.push({
        range: { start: at, end: at },
        insert: after.map((l) => eol + indent + l).join(''),
      });
    }
  }
  return accept(...edits);
}
