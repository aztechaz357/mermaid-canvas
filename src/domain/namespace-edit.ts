import { appendLine, lineEndAt } from './append-line.ts';
import type { ClassDetails, ClassStatement, FlowGraph, FramePlace, Range } from './graph.ts';
import { insertInside } from './group-edit.ts';
import { encodeLabel, normalizeLabel } from './label.ts';
import type { EditPlan, GraphOperation } from './plan-edit.ts';
import { wrapLines } from './sequence-frame.ts';
import { type Text, text } from './text.ts';
import { deleteStatement, eolOf, indentAt, removeLines, type TextEdit } from './text-edit.ts';

/** クラスを、今ある namespace に入れるか、外（`null`）に出す。 */
export type NamespaceMove = {
  readonly kind: 'placeInNamespace';
  readonly nodeIds: readonly string[];
  readonly namespace: string | null;
};
export type NamespaceOperation =
  NamespaceMove | Extract<GraphOperation, { kind: 'wrapNodes' | 'removeFrame' | 'relabelFrame' }>;

type Namespace = Extract<ClassStatement, { kind: 'namespace' }>;
type ClassLine = Extract<ClassStatement, { kind: 'class' }>;

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });

const MISSING = text('The namespace is not in the code', 'namespace が本文にありません');
const IN_CODE = text(
  'This namespace is written only as part of a longer name. Change it in the code',
  'この namespace は、ほかの名前の一部としてだけ書かれています。コードで変えてください',
);
const NOT_CLASSES = text(
  'Only classes in the code can be put in a namespace. Interfaces written with () cannot',
  'namespace に入れられるのは、本文にあるクラスだけです。() で書いたインターフェースは入れられません',
);

// クラスと同じ名前の namespace と区別できる ID にする
const PREFIX = 'namespace ';
export const namespaceId = (name: string) => PREFIX + name;
const partsOf = (frameId: string) => frameId.slice(PREFIX.length).split('.');

/** 枠を外した後の、枠の ID。外した枠の中にあったものは、その外側の枠に入る。 */
export function idWithout(frameId: string, removed: string): string | null {
  if (frameId !== removed && !frameId.startsWith(`${removed}.`)) return frameId;
  const parts = partsOf(frameId).toSpliced(partsOf(removed).length - 1, 1);
  return parts.length === 0 ? null : namespaceId(parts.join('.'));
}

const isNamespace = (s: ClassStatement): s is Namespace => s.kind === 'namespace';
const slice = (source: string, { start, end }: Range) => source.slice(start, end);
const nameOf = (source: string, s: ClassLine) => slice(source, s.mention.range).replace(/~.*$/, '');
const isBare = (source: string, s: ClassLine) =>
  slice(source, s.range).trim() === `class ${nameOf(source, s)}`;
const classLines = ({ statements }: ClassDetails, id: string) =>
  statements.flatMap((s) => (s.kind === 'class' && s.mention.id === id ? [s] : []));

/** 書いてある所の字下げを除いた、文の行。 */
function linesOf(source: string, s: ClassLine): string[] {
  const depth = indentAt(source, s.range.start).length;
  return slice(source, s.range)
    .split(/\r?\n/)
    .map((line, i) =>
      i === 0 ? line : line.slice(Math.min(depth, /^[ \t]*/.exec(line)?.[0].length ?? 0)),
    );
}

/** クラスを、`target` の外の namespace から取り出す。`lines` は、行き先に書く行。 */
function takeOut(
  source: string,
  graph: FlowGraph,
  details: ClassDetails,
  id: string,
  target: string | null,
) {
  const targets = new Set(
    details.statements.filter(isNamespace).flatMap((s) => (s.frameId === target ? [s.key] : [])),
  );
  const own = classLines(details, id);
  const taken = own.filter((s) => s.parent !== null && !targets.has(s.parent));
  const lines = taken.filter((s) => !isBare(source, s)).flatMap((s) => linesOf(source, s));
  const mentions = graph.nodes.find((n) => n.id === id)?.mentions ?? [];
  const [mention] = mentions;
  const [first] = taken;
  // 後ろにだけ書いてあると、間にある `style` などが、まだないクラスを指してしまう
  const isThere =
    target === null
      ? !!mention && (!first || mention.range.start < first.mention.range.start)
      : own.some((s) => s.parent !== null && targets.has(s.parent));
  if (lines.length === 0 && !isThere) {
    if (first) lines.push(...linesOf(source, first));
    else if (mention) lines.push(`class ${slice(source, mention.range).replace(/~.*$/, '')}`);
  }
  return { taken, lines };
}

/** 文を消す。中が空になる namespace は誤りになるので、枠の行も消す。`kept` は、これから書き足すもの。 */
function deleteFrom(
  source: string,
  { statements }: ClassDetails,
  taken: readonly ClassStatement[],
  kept: string | null,
): TextEdit[] {
  const gone = new Set<ClassStatement>(taken);
  const empty = statements.toReversed().flatMap((s) => {
    if (!isNamespace(s) || s.key === kept) return [];
    const inside = statements.filter((o) => o.parent === s.key);
    if (inside.length === 0 || inside.some((o) => !gone.has(o))) return [];
    gone.add(s);
    return [s.header, s.close];
  });
  return [...taken.map((s) => s.range), ...empty].map((range) => deleteStatement(source, range));
}

