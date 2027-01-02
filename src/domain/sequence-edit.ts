import { endOfStarted, endsTooSoon, openTurns, withActivation } from './activation.ts';
import { appendLine, lineEndAt } from './append-line.ts';
import { ONLY_MEMBERS, ONLY_RELATIONS } from './class-edit.ts';
import type { FlowEdge, FlowGraph, FlowNode, SequenceDetails, SequenceStatement } from './graph.ts';
import { encodeSequenceLabel, normalizeLabel } from './label.ts';
import { type AddNote, EMPTY_NOTE, hasNotes, MISSING_NOTE, planNoteLabel } from './note-edit.ts';
import type { EditPlan, GraphOperation } from './plan-edit.ts';
import {
  ABOVE_BOX,
  boxAround,
  boxHolding,
  declareAt,
  encodeBoxLabel,
  firstOf,
  introduces,
  isBox,
  isTitle,
  planBox,
  planBoxMove,
  removeTitles,
  TITLE_KEY,
} from './sequence-box.ts';
import { planFrameEdit } from './sequence-frame.ts';
import { type Text, text } from './text.ts';
import { deleteStatement, eolOf, indentAt, type TextEdit } from './text-edit.ts';

type Statements = readonly SequenceStatement[];
type SetActivation = Extract<GraphOperation, { kind: 'setActivation' }>;
type Remove = Extract<GraphOperation, { kind: 'remove' }>;
type MoveParticipant = Extract<GraphOperation, { kind: 'moveParticipant' }>;
type Connect = Extract<GraphOperation, { kind: 'connect' }>;
export type MoveMessage = Extract<GraphOperation, { kind: 'moveMessage' }>;

/**
 * 足すメッセージの場所。`top` は、はじめのメッセージの前。`id` は、メッセージかメモか枠の ID。
 * `after` はそのすぐ下で、枠なら枠の後。`into` は、枠か区切りの中のはじめ。
 */
export type MessagePlace = 'top' | { readonly id: string; readonly side: 'after' | 'into' };

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });
const insertAt = (at: number, insert: string): TextEdit => ({
  range: { start: at, end: at },
  insert,
});
const write = (source: string, { range }: SequenceStatement) =>
  source.slice(range.start, range.end);
const MISSING_MESSAGE = text('The message is not in the code', 'メッセージが本文にありません');
const declare = (id: string) => `participant ${id}`;
const isSame = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i]);

/** 参加者の並び。本文にはじめて現れた順になる。 */
function orderOf(statements: Statements): string[] {
  return [...new Set(statements.filter(introduces).flatMap((s) => s.refs.map((r) => r.id)))];
}

/** 操作で消える文か。 */
export function isRemoved(s: SequenceStatement, op: Remove): boolean {
  if (s.edgeId !== null && op.edgeIds.includes(s.edgeId)) return true;
  if (s.note && op.noteIds?.includes(s.note.id)) return true;
  const gone = s.refs.filter((r) => op.nodeIds.includes(r.id));
  // 2 人にかかるメモは、残る人に付ける
  return gone.length > 0 && (s.kind !== 'note' || gone.length === s.refs.length);
}

/** 操作の後に、始まりのない終わりができるなら、断る理由を返す。 */
function activationProblem(statements: Statements): Text | null {
  const id = endsTooSoon(statements);
  if (id === undefined) return null;
  return text(
    `The activation of ${id} would end before it starts. Change its start or end first`,
    `${id} の活性が、始まる前に終わってしまいます。先に活性の始まりか終わりを変えてください`,
  );
}

