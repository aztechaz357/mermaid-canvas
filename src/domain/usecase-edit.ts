import { appendLine, lineEndAt } from './append-line.ts';
import type {
  FlowEdge,
  FlowGraph,
  Range,
  UsecaseArrow,
  UsecaseDetails,
  UsecaseMention,
  UsecaseStatement,
} from './graph.ts';
import { insertInside } from './group-edit.ts';
import { encodeLabel, normalizeLabel } from './label.ts';
import type { EditPlan, GraphOperation } from './plan-edit.ts';
import { type Text, text } from './text.ts';
import { deleteStatement, eolOf, indentAt, removeLines, type TextEdit } from './text-edit.ts';

export type UsecaseOperation =
  /** 線の種類を変える */
  | {
      readonly kind: 'setUsecaseArrow';
      readonly edgeId: string;
      readonly arrow: UsecaseArrow;
    }
  /** 境界に入れる。`boundary` が `null` なら外へ出す */
  | {
      readonly kind: 'placeInBoundary';
      readonly nodeIds: readonly string[];
      readonly boundary: string | null;
    };

const refuse = (reason: Text): EditPlan => ({ ok: false, reason });
const accept = (...edits: TextEdit[]): EditPlan => ({ ok: true, edits });

const MISSING = text('This is not in the code', '本文にありません');
/** 引用符で囲まないと、名前として読まれない言葉 */
const KEYWORDS = new Set(
  'actor end note for json class classDef style direction systemBoundary include extend LR RL TB TD BT package'.split(
    ' ',
  ),
);
const EMPTY = text('A label cannot be empty', 'ラベルを空にはできません');
const BOUNDARY_IN_CODE = text(
  'Change this boundary in the code, because it is written in two places or its first line is split',
  '2 か所に書いた境界や、見出しが何行にもなる境界は、コードで変えてください',
);

/** 消すものを使っている文があれば、対象と行を示して断る。 */
function referenceTo(
  source: string,
  { statements }: UsecaseDetails,
  names: ReadonlyMap<string, string>,
): EditPlan | null {
  for (const s of statements) {
    if (s.kind !== 'reference') continue;
    const used = s.targets.find((id) => names.has(id));
    if (used === undefined) continue;
    const line = source.slice(0, s.range.start).split('\n').length;
    const name = names.get(used) ?? used;
    return refuse(
      text(
        `"${name}" is used by ${s.word} on line ${line}. Change that line in the code first`,
        `「${name}」は、${line} 行目の ${s.word} で使われています。先にコードでその行を直してください`,
      ),
    );
  }
  return null;
}

const mentionsOf = (statements: readonly UsecaseStatement[]) =>
  statements.flatMap((s) => s.mentions);
const slice = (source: string, { start, end }: Range) => source.slice(start, end);

function rename(source: string, graph: FlowGraph, details: UsecaseDetails, id: string, to: string) {
  const node = graph.nodes.find((n) => n.id === id);
  if (!node) return refuse(MISSING);
  if (node.labelPlace.kind === 'locked') return refuse(node.labelPlace.reason);
  const label = normalizeLabel(to);
  if (label === '') return refuse(EMPTY);
  if (label === node.label) return accept();
  const own = mentionsOf(details.statements).filter((m) => m.id === id);
  // 何か所かで宣言していれば、名前をそろえないと誤りになる
  const declared = own.filter((m) => m.declares);
  const places = declared.length > 0 ? declared : own.slice(0, 1);
  if (KEYWORDS.has(id) && places.some((m) => !m.label))
    return refuse(
      text(
        `"${id}" is a Mermaid keyword, so it cannot have a separate label. Change its ID in the code`,
        `「${id}」は Mermaid の予約語なので、別の名前を付けられません。コードで ID を変えてください`,
      ),
    );
  const [open, close] = node.shape === 'rectangle' ? ['[', ']'] : ['(', ')'];
  return accept(
    ...places.map((m): TextEdit => {
      if (m.label)
        return { range: m.label, insert: encodeLabel(label, source[m.label.start] === '"') };
      const written = open + encodeLabel(label, true) + close;
      // 引用符だけの名前には続けて書けないので、同じ ID の書き方にする
      if (source[m.name.start] === '"') return { range: m.name, insert: id + written };
      return { range: { start: m.name.end, end: m.name.end }, insert: written };
    }),
  );
}