const lastBlock = ({ statements }: ClassDetails, frameId: string) =>
  statements.filter(isNamespace).findLast((s) => s.frameId === frameId);

function placeIn(
  source: string,
  graph: FlowGraph,
  details: ClassDetails,
  { nodeIds, namespace }: NamespaceMove,
): EditPlan {
  if (nodeIds.some((id) => graph.nodes.find((n) => n.id === id)?.shape !== 'class'))
    return refuse(NOT_CLASSES);
  const parentOf = (id: string) => graph.frames.find((f) => f.nodeIds.includes(id))?.id ?? null;
  const moved = nodeIds.filter((id) => parentOf(id) !== namespace);
  if (moved.length === 0) return accept();
  const out = moved.map((id) => takeOut(source, graph, details, id, namespace));
  const taken = out.flatMap((o) => o.taken);
  if (namespace !== null) {
    const frame = graph.frames.find((f) => f.id === namespace);
    const block = lastBlock(details, namespace);
    if (!frame) return refuse(MISSING);
    if (!frame.place || !block) return refuse(IN_CODE);
    const lines = out.flatMap((o) => o.lines);
    return accept(
      ...deleteFrom(source, details, taken, block.key),
      insertInside(source, frame.place, lines),
    );
  }
  // 出したクラスは、入っていたいちばん外側の namespace のすぐ後に書く
  const outermost = (s: ClassStatement): ClassStatement => {
    const parent = details.statements.find((o) => isNamespace(o) && o.key === s.parent);
    return parent ? outermost(parent) : s;
  };
  const after = Map.groupBy(
    out.filter((o) => o.lines.length > 0),
    ({ taken: [first] }) => (first ? outermost(first) : null),
  );
  const inserts = [...after].flatMap(([block, all]): TextEdit[] => {
    if (!block) return [];
    const at = lineEndAt(source, block.range.end);
    const eol = eolOf(source) + indentAt(source, block.range.start);
    const insert = all.flatMap((o) => o.lines.map((line) => eol + line)).join('');
    return [{ range: { start: at, end: at }, insert }];
  });
  return accept(...deleteFrom(source, details, taken, null), ...inserts);
}

function wrap(
  source: string,
  graph: FlowGraph,
  details: ClassDetails,
  { nodeIds, frameId, title: written }: Extract<GraphOperation, { kind: 'wrapNodes' }>,
): EditPlan {
  const title = normalizeLabel(written);
  if (title === '') return refuse(EMPTY);
  if (
    nodeIds.length === 0 ||
    nodeIds.some((id) => graph.nodes.find((n) => n.id === id)?.shape !== 'class')
  )
    return refuse(NOT_CLASSES);
  const around = new Set(nodeIds.map((id) => graph.frames.find((f) => f.nodeIds.includes(id))));
  if (around.size > 1)
    return refuse(
      text('Select only items in the same frame', '同じ枠の中にあるものだけを選んでください'),
    );
  const [parent] = around;
  const scattered = parent && scatteredClass(details, nodeIds, parent.id);
  if (scattered) return refuse(scattered);
  const name = [...(parent ? partsOf(parent.id) : []), frameId].join('.');
  if (graph.frames.some((f) => f.id === namespaceId(name))) return refuse(taken(frameId));
  const head = `namespace ${frameId}[${encodeLabel(title, true)}] {`;

  // 続けて宣言してあれば、その場で囲む
  const { statements } = details;
  const own = statements.filter((s) => s.kind === 'class' && nodeIds.includes(s.mention.id));
  const [first] = own;
  const last = own.at(-1);
  const start = first ? statements.indexOf(first) : -1;
  const isTidy =
    nodeIds.every((id) => classLines(details, id).length > 0) &&
    own.every((s, i) => {
      if (s.parent !== first?.parent || statements[start + i] !== s) return false;
      const before = own[i - 1];
      const between = before ? source.slice(before.range.end, s.range.start) : '';
      return between.replace(/%%[^\n]*/g, '').trim() === '';
    });
  if (first && last && isTidy)
    return accept(...wrapLines(source, first.range, last.range, head, '}'));

  const out = nodeIds.map((id) => {
    const o = takeOut(source, graph, details, id, null);
    const [line] = classLines(details, id);
    if (o.lines.length > 0) return o;
    const mention = line?.mention ?? graph.nodes.find((n) => n.id === id)?.mentions[0];
    const written = mention ? slice(source, mention.range).replace(/~.*$/, '') : id;
    return { ...o, lines: [`class ${written}`] };
  });
  const lines = [head, ...out.flatMap((o) => o.lines.map((line) => `  ${line}`)), '}'];
  if (parent) {
    const block = lastBlock(details, parent.id);
    if (!parent.place || !block) return refuse(IN_CODE);
    return accept(
      ...deleteFrom(
        source,
        details,
        out.flatMap((o) => o.taken),
        block.key,
      ),
      insertInside(source, parent.place, lines),
    );
  }
  const indent = graph.lastStatement ? indentAt(source, graph.lastStatement.start) : '  ';
  const added = appendLine(source, graph, lines.join(eolOf(source) + indent));
  return added ? accept(added) : refuse(MISSING);
}