// @trace SPEC-SEQ-011
/** 活性の始まりか終わりを付け外しする。始まりを外すときは、組になる終わりも外す。 */
function setActivation(
  source: string,
  graph: FlowGraph,
  statements: Statements,
  { edgeId, activation }: SetActivation,
): EditPlan {
  const edge = graph.edges.find((e) => e.id === edgeId);
  if (!edge) return refuse(MISSING_MESSAGE);
  if ((edge.activation ?? null) === activation) return accept();
  const [id, by] = activation === 'start' ? [edge.to, 1] : [edge.from, -1];
  const closing = activation === null ? endOfStarted(statements, edgeId) : undefined;
  const after = statements.map((s) => {
    if (s === closing) return { ...s, turns: [] };
    return s.edgeId === edgeId ? { ...s, turns: activation ? [{ id, by }] : [] } : s;
  });
  const problem = activationProblem(after);
  if (problem) return refuse(problem);
  const resign = ({ arrowRange: range, activation: now }: FlowEdge, next: typeof activation) => ({
    range,
    insert: withActivation(source.slice(range.start, range.end), now !== undefined, next),
  });
  if (!closing) return accept(resign(edge, activation));
  const closer = graph.edges.find((e) => e.id === closing.edgeId);
  return accept(
    resign(edge, null),
    closer ? resign(closer, null) : deleteStatement(source, closing.range),
  );
}

type Reordered = {
  /** 動かした後の、文の並び */
  readonly statements: Statements;
  readonly moved: SequenceStatement;
  /** 飛び越える相手 */
  readonly neighbor: SequenceStatement;
};

/** メッセージを、同じ枠の中の、となりのメッセージか枠の向こうへ動かす。できなければ理由を返す。 */
export function reorderMessage(
  statements: Statements,
  { edgeId, by }: MoveMessage,
): Reordered | Text {
  const moved = statements.find((s) => s.edgeId === edgeId);
  if (!moved) return text('The message is not in the code', 'メッセージが本文にありません');
  const siblings = statements.filter(
    (s) => s.parent === moved.parent && (s.kind === 'message' || (s.kind === 'block' && !isBox(s))),
  );
  const neighbor = siblings[siblings.indexOf(moved) + by];
  if (!neighbor) {
    if (moved.parent !== '')
      return text(
        'A message cannot leave its frame here. Move it in the code',
        '枠の外へは動かせません。コードで変えてください',
      );
    return by < 0
      ? text('It is already at the top', 'これより上には動かせません')
      : text('It is already at the bottom', 'これより下には動かせません');
  }
  const rest = statements.filter((s) => s !== moved);
  const at =
    by < 0
      ? rest.indexOf(neighbor)
      : rest.findLastIndex((s) => s.range.start < neighbor.range.end) + 1;
  return { statements: rest.toSpliced(at, 0, moved), moved, neighbor };
}

/** 参加者を `to` 番目に動かした後の並び。 */
export function reorderParticipant(ids: readonly string[], id: string, to: number): string[] {
  return ids.filter((other) => other !== id).toSpliced(to, 0, id);
}

function rename(source: string, statements: Statements, node: FlowNode, to: string): EditPlan {
  const place = node.labelPlace;
  if (place.kind === 'locked') return refuse(place.reason);
  const label = normalizeLabel(to);
  if (label === '') return refuse(text('A name cannot be empty', '名前を空にはできません'));
  if (label === node.label) return accept();
  const encoded = encodeSequenceLabel(label);
  if (place.kind === 'written') return accept({ range: place.range, insert: encoded });

  const at = place.insertAt;
  const statement = statements.find(
    (s) => s.range.end === at && s.refs.some((r) => r.id === node.id),
  );
  if (statement?.kind === 'participant' || statement?.kind === 'moment') {
    return accept(insertAt(at, ` as ${encoded}`));
  }
  // 先に宣言すると並びが変わるので、はじめに現れた行の次に宣言を足す
  const line = eolOf(source) + indentAt(source, statement?.range.start ?? at) + declare(node.id);
  return accept(insertAt(lineEndAt(source, at), `${line} as ${encoded}`));
}

function relabel(
  source: string,
  { labelPlace: place, label: current }: Pick<FlowEdge, 'labelPlace' | 'label'>,
  to: string,
  encoded = encodeSequenceLabel(normalizeLabel(to)),
): EditPlan {
  if (place.kind === 'locked') return refuse(place.reason);
  if (normalizeLabel(to) === current) return accept();
  if (place.kind === 'absent') return accept(insertAt(place.insertAt, ` ${encoded}`));
  // 文字を消すときは、`:` の後ろの空白も残さない
  const space =
    encoded === '' ? (/[ \t]*$/.exec(source.slice(0, place.range.start))?.[0] ?? '') : '';
  const range = { start: place.range.start - space.length, end: place.range.end };
  return accept({ range, insert: encoded });
}

