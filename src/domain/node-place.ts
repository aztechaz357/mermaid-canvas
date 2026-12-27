import { lineEndAt } from './append-line.ts';
import { isWithin } from './frame-connect.ts';
import { type FrameMove, frameOf } from './frame-place.ts';
import type { FlowGraph, FlowStatement, Frame, Range } from './graph.ts';
import { insertInside, MISSING } from './group-edit.ts';
import type { EditPlan } from './plan-edit.ts';
import { IN_CODE, keepsNumbers, RENUMBERED } from './swimlane-edit.ts';
import { type Text, text } from './text.ts';
import { applyEdits, deleteStatement, eolOf, indentAt, type TextEdit } from './text-edit.ts';

type Chain = Extract<FlowStatement, { kind: 'chain' }>;

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });
const covers = (outer: Range, inner: Range) => outer.start <= inner.start && inner.end <= outer.end;
const idsOf = (s: Chain) => s.groups.flat().map((m) => m.id);

const TOO_LATE = text(
  'This would put the node after the click or class line that uses it, and that line would stop working. Change it in the code',
  'このノードを使う click か class の行より後ろにノードが動き、その行が効かなくなります。コードで変えてください',
);

/** 入れ子になっていない 2 つの枠に書かれていたら、その 2 つ。 */
function rivals(graph: FlowGraph, parents: readonly string[]): [string, string] | null {
  for (const a of parents)
    for (const b of parents)
      if (a !== b && !isWithin(graph, a, b) && !isWithin(graph, b, a)) return [a, b];
  return null;
}

// @trace SPEC-GROUP-012 SPEC-GROUP-013
/**
 * ノードは、枠の中の文に現れるだけでその枠に入り、いくつもの枠にあれば先に閉じた枠が勝つ。
 * そこで、移す先とそれを囲む枠のほかから、ノードを書いた文をなくす。枠の外の文は、入る枠を変えないので残す。
 * `position` は、離した位置を書く書き換え。
 */