const EMPTY = text('A label cannot be empty', 'ラベルを空にはできません');
const taken = (name: string) =>
  text(
    `Another namespace is already named ${name}. Change the name in the code first`,
    `${name} という namespace が、ほかにもあります。先にコードで名前を変えてください`,
  );

const inside = (graph: FlowGraph, frameId: string) =>
  graph.frames.find((f) => f.id === frameId)?.nodeIds ?? [];

/** `frameId` のほかの namespace にも書いたクラスがあれば、断る理由。 */
function scatteredClass(details: ClassDetails, ids: readonly string[], frameId: string) {
  const keys = new Set(
    details.statements.filter(isNamespace).flatMap((s) => (s.frameId === frameId ? [s.key] : [])),
  );
  const id = ids.find((id) =>
    classLines(details, id).some((s) => s.parent !== null && !keys.has(s.parent)),
  );
  return id === undefined
    ? null
    : text(
        `Class ${id} is also written in another namespace. Keep only one of them in the code first`,
        `クラス ${id} は、ほかの namespace にも書いてあります。先にコードで 1 つにまとめてください`,
      );
}

function unwrap(
  source: string,
  graph: FlowGraph,
  details: ClassDetails,
  frameId: string,
): EditPlan {
  const removed = partsOf(frameId).length - 1;
  const isInside = (id: string) => id === frameId || id.startsWith(`${frameId}.`);
  for (const { id } of graph.frames) {
    const next = idWithout(id, frameId);
    if (id === frameId || next === id) continue;
    if (graph.frames.some((f) => f.id === next && !isInside(f.id)))
      return refuse(taken(next?.slice(PREFIX.length) ?? ''));
  }
  const blocks = details.statements.filter(isNamespace);
  const scattered = scatteredClass(details, inside(graph, frameId), frameId);
  if (scattered) return refuse(scattered);
  const edits: TextEdit[] = [];
  for (const block of blocks) {
    if (!isInside(block.frameId)) continue;
    const written = slice(source, block.name);
    // `P.Q` のうち、外す名前がこの見出しに書いてあるか
    const parts = written.split('.');
    const at = removed - (partsOf(block.frameId).length - parts.length);
    if (at < 0) continue;
    if (parts.length > 1 || written.includes('`.') || /`[^`]*\.[^`]*`/.test(written)) {
      if (written.includes('`'))
        return refuse(
          text(
            'A name written with ` and . must be changed in the code',
            '` と . の両方を使った名前は、コードで変えてください',
          ),
        );
      const isLast = at === parts.length - 1;
      const { start } = block.name;
      const end = isLast && block.label ? block.label.end : block.name.end;
      edits.push({ range: { start, end }, insert: parts.toSpliced(at, 1).join('.') });
      continue;
    }
    const { header, close, last } = block;
    // 囲むためだけに書いた `class A` は、外側に宣言があれば要らない
    const loose = details.statements.flatMap((s) =>
      s.kind === 'class' &&
      s.parent === block.key &&
      isBare(source, s) &&
      block.parent === null &&
      classLines(details, s.mention.id).some(
        (o) => o.parent === null && o.range.start < s.range.start,
      )
        ? [s.range]
        : [],
    );
    const depth = last
      ? indentAt(source, last.start).length - indentAt(source, header.start).length
      : 0;
    const body = { start: header.end, end: close.start };
    edits.push(...removeLines(source, [header, ...loose, close], body, Math.max(0, depth)));
  }
  return accept(...edits);
}

// @trace SPEC-CLASS-012 SPEC-CLASS-013 SPEC-CLASS-014
/** クラス図の namespace についての操作を、本文の書き換えに変える。 */
export function planNamespaceEdit(
  source: string,
  graph: FlowGraph,
  details: ClassDetails,
  op: NamespaceOperation,
): EditPlan {
  if (op.kind === 'placeInNamespace') return placeIn(source, graph, details, op);
  if (op.kind === 'wrapNodes') return wrap(source, graph, details, op);
  const frame = graph.frames.find((f) => f.id === op.frameId);
  if (!frame) return refuse(MISSING);
  if (!frame.place) return refuse(IN_CODE);
  if (op.kind === 'removeFrame') return unwrap(source, graph, details, frame.id);
  const { title }: FramePlace = frame.place;
  if (title.kind === 'locked') return refuse(title.reason);
  const label = normalizeLabel(op.label);
  if (label === '') return refuse(EMPTY);
  if (label === frame.title) return accept();
  return accept({ range: title.range, insert: `[${encodeLabel(label, true)}]` });
}