function remove(source: string, graph: FlowGraph, statements: Statements, op: Remove): EditPlan {
  const ids = graph.nodes.map((n) => n.id);
  if (
    op.nodeIds.some((id) => !ids.includes(id)) ||
    op.edgeIds.some((id) => !graph.edges.some((e) => e.id === id))
  ) {
    return refuse(text('What you are deleting is not in the code', '消すものが本文にありません'));
  }
  if (!hasNotes(graph, op.noteIds)) return refuse(MISSING_NOTE);
  const isLeft = (id: string) => !op.nodeIds.includes(id);
  const kept = statements.filter((s) => !isRemoved(s, op));
  const isUneven = (id: string) => openTurns(kept, id) !== openTurns(statements, id);
  if (ids.filter(isLeft).some(isUneven)) {
    return refuse(
      text(
        'This would leave an activation with only its start or only its end. Remove the activation first, or delete both messages together',
        '活性の始まりと終わりの片方だけが残ります。先に活性を外すか、両方のメッセージを一緒に消してください',
      ),
    );
  }
  const keepsOrder = isSame(orderOf(kept).filter(isLeft), ids.filter(isLeft));
  const seen = new Set<string>();
  const edits = statements.flatMap((s): TextEdit[] => {
    const first = introduces(s) ? orderOf([s]).filter((id) => !seen.has(id)) : [];
    for (const id of first) seen.add(id);
    if (isRemoved(s, op)) {
      const lines = first.filter(isLeft).map(declare);
      if (keepsOrder || lines.length === 0) return [deleteStatement(source, s.range)];
      // ここではじめて現れる参加者は、宣言にして残し、並びも保つ
      const separator = eolOf(source) + indentAt(source, s.range.start);
      return [{ range: s.range, insert: lines.join(separator) }];
    }
    const left = s.refs.filter((r) => isLeft(r.id));
    const [head, tail] = [s.refs[0], s.refs.at(-1)];
    if (!head || !tail || left.length === s.refs.length) return [];
    const range = { start: head.range.start, end: tail.range.end };
    return [{ range, insert: left.map((r) => r.id).join(',') }];
  });
  return accept(...edits);
}

/** メモを、メッセージのすぐ下か、いちばん下に足す。 */
function addNote(
  source: string,
  graph: FlowGraph,
  statements: Statements,
  { targets, label: written, after }: AddNote,
): EditPlan {
  if (targets.length === 0 || targets.some((id) => !graph.nodes.some((n) => n.id === id)))
    return refuse(text('The participant is not in the code', '参加者が本文にありません'));
  const label = normalizeLabel(written);
  if (label === '') return refuse(EMPTY_NOTE);
  const line = `Note over ${targets.join(',')}: ${encodeSequenceLabel(label)}`;
  if (after === undefined) {
    const edit = appendLine(source, graph, line);
    return edit ? accept(edit) : refuse(MISSING_NOTE);
  }
  const message = statements.find((s) => s.edgeId === after);
  if (!message) return refuse(MISSING_MESSAGE);
  const { start, end } = message.range;
  return accept(insertAt(lineEndAt(source, end), eolOf(source) + indentAt(source, start) + line));
}

/** 足すメッセージの、文の並びでの番号と、入る枠と、すぐ上の行の終わり。`above` が `null` なら、次の文の前に書く */
type Slot = { readonly index: number; readonly parent: string; readonly above: number | null };

/** 最後に足すなら `null`、場所が本文になければ `undefined` */
export function resolvePlace(statements: Statements, place: MessagePlace): Slot | null | undefined {
  if (place === 'top') {
    const index = statements.findIndex(
      (s) => ['message', 'note', 'block'].includes(s.kind) && !isBox(s),
    );
    return index < 0 ? null : { index, parent: '', above: null };
  }
  const { id, side } = place;
  const at = statements.findIndex((s) => s.edgeId === id || s.note?.id === id || s.key === id);
  const anchor = statements[at];
  if (!anchor) return undefined;
  if (side === 'into')
    return { index: at + 1, parent: id, above: anchor.frame?.header.end ?? anchor.range.end };
  const { parent, range } = anchor;
  let index = statements.findLastIndex((s) => s.range.start < range.end) + 1;
  let above = range.end;
  // 直後の `activate` と `deactivate` は、上のメッセージに付いている
  for (const s of statements.slice(index)) {
    if (s.kind !== 'activation' || s.parent !== parent) break;
    index++;
    above = s.range.end;
  }
  return { index, parent, above };
}