export function planNodePlace(
  source: string,
  graph: FlowGraph,
  { nodeId, frameId }: FrameMove,
  position: readonly TextEdit[],
): EditPlan {
  const frameById = (id: string | null) => graph.frames.find((f) => f.id === id);
  const target = frameById(frameId);
  if (frameId !== null && !target) return refuse(MISSING);
  if (frameOf(graph, nodeId) === frameId) return { ok: true, edits: position };

  const chains = graph.statements.filter((s): s is Chain => s.kind === 'chain');
  const own = chains.filter((s) => idsOf(s).includes(nodeId));
  const parents = [...new Set(own.flatMap((s) => s.parent ?? []))];
  const both = rivals(graph, parents);
  if (both) {
    const [a, b] = both.map((id) => frameById(id)?.title || id);
    return refuse(
      text(
        `This node is written in both "${a}" and "${b}", so it is not clear which frame it belongs to. Delete one of them in the code first`,
        `このノードは「${a}」と「${b}」の両方の枠に書かれているので、どちらのものか決められません。先に、片方の記述をコードで消してください`,
      ),
    );
  }

  /** 移す先か、それを囲む枠か、枠の外。ここに書いてあっても、移す先に入る */
  const isKept = (id: string | null) =>
    id === null || id === frameId || (frameId !== null && isWithin(graph, frameId, id));
  /** 文の入っている枠のうち、ノードが出ていく、いちばん外側の枠 */
  const leaving = (id: string | null): Frame | undefined => {
    const frame = frameById(id);
    return !frame || isKept(frame.parent) ? frame : leaving(frame.parent);
  };
  const touched = own.filter((s) => !isKept(s.parent));
  const rest = chains.filter((s) => !touched.includes(s));
  if (target && !target.place) return refuse(IN_CODE);
  if (touched.some((s) => !leaving(s.parent)?.place)) return refuse(IN_CODE);

  /** 位置の書き換えも済ませた、本文の一部 */
  const written = (range: Range) =>
    applyEdits(
      source.slice(range.start, range.end),
      position.flatMap(({ range: r, insert }) =>
        covers(range, r)
          ? [{ range: { start: r.start - range.start, end: r.end - range.start }, insert }]
          : [],
      ),
    );
  const isLinked = (s: Chain) => s.links.length > 0;
  /** 出ていく枠ごとの、すぐ後に書く行 */
  const outside = new Map<Frame, string[]>();
  const putAfter = (s: Chain, line: string) => {
    const frame = leaving(s.parent);
    if (frame) outside.set(frame, [...(outside.get(frame) ?? []), line]);
  };
  const inside: string[] = [];
  const edits: TextEdit[] = [];
  /** 枠に残すために書いた ID。`[枠, ID]` の形 */
  const left = new Set<string>();
  for (const s of touched) {
    const mentions = s.groups.flat();
    let lines: string[];
    if (isLinked(s)) {
      putAfter(s, written(s.range));
      const here = rest.filter((o) => o.parent === s.parent);
      const isMember = (id: string) =>
        !!frameById(s.parent)?.nodeIds.includes(id) || frameById(id)?.parent === s.parent;
      lines = [...new Set(idsOf(s))].filter((id) => {
        const key = JSON.stringify([s.parent, id]);
        if (id === nodeId || !isMember(id) || left.has(key)) return false;
        if (here.some((o) => idsOf(o).includes(id))) return false;
        left.add(key);
        return true;
      });
    } else {
      for (const m of mentions.filter((o) => o.id === nodeId)) {
        const line = written(m.range);
        if (line === nodeId) continue;
        if (target) inside.push(line);
        else putAfter(s, line);
      }
      const others = mentions.filter((m) => m.id !== nodeId).map((m) => written(m.range));
      lines = others.length > 0 ? [others.join(' & ')] : [];
    }
    edits.push(
      lines.length === 0
        ? deleteStatement(source, s.range)
        : { range: s.range, insert: lines.join(eolOf(source) + indentAt(source, s.range.start)) },
    );
  }

  /** 外へ出した矢印が、移す先の枠の中に入るか */
  const isLinkedInTarget = touched.some(
    (s) => isLinked(s) && (leaving(s.parent)?.parent ?? null) === frameId,
  );
  const isWritten =
    inside.length > 0 ||
    isLinkedInTarget ||
    rest.some((s) => (!target || s.parent === frameId) && idsOf(s).includes(nodeId)) ||
    (!target && outside.size > 0);
  const [first] = touched;
  if (!isWritten && target) inside.push(nodeId);
  else if (!isWritten && first) putAfter(first, nodeId);

  /** ノードと、動かした矢印の相手が、新しく現れる位置 */
  const added: number[] = [];
  if (target?.place && inside.length > 0) {
    edits.push(insertInside(source, target.place, inside));
    added.push(target.place.close.start);
  }
  // 同じ位置から始まる消す範囲があるので、必ず後に置く
  const ends = new Map<Frame, number>();
  for (const [frame, lines] of outside) {
    if (!frame.place) return refuse(IN_CODE);
    const { close } = frame.place;
    const at = lineEndAt(source, close.end);
    const eol = eolOf(source) + indentAt(source, close.start);
    ends.set(frame, at);
    added.push(at);
    edits.push({ range: { start: at, end: at }, insert: lines.map((l) => eol + l).join('') });
  }

  const movedTo = (at: number) => {
    const s = touched.find((o) => isLinked(o) && o.range.start <= at && at < o.range.end);
    const frame = s && leaving(s.parent);
    return (frame && ends.get(frame)) ?? at;
  };
  if (!keepsNumbers(graph, movedTo)) return refuse(RENUMBERED);

  const before = Math.min(...own.map((s) => s.range.start));
  const kept = rest.filter((s) => idsOf(s).includes(nodeId)).map((s) => s.range.start);
  const after = Math.min(...kept, ...added);
  const isLate = graph.statements.some(
    (s) =>
      s.kind === 'reference' &&
      s.ids.includes(nodeId) &&
      !/^style\b/.test(source.slice(s.range.start)) &&
      before < s.range.start &&
      s.range.start < after,
  );
  if (isLate) return refuse(TOO_LATE);

  // 位置の行は、同じ所に足すほかの行より後ろに来るよう、先に置く
  const apart = position.filter(({ range }) => !touched.some((s) => covers(s.range, range)));
  return { ok: true, edits: [...apart, ...edits] };
}
