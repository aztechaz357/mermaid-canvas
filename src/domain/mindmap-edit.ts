import type { FlowGraph, MindmapDetails, MindmapPlace, Range } from './graph.ts';
import { encodeLabel, normalizeLabel } from './label.ts';
import { type EditPlan, type GraphOperation, newNodeId } from './plan-edit.ts';
import { type Text, text } from './text.ts';
import { eolOf, type TextEdit } from './text-edit.ts';

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });

const EMPTY_LABEL = text('A label cannot be empty', 'ラベルを空にはできません');
const ROOT = text('The root cannot be moved or deleted', '根は、移すことも消すこともできません');
const missing = (id: string) =>
  text(`Branch ${id} is not in the code`, `枝 ${id} が本文にありません`);

/** 形なしでそのまま書ける文字。記号の多くは、形や飾りの始まりと読まれる */
const BARE = /^[\p{L}\p{N}_](?:[\p{L}\p{N}_ .,!?'+*=/~@$;|-]*[\p{L}\p{N}_.,!?'+*=/~@$;|-])?$/u;

// @trace SPEC-MIND-002 SPEC-MIND-003
/** 新しく書く枝。そのまま書けなければ、四角の中に引用符で書く */
export function branchText(label: string, id: () => string): string {
  return BARE.test(label) ? label : `${id()}[${encodeLabel(label, true)}]`;
}

/** `at` を含む行の始まり */
const lineStart = (source: string, at: number) => source.lastIndexOf('\n', at - 1) + 1;
/** `at` を含む行の終わり。改行の前 */
function lineEnd(source: string, at: number) {
  const end = source.indexOf('\n', at);
  if (end < 0) return source.length;
  return source[end - 1] === '\r' ? end - 1 : end;
}

/** `id` と、その下のすべての枝 */
function subtree({ places }: MindmapDetails, id: string): string[] {
  const ids = [id];
  for (const [other, place] of Object.entries(places))
    if (place.parent !== null && ids.includes(place.parent) && !ids.includes(other))
      ids.push(other);
  return ids;
}

/** 枝と、その下の枝を書いた行。`except` の枝は数えない */
function blockOf(
  source: string,
  details: MindmapDetails,
  id: string,
  except: readonly string[] = [],
): Range {
  const ids = subtree(details, id).filter((i) => i === id || !except.includes(i));
  const place = details.places[id] as MindmapPlace;
  const end = Math.max(...ids.map((i) => details.places[i]?.end ?? 0));
  return { start: lineStart(source, place.statement.start), end: lineEnd(source, end) };
}

/** 行の範囲を、改行ごと消す。本文の終わりなら、前の改行を消す */
function deleteLines(source: string, { start, end }: Range): TextEdit {
  const eol = eolOf(source);
  if (source.startsWith(eol, end)) return { range: { start, end: end + eol.length }, insert: '' };
  return { range: { start: Math.max(0, start - eol.length), end }, insert: '' };
}

/** `parent` の子の字下げ。子がなければ、1 段深くする */
function childIndent(details: MindmapDetails, parent: string, except?: string): string {
  const first = Object.entries(details.places).find(
    ([id, p]) => p.parent === parent && id !== except,
  );
  if (first) return first[1].indent;
  return (details.places[parent]?.indent ?? '') + details.unit;
}

function rename(
  source: string,
  graph: FlowGraph,
  details: MindmapDetails,
  id: string,
  written: string,
): EditPlan {
  const node = graph.nodes.find((n) => n.id === id);
  const place = details.places[id];
  if (!node || !place) return refuse(missing(id));
  if (node.labelPlace.kind === 'locked') return refuse(node.labelPlace.reason);
  const label = normalizeLabel(written);
  if (label === '') return refuse(EMPTY_LABEL);
  if (label === node.label) return accept();
  if (place.text) return accept({ range: place.text, insert: encodeLabel(label, true) });
  // 形のない枝は、名前がそのまま文字なので、名前を残して四角にする
  const name = source.slice(place.statement.start, place.statement.end);
  return accept({ range: place.statement, insert: branchText(label, () => name) });
}

function addBranch(
  source: string,
  graph: FlowGraph,
  details: MindmapDetails,
  { target, place, label: written }: Extract<GraphOperation, { kind: 'addBranch' }>,
): EditPlan {
  const label = normalizeLabel(written);
  if (label === '') return refuse(EMPTY_LABEL);
  const eol = eolOf(source);
  const branch = branchText(label, () => newNodeId(source));
  if (target === null) {
    if (graph.nodes.length > 0 || !graph.header)
      return refuse(text('Select the branch to add to', '足す先の枝を選んでください'));
    const at = lineEnd(source, graph.header.end);
    return accept({ range: { start: at, end: at }, insert: `${eol}${details.unit}${branch}` });
  }
  const self = details.places[target];
  if (!self) return refuse(missing(target));
  if (place === 'sibling' && self.parent === null)
    return refuse(text('A mind map has only one root', 'マインドマップの根は 1 つだけです'));
  const indent = place === 'child' ? childIndent(details, target) : self.indent;
  const at = blockOf(source, details, target).end;
  return accept({ range: { start: at, end: at }, insert: `${eol}${indent}${branch}` });
}