// @trace SPEC-SEQ-022
/** メッセージを、途中に足す。 */
function insertMessage(
  source: string,
  graph: FlowGraph,
  statements: Statements,
  slot: Slot,
  ends: readonly string[],
  messages: readonly string[],
): EditPlan {
  // ここではじめて現れる参加者で並びが変わるなら、先に宣言して保つ
  const order = graph.nodes.map((n) => n.id);
  const known = orderOf(statements.slice(0, slot.index));
  const last = Math.max(...ends.map((id) => order.indexOf(id)));
  const added = order.slice(0, last + 1).filter((id) => !known.includes(id));
  const arrived = [...new Set(ends)].filter((id) => !known.includes(id));
  const declared = isSame(added, arrived) ? [] : added;
  if (declared.some((id) => boxAround(statements, id) !== null)) return refuse(ABOVE_BOX);
  return accept(insertLines(source, statements, slot, [...declared.map(declare), ...messages]));
}

/** 続いた行を、途中に足す。字下げは、となりの文に合わせる。 */
function insertLines(
  source: string,
  statements: Statements,
  { index, parent, above }: Slot,
  lines: readonly string[],
): TextEdit {
  const next = statements[index]?.parent === parent ? statements[index] : undefined;
  const lineEnd = above === null ? null : lineEndAt(source, above);
  if (next && (lineEnd === null || next.range.start < lineEnd)) {
    const { start } = next.range;
    const separator = eolOf(source) + indentAt(source, start);
    return insertAt(start, lines.map((line) => line + separator).join(''));
  }
  const holder = statements.find((s) => s.key !== null && s.key === parent);
  const beside = next ?? statements.slice(0, index).findLast((s) => s.parent === parent);
  const indent = beside
    ? indentAt(source, beside.range.start)
    : `${indentAt(source, holder?.range.start ?? 0)}  `;
  const insert = lines.map((line) => eolOf(source) + indent + line).join('');
  return insertAt(lineEnd ?? source.length, insert);
}

// @trace SPEC-SEQ-024
/**
 * 自分へのメッセージと一緒に足す活性の終わり。`slot` が `null` なら、本文の最後。
 * 活性を足さないなら `null`。ほかの活性や枠と食い違えば、断る理由を返す。
 */
export function pulledEnd(
  statements: Statements,
  start: Slot | null,
  { from: id, until }: Connect,
): { readonly slot: Slot | null } | Text | null {
  if (until === undefined) return null;
  const end = until && resolvePlace(statements, until);
  if (end === undefined) return MISSING_MESSAGE;
  const inside = statements.slice(start?.index ?? statements.length, end?.index);
  // 外側の活性がここで終わるか、間で始まった活性がまだ終わっていないと、終わりの組が入れ替わる
  if (
    endsTooSoon(inside.map((s) => ({ ...s, turns: s.turns.filter((t) => t.id === id) }))) ||
    openTurns(inside, id) !== 0
  )
    return text(
      `The activation cannot overlap another activation of ${id} partway. End it inside the same activation`,
      `${id} の別の活性と、途中で重なってしまいます。同じ活性の中で終わるように引いてください`,
    );
  if ((end?.parent ?? '') !== (start?.parent ?? ''))
    return text(
      'An activation cannot cross the edge of a frame here. Start and end it in the same frame',
      '枠の境目をまたぐ活性は足せません。同じ枠の中で引いてください',
    );
  return { slot: end };
}