/** 線の記号。`label` は、引用符も含めて書いたとおりの文字 */
function writeArrow(arrow: UsecaseArrow, label: string, length: number): string {
  const line = '-'.repeat(length + 1);
  const join = (left: string, right: string, plain: string) =>
    label === '' ? plain : `${left} ${label} ${right}`;
  switch (arrow) {
    case 'point':
      return join('--', `${line}>`, `${line}>`);
    case 'line':
      return join('--', line, line);
    case 'reversedPoint':
      return join('<--', line, `<${line}`);
    case 'circle':
      return join('--', '--o', '--o');
    case 'cross':
      return join('--', '--x', '--x');
    case 'reversedCircle':
      return join('o--', '--', 'o--');
    case 'reversedCross':
      return join('x--', '--', 'x--');
    case 'include':
    case 'extend':
      return `..> : ${arrow}`;
    case 'generalization':
      return '--|>';
  }
}

/** 線の記号を書き直す。名前とくっついていれば、空白を足す。 */
function rewriteArrow(source: string, { arrowRange }: FlowEdge, written: string): EditPlan {
  const before = /[\s@]/.test(source[arrowRange.start - 1] ?? ' ') ? '' : ' ';
  const after = /\s/.test(source[arrowRange.end] ?? ' ') ? '' : ' ';
  return accept({ range: arrowRange, insert: before + written + after });
}

function setArrow(source: string, graph: FlowGraph, edge: FlowEdge, arrow: UsecaseArrow) {
  if (edge.usecase?.arrow === arrow) return accept();
  const [from, to] = [edge.from, edge.to].map(
    (id) => graph.nodes.find((n) => n.id === id)?.shape === 'actor',
  );
  const isRelated = arrow === 'include' || arrow === 'extend';
  if (isRelated && (from || to))
    return refuse(
      text(
        'Include and extend connect two use cases, not actors',
        '包含と拡張は、ユースケースどうしにだけ使えます',
      ),
    );
  if (arrow === 'generalization' && from !== to)
    return refuse(
      text(
        'Generalization connects two actors or two use cases',
        '汎化は、アクターどうしか、ユースケースどうしにだけ使えます',
      ),
    );
  const { labelPlace: place, label } = edge;
  const isLabelled = label !== '' && place.kind !== 'absent' && !isFixed(edge);
  if (isLabelled && (isRelated || arrow === 'generalization'))
    return refuse(
      text(
        'This kind of line cannot have text. Clear the text of the line first',
        'この種類の線には文字を付けられません。先に線の文字を消してください',
      ),
    );
  if (isLabelled && place.kind === 'locked') return refuse(place.reason);
  const written = isLabelled && place.kind === 'written' ? slice(source, place.range) : '';
  return rewriteArrow(source, edge, writeArrow(arrow, written, edge.length ?? 1));
}

const isFixed = ({ usecase }: FlowEdge) =>
  usecase?.arrow === 'include' ||
  usecase?.arrow === 'extend' ||
  usecase?.arrow === 'generalization';

function relabel(source: string, edge: FlowEdge, to: string): EditPlan {
  const { labelPlace: place, usecase } = edge;
  if (place.kind === 'locked') return refuse(place.reason);
  if (!usecase) return refuse(MISSING);
  const label = normalizeLabel(to);
  if (label === edge.label) return accept();
  if (place.kind === 'written' && label !== '')
    return accept({
      range: place.range,
      insert: encodeLabel(label, source[place.range.start] === '"'),
    });
  const written = label === '' ? '' : encodeLabel(label, true);
  return rewriteArrow(source, edge, writeArrow(usecase.arrow, written, edge.length ?? 1));
}