function moveBranch(source: string, details: MindmapDetails, id: string, parent: string): EditPlan {
  const self = details.places[id];
  const next = details.places[parent];
  if (!self) return refuse(missing(id));
  if (!next) return refuse(missing(parent));
  if (self.parent === null) return refuse(ROOT);
  const moved = subtree(details, id);
  if (moved.includes(parent))
    return refuse(text('A branch cannot go under itself', '枝を、自分の下へは移せません'));
  if (self.parent === parent) return accept();
  const eol = eolOf(source);
  const block = blockOf(source, details, id);
  const indent = childIndent(details, parent, id);
  const lines = source
    .slice(block.start, block.end)
    .split(eol)
    .map((line) => (line.startsWith(self.indent) ? indent + line.slice(self.indent.length) : line));
  const at = blockOf(source, details, parent, moved).end;
  return accept(deleteLines(source, block), {
    range: { start: at, end: at },
    insert: eol + lines.join(eol),
  });
}

/** 枝の文と、付いているアイコン・クラスを入れ替える。下の枝は、もとの場所に残る */
function swapBranches(source: string, details: MindmapDetails, ids: readonly string[]): EditPlan {
  const lost = ids.find((id) => !details.places[id]);
  if (lost !== undefined) return refuse(missing(lost));
  const [a, b] = ids.map((id) => details.places[id]);
  if (!a || !b || a === b)
    return refuse(text('Select two branches to swap', '入れ替える枝を 2 つ選んでください'));
  const eol = eolOf(source);
  const written = (from: MindmapPlace, to: MindmapPlace) =>
    source
      .slice(from.statement.start, from.end)
      .split(eol)
      .map((line, i) =>
        i > 0 && line.startsWith(from.indent) ? to.indent + line.slice(from.indent.length) : line,
      )
      .join(eol);
  return accept(
    { range: { start: a.statement.start, end: a.end }, insert: written(b, a) },
    { range: { start: b.statement.start, end: b.end }, insert: written(a, b) },
  );
}

function remove(
  source: string,
  details: MindmapDetails,
  op: Extract<GraphOperation, { kind: 'remove' }>,
): EditPlan {
  if (op.edgeIds.length > 0 || (op.noteIds ?? []).length > 0 || (op.memberIds ?? []).length > 0)
    return refuse(
      text('Select the branches to delete', '消すときは、線ではなく枝を選んでください'),
    );
  for (const id of op.nodeIds) {
    const place = details.places[id];
    if (!place) return refuse(missing(id));
    if (place.parent === null) return refuse(ROOT);
  }
  // 消す枝の下の枝は、一緒に消える
  const inside = new Set(
    op.nodeIds.flatMap((id) => subtree(details, id).filter((other) => other !== id)),
  );
  const blocks = op.nodeIds
    .filter((id) => !inside.has(id))
    .map((id) => blockOf(source, details, id))
    .sort((a, b) => a.start - b.start);
  // となり合う行は、まとめて消す
  const eol = eolOf(source);
  const merged: Range[] = [];
  for (const b of blocks) {
    const last = merged.at(-1);
    if (last && last.end + eol.length >= b.start)
      merged[merged.length - 1] = { ...last, end: b.end };
    else merged.push(b);
  }
  return accept(...merged.map((b) => deleteLines(source, b)));
}

// @trace SPEC-MIND-002 SPEC-MIND-003 SPEC-MIND-004 SPEC-MIND-005 SPEC-MIND-006 SPEC-MIND-011
/** マインドマップでの操作を、本文の書き換えに変える。 */
export function planMindmapEdit(
  source: string,
  graph: FlowGraph,
  details: MindmapDetails,
  op: GraphOperation,
): EditPlan {
  switch (op.kind) {
    case 'renameLabel':
      return rename(source, graph, details, op.nodeId, op.label);
    case 'addBranch':
      return addBranch(source, graph, details, op);
    case 'moveBranch':
      return moveBranch(source, details, op.nodeId, op.parent);
    case 'swapBranches':
      return swapBranches(source, details, op.nodeIds);
    // 線を引くと、引いた先の枝を、引いた元の枝の下へ移す
    case 'connect':
      return moveBranch(source, details, op.to, op.from);
    case 'remove':
      return remove(source, details, op);
    case 'resetPositions':
      return accept();
    case 'moveNode':
      return refuse(
        text(
          'Drop a branch on another branch to move it under that one',
          '枝は、ほかの枝の上で離すと、その下へ移せます',
        ),
      );
    default:
      return refuse(
        text('This cannot be done in a mind map', 'マインドマップでは、この操作はできません'),
      );
  }
}