function moveMessage(source: string, statements: Statements, op: MoveMessage): EditPlan {
  const reordered = reorderMessage(statements, op);
  if ('en' in reordered) return refuse(reordered);
  const problem = activationProblem(reordered.statements);
  if (problem) return refuse(problem);
  const { moved, neighbor } = reordered;
  const separator = eolOf(source) + indentAt(source, moved.range.start);
  const message = write(source, moved);

  let declarations: string[] = [];
  if (!isSame(orderOf(statements), orderOf(reordered.statements))) {
    // 入れ替わる所ではじめて現れる参加者を、先に宣言して並びを保つ
    const [start, end] = [
      Math.min(moved.range.start, neighbor.range.start),
      Math.max(moved.range.end, neighbor.range.end),
    ];
    const known = orderOf(statements.filter((s) => s.range.start < start));
    const added = orderOf(statements.filter((s) => s.range.start < end)).filter(
      (id) => !known.includes(id),
    );
    if (added.some((id) => boxAround(statements, id) !== null)) return refuse(ABOVE_BOX);
    declarations = added.map(declare);
  }
  if (op.by < 0) {
    const lines = [...declarations, message].map((line) => line + separator).join('');
    return accept(insertAt(neighbor.range.start, lines), deleteStatement(source, moved.range));
  }
  return accept(
    declarations.length > 0
      ? { range: moved.range, insert: declarations.join(separator) }
      : deleteStatement(source, moved.range),
    insertAt(lineEndAt(source, neighbor.range.end), separator + message),
  );
}

function moveParticipant(
  source: string,
  graph: FlowGraph,
  { statements, boxes: groups }: SequenceDetails,
  { nodeId, to, boxKey }: MoveParticipant,
): EditPlan {
  const current = graph.nodes.map((n) => n.id);
  const [top] = statements;
  if (!top || !current.includes(nodeId))
    return refuse(text('The participant is not in the code', '参加者が本文にありません'));
  if (to < 0 || to >= current.length)
    return refuse(text('It is already at the end', 'これより端には動かせません'));
  const next = reorderParticipant(current, nodeId, to);
  const now = boxHolding(groups, nodeId);
  const target = boxKey === undefined ? now : boxKey;
  if (isSame(current, next) && now === target) return accept();
  const place = (): EditPlan => {
    const planned = planBoxMove(source, statements, next, nodeId, target);
    return 'en' in planned ? refuse(planned) : accept(...planned);
  };
  if (now !== target) return place();

  const boxes = new Map(current.map((id) => [id, boxAround(statements, id)]));
  const isMoved = (i: number) => current[i] !== next[i];
  if (next.some((id, i) => boxes.get(id) !== boxes.get(current[i] ?? ''))) return place();
  const hasBox = statements.some(isBox);
  const slots = current.map((id) => firstOf(statements, id));
  // 囲みの外でも宣言した参加者は、囲みの中にいても、外の宣言の順に並ぶ
  const boxKeys = statements.filter(isBox).map((s) => s.key);
  const holders = slots.filter((_, i) => isMoved(i)).map((s) => boxKeys.indexOf(s?.parent ?? null));
  if (new Set(holders).size > 1) return place();
  /** `put` を `slot` まで動かすと追い越す、同じ参加者の文 */
  const passedBy = (put: SequenceStatement, slot: SequenceStatement) =>
    statements.filter(
      (s) =>
        s.refs.some((r) => r.id === put.refs[0]?.id) &&
        s.range.start > put.range.start &&
        s.range.start < slot.range.start,
    );
  // メッセージなどを追い越すと、そこで先に現れてしまう
  const canSwap = slots.every((slot, i) => {
    const put = firstOf(statements, next[i] ?? '');
    return !slot || !put || passedBy(put, slot).every((s) => s.kind === 'participant');
  });
  if (canSwap && slots.every((s, i) => s?.kind === 'participant' || (hasBox && !isMoved(i)))) {
    // 宣言どうしを入れ替える。間のコメントは動かさない
    return accept(
      ...slots.flatMap((slot, i): TextEdit[] => {
        const put = firstOf(statements, next[i] ?? '');
        if (!slot || !put || slot === put) return [];
        // 同じ参加者を何度も宣言していれば、後のものが使われる。追い越す宣言も、順番を保って一緒に動かす
        const passed = passedBy(put, slot);
        const separator = eolOf(source) + indentAt(source, slot.range.start);
        return [
          {
            range: slot.range,
            insert: [put, ...passed].map((s) => write(source, s)).join(separator),
          },
          ...passed.map((s) => deleteStatement(source, s.range)),
        ];
      }),
    );
  }
  if (hasBox) {
    // いちばん上で宣言すると、囲みの中の参加者が先に現れてしまうので、動かす所の前で宣言する
    const at = next.findIndex((_, i) => isMoved(i));
    const ids = next.slice(at, next.findLastIndex((_, i) => isMoved(i)) + 1);
    const declared = declareAt(source, statements, current, at, ids);
    if (declared) return accept(...declared.edits);
  }
  // 宣言していない参加者があるので、いちばん上にまとめて宣言する
  const declared = next.map((id) =>
    statements.find((s) => s.kind === 'participant' && s.parent === '' && s.refs[0]?.id === id),
  );
  const lines = next.map((id, i) => {
    const found = declared[i];
    return found ? write(source, found) : declare(id);
  });
  const separator = eolOf(source) + indentAt(source, top.range.start);
  return accept(
    declared.includes(top)
      ? { range: top.range, insert: lines.join(separator) }
      : insertAt(top.range.start, lines.map((line) => line + separator).join('')),
    ...declared.flatMap((s) => (s && s !== top ? [deleteStatement(source, s.range)] : [])),
  );
}