function remove(
  source: string,
  graph: FlowGraph,
  details: UsecaseDetails,
  op: Extract<GraphOperation, { kind: 'remove' }>,
): EditPlan {
  const gone = new Set(op.nodeIds);
  const edges = graph.edges.filter(
    (e) => op.edgeIds.includes(e.id) || gone.has(e.from) || gone.has(e.to),
  );
  if (
    op.nodeIds.some((id) => !graph.nodes.some((n) => n.id === id)) ||
    op.edgeIds.some((id) => !graph.edges.some((e) => e.id === id))
  )
    return refuse(MISSING);
  const names = new Map([
    ...graph.nodes.filter((n) => gone.has(n.id)).map((n) => [n.id, n.label] as const),
    ...edges.flatMap(({ usecase }) =>
      usecase?.name ? [[usecase.name, usecase.name] as const] : [],
    ),
  ]);
  const refused = referenceTo(source, details, names);
  if (refused) return refused;

  const edgeIds = new Set(edges.map((e) => e.id));
  const isGone = (s: UsecaseStatement) =>
    s.kind === 'relation'
      ? edgeIds.has(s.edgeId)
      : s.kind === 'declare' && s.mentions.some((m) => gone.has(m.id));
  const rest = mentionsOf(details.statements.filter((s) => !isGone(s)));
  const removed = details.statements.filter(isGone);
  /** 消す行にしか書かれていない相手は、その行に残す */
  const kept = new Set<UsecaseMention>();
  for (const id of new Set(mentionsOf(removed).map((m) => m.id))) {
    if (gone.has(id)) continue;
    const here = mentionsOf(removed).filter((m) => m.id === id);
    const declared = here.find((m) => m.declares);
    const others = rest.filter((m) => m.id === id);
    const [first] = here;
    if (declared && !others.some((m) => m.declares)) kept.add(declared);
    else if (first && others.length === 0) kept.add(first);
  }
  return accept(
    ...removed.map((s): TextEdit => {
      const lines = s.mentions.filter((m) => kept.has(m)).map((m) => slice(source, m.range));
      if (lines.length === 0) return deleteStatement(source, s.range);
      const eol = eolOf(source) + indentAt(source, s.range.start);
      return { range: s.range, insert: lines.join(eol) };
    }),
  );
}

/** 境界の中に書く行と、そのために消す行。 */
function takeOut(source: string, graph: FlowGraph, { statements }: UsecaseDetails, id: string) {
  const own = statements.filter((s) => s.kind === 'declare' && s.mentions[0]?.id === id);
  const lines = [...new Set(own.map((s) => slice(source, s.range)))];
  const edits = own.map((s) => deleteStatement(source, s.range));
  const others = mentionsOf(statements.filter((s) => !own.includes(s))).filter((m) => m.id === id);
  if (lines.length > 0) return { lines, edits, others };
  const declared = others.find((m) => m.declares) ?? others[0];
  const isActor = graph.nodes.find((n) => n.id === id)?.shape === 'actor';
  const written = declared ? slice(source, declared.range) : id;
  const line = isActor && !/^actor\s/.test(written) ? `actor ${written}` : written;
  return { lines: [line], edits, others };
}

function place(
  source: string,
  graph: FlowGraph,
  details: UsecaseDetails,
  { nodeIds, boundary }: Extract<UsecaseOperation, { kind: 'placeInBoundary' }>,
): EditPlan {
  const parentOf = (id: string) => graph.frames.find((f) => f.nodeIds.includes(id));
  const moved = nodeIds.filter((id) => (parentOf(id)?.id ?? null) !== boundary);
  if (moved.some((id) => !graph.nodes.some((n) => n.id === id))) return refuse(MISSING);
  if (moved.length === 0) return accept();
  if (boundary !== null) {
    const to = graph.frames.find((f) => f.id === boundary);
    if (!to) return refuse(MISSING);
    if (!to.place) return refuse(BOUNDARY_IN_CODE);
    const taken = moved.map((id) => takeOut(source, graph, details, id));
    const lines = taken.flatMap((t) => t.lines);
    return accept(...taken.flatMap((t) => t.edits), insertInside(source, to.place, lines));
  }
  // 出したものは、入っていた境界のすぐ後に書く
  const edits: TextEdit[] = [];
  for (const frame of new Set(moved.map(parentOf))) {
    if (!frame?.place) return refuse(BOUNDARY_IN_CODE);
    const taken = moved
      .filter((id) => frame.nodeIds.includes(id))
      .map((id) => ({ id, ...takeOut(source, graph, details, id) }));
    // 線の端にも書いてあれば、名前だけの行は要らない
    const lines = taken.flatMap(({ lines, others }) =>
      lines.filter((l) => !others.some((m) => slice(source, m.name) === l)),
    );
    const { close } = frame.place;
    const at = lineEndAt(source, close.end);
    const eol = eolOf(source) + indentAt(source, close.start);
    edits.push(...taken.flatMap((t) => t.edits));
    if (lines.length > 0)
      edits.push({ range: { start: at, end: at }, insert: lines.map((l) => eol + l).join('') });
  }
  return accept(...edits);
}

// @trace SPEC-USECASE-003 SPEC-USECASE-004 SPEC-USECASE-005 SPEC-USECASE-006
export function planUsecaseEdit(
  source: string,
  graph: FlowGraph,
  details: UsecaseDetails,
  op: GraphOperation,
): EditPlan {
  const append = (statement: string): EditPlan => {
    const edit = appendLine(source, graph, statement);
    return edit ? accept(edit) : refuse(MISSING);
  };
  const isUsed = (id: string) => [...graph.nodes, ...graph.frames].some((n) => n.id === id);
  const used = (id: string) =>
    refuse(text(`The ID ${id} is already used`, `ID ${id} は、もう使われています`));
  switch (op.kind) {
    case 'addNode': {
      if (isUsed(op.nodeId)) return used(op.nodeId);
      const label = normalizeLabel(op.label);
      if (label === '') return refuse(EMPTY);
      const name = encodeLabel(label, true);
      const line =
        op.shape === 'actor'
          ? `actor ${op.nodeId}(${name})`
          : op.shape === 'circle'
            ? `${op.nodeId}(${name})`
            : op.shape === 'rectangle'
              ? `${op.nodeId}[${name}]`
              : null;
      if (line === null)
        return refuse(
          text(
            'This shape cannot be added to a use case diagram',
            'ユースケース図には、この形を足せません',
          ),
        );
      if (op.parent === undefined) return append(line);
      const frame = graph.frames.find((f) => f.id === op.parent);
      if (!frame) return refuse(MISSING);
      return frame.place
        ? accept(insertInside(source, frame.place, [line]))
        : refuse(BOUNDARY_IN_CODE);
    }
    case 'renameLabel':
      return rename(source, graph, details, op.nodeId, op.label);
    case 'connect': {
      if (op.from === op.to)
        return refuse(text('An element cannot be connected to itself', '自分自身にはつなげません'));
      const mentions = mentionsOf(details.statements);
      const [from, to] = [op.from, op.to].map((id) => mentions.find((m) => m.id === id));
      if (!from || !to) return refuse(MISSING);
      return append(`${slice(source, from.name)} --> ${slice(source, to.name)}`);
    }
    case 'setUsecaseArrow':
    case 'relabelEdge': {
      const edge = graph.edges.find((e) => e.id === op.edgeId);
      if (!edge) return refuse(MISSING);
      return op.kind === 'relabelEdge'
        ? relabel(source, edge, op.label)
        : setArrow(source, graph, edge, op.arrow);
    }
    case 'remove':
      return remove(source, graph, details, op);
    case 'placeInBoundary':
      return place(source, graph, details, op);
    case 'wrapNodes': {
      if (isUsed(op.frameId)) return used(op.frameId);
      const title = normalizeLabel(op.title);
      if (title === '') return refuse(EMPTY);
      if (op.nodeIds.some((id) => graph.frames.some((f) => f.nodeIds.includes(id))))
        return refuse(
          text(
            'Boundaries are only one level deep. Move the items out of their boundary first',
            '境界は 1 段だけです。先に、今の境界から出してください',
          ),
        );
      const taken = op.nodeIds.map((id) => takeOut(source, graph, details, id));
      const eol =
        eolOf(source) + (graph.lastStatement ? indentAt(source, graph.lastStatement.start) : '  ');
      const added = appendLine(
        source,
        graph,
        [
          `systemBoundary ${op.frameId}[${encodeLabel(title, true)}]`,
          ...taken.flatMap((t) => t.lines.map((l) => `  ${l}`)),
          'end',
        ].join(eol),
      );
      return added ? accept(...taken.flatMap((t) => t.edits), added) : refuse(MISSING);
    }
    case 'relabelFrame':
    case 'removeFrame': {
      const frame = graph.frames.find((f) => f.id === op.frameId);
      if (!frame) return refuse(MISSING);
      if (!frame.place) return refuse(BOUNDARY_IN_CODE);
      const { header, close, last, title } = frame.place;
      if (op.kind === 'removeFrame') {
        const depth = last
          ? indentAt(source, last.start).length - indentAt(source, header.start).length
          : 0;
        const body = { start: header.end, end: close.start };
        return (
          referenceTo(source, details, new Map([[frame.id, frame.title]])) ??
          accept(...removeLines(source, [header, close], body, Math.max(0, depth)))
        );
      }
      if (title.kind === 'locked') return refuse(title.reason);
      const label = normalizeLabel(op.label);
      if (label === '') return refuse(EMPTY);
      if (label === frame.title) return accept();
      const isQuoted = title.before !== '' || source[title.range.start] === '"';
      return accept({
        range: title.range,
        insert: title.before + encodeLabel(label, isQuoted) + title.after,
      });
    }
    default:
      return refuse(
        text(
          'This cannot be changed in a use case diagram',
          'ユースケース図では、この操作は使えません',
        ),
      );
  }
}