// @trace SPEC-SEQ-003 SPEC-SEQ-004 SPEC-SEQ-005 SPEC-SEQ-006
/** シーケンス図での操作を、本文の書き換えに変える。 */
export function planSequenceEdit(
  source: string,
  graph: FlowGraph,
  details: SequenceDetails,
  op: GraphOperation,
): EditPlan {
  const { statements } = details;
  const append = (...lines: readonly string[]): EditPlan => {
    const edit = appendLine(source, graph, ...lines);
    return edit
      ? accept(edit)
      : refuse(
          text('The code has no sequenceDiagram header', 'シーケンス図の見出しが本文にありません'),
        );
  };
  const isKnown = (id: string) => graph.nodes.some((n) => n.id === id);
  switch (op.kind) {
    case 'renameLabel': {
      const node = graph.nodes.find((n) => n.id === op.nodeId);
      if (!node)
        return refuse(text('The participant is not in the code', '参加者が本文にありません'));
      return rename(source, statements, node, op.label);
    }
    case 'relabelEdge': {
      const edge = graph.edges.find((e) => e.id === op.edgeId);
      return edge ? relabel(source, edge, op.label) : refuse(MISSING_MESSAGE);
    }
    case 'addNode': {
      if (op.shape !== 'rectangle' && op.shape !== 'actor') {
        return refuse(
          text(
            'This shape cannot be added to a sequence diagram',
            'シーケンス図には、この形を足せません',
          ),
        );
      }
      const label = normalizeLabel(op.label);
      if (label === '') return refuse(text('A name cannot be empty', '名前を空にはできません'));
      if (isKnown(op.nodeId))
        return refuse(
          text(`The ID ${op.nodeId} is already used`, `ID ${op.nodeId} は、もう使われています`),
        );
      const keyword = op.shape === 'actor' ? 'actor' : 'participant';
      return append(`${keyword} ${op.nodeId} as ${encodeSequenceLabel(label)}`);
    }
    case 'connect': {
      if (!isKnown(op.from) || !isKnown(op.to))
        return refuse(
          text(
            'The participant you are sending to is not in the code',
            '送る相手が本文にありません',
          ),
        );
      const label = encodeSequenceLabel(normalizeLabel(op.label ?? ''));
      const at = op.place === undefined ? null : resolvePlace(statements, op.place);
      if (at === undefined) return refuse(MISSING_MESSAGE);
      const end = pulledEnd(statements, at, op);
      if (end && 'en' in end) return refuse(end);
      const message = `${op.from}->>${end ? '+' : ''}${op.to}: ${label}`.trimEnd();
      const closing = `deactivate ${op.from}`;
      const last = statements.length;
      const isTogether = end !== null && (end.slot?.index ?? last) === (at?.index ?? last);
      const lines = isTogether ? [message, closing] : [message];
      if (!at) return append(...lines);
      const added = insertMessage(source, graph, statements, at, [op.from, op.to], lines);
      if (!added.ok || !end || isTogether) return added;
      const closed = end.slot
        ? accept(insertLines(source, statements, end.slot, [closing]))
        : append(closing);
      return closed.ok ? accept(...added.edits, ...closed.edits) : closed;
    }
    case 'addNote':
      return addNote(source, graph, statements, op);
    case 'relabelNote':
      return planNoteLabel(graph, op.noteId, op.label, encodeSequenceLabel);
    case 'remove':
      return remove(source, graph, statements, op);
    case 'relabelFrame': {
      const frame = statements.find((s) => s.key === op.frameId)?.frame;
      if (!frame) return refuse(text('The frame is not in the code', '枠が本文にありません'));
      const label = normalizeLabel(op.label);
      if (op.frameId === TITLE_KEY && label === '')
        return accept(...removeTitles(source, statements));
      if (frame.word === 'box' && label !== frame.title && frame.labelPlace.kind !== 'locked')
        return relabel(
          source,
          { labelPlace: frame.labelPlace, label: frame.title },
          op.label,
          encodeBoxLabel(source, frame, label),
        );
      return relabel(source, { labelPlace: frame.labelPlace, label: frame.title }, op.label);
    }
    case 'wrapMessages':
    case 'splitFrame':
    case 'removeFrame': {
      if (op.kind === 'removeFrame' && op.frameId === TITLE_KEY)
        return accept(...removeTitles(source, statements));
      const planned = planFrameEdit(source, statements, op);
      return 'en' in planned ? refuse(planned) : accept(...planned.edits);
    }
    case 'boxParticipants': {
      const order = graph.nodes.map((n) => n.id);
      const planned = planBox(source, statements, order, op);
      return 'en' in planned ? refuse(planned) : accept(...planned.edits);
    }
    case 'addTitle': {
      if (statements.some(isTitle))
        return refuse(text('There is already a title', '題は、もうあります'));
      const label = normalizeLabel(op.title);
      if (label === '') return refuse(text('A title cannot be empty', '題を空にはできません'));
      const line = `title ${encodeSequenceLabel(label)}`;
      const [top] = statements;
      if (!top) return append(line);
      const { start } = top.range;
      return accept(insertAt(start, line + eolOf(source) + indentAt(source, start)));
    }
    case 'setActivation':
      return setActivation(source, graph, statements, op);
    case 'moveMessage':
      return moveMessage(source, statements, op);
    case 'moveParticipant':
      return moveParticipant(source, graph, details, op);
    case 'addTask':
    case 'moveTask':
    case 'shiftTask':
    case 'setTaskState':
    case 'resizeTask':
    case 'addTimelineItem':
    case 'moveTimelineItem':
    case 'setJourneyScore':
    case 'setJourneyActors':
    case 'placeInLane':
    case 'placeInFrame':
    case 'nestFrame':
    case 'moveLane':
    case 'pasteNodes':
    case 'reconnect':
    case 'setArrowKind':
    case 'setNodeShape':
    case 'setDirection':
    case 'setMessageArrow':
    case 'setUsecaseArrow':
    case 'setRequirementKind':
    case 'setRequirementField':
    case 'setRequirementRelation':
    case 'reverseRequirementRelation':
    case 'placeInBoundary':
    case 'placeInNamespace':
    case 'addC4':
    case 'setC4Field':
    case 'setC4Boundary':
    case 'setColumns':
    case 'resizeBlock':
    case 'moveBlock':
    case 'addBranch':
    case 'moveBranch':
    case 'swapBranches':
    case 'wrapNodes':
    case 'setRelation':
      return refuse(ONLY_RELATIONS);
    case 'addMember':
    case 'editMember':
    case 'moveMember':
    case 'setAnnotation':
    case 'setTypeParameter':
    case 'setMultiplicity':
      return refuse(ONLY_MEMBERS);
    case 'moveNode':
      return refuse(
        text(
          'In a sequence diagram you can only change the left-to-right order',
          'シーケンス図では、左右の順番だけを変えられます',
        ),
      );
    case 'resetPositions':
      return accept();
  }
}
