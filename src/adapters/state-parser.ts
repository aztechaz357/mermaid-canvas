import {
  parseState,
  type StateDocument,
  type StateKind,
  type StateNoteStmt,
  type StateRegionNode,
  type StateStmt,
} from '@mermaid-js/diagram-state/language';
import { outerFirst } from '../domain/frames.ts';
import type {
  ChainMention,
  FlowEdge,
  FlowGraph,
  FlowNode,
  Frame,
  FramePlace,
  LabelPlace,
  NodeShape,
  Note,
  Range,
  StateStatement,
  TextPlace,
} from '../domain/graph.ts';
import { text } from '../domain/text.ts';
import { eolOf, indentAt } from '../domain/text-edit.ts';
import {
  copyRange,
  framePlace,
  lockedLabel,
  lockedNote,
  toNoteLabel,
  toPlainLabel,
} from './mermaid-text.ts';
import { paintReader } from './node-paint.ts';

type Result = ReturnType<typeof parseState>;
type StateNode = Result['model']['states'][number];
type Statement = StateDocument['children'][number] | StateRegionNode;

const SHAPES: Readonly<Partial<Record<StateKind, NodeShape>>> = {
  plain: 'rounded',
  choice: 'diamond',
  fork: 'bar',
  join: 'bar',
  start: 'start',
  end: 'end',
};

const REFERENCE = /^(?:style|class|click)\s+([^\s,]+(?:\s*,\s*[^\s,]+)*)/;

/** `state "文字" as A` か `A : 文字` の、文字の部分。 */
function descriptionRange(source: string, { range, nameRange }: StateStmt): Range | null {
  const quoted = /^state\s+"([^"]*)"\s*as\s+$/.exec(source.slice(range.start, nameRange.start));
  if (quoted) {
    const start = range.start + quoted[0].indexOf('"') + 1;
    return { start, end: start + (quoted[1]?.length ?? 0) };
  }
  const colon = /^(?:\s*:::\s*[^\s:]+)?\s*:\s*/.exec(source.slice(nameRange.end, range.end));
  return colon ? { start: nameRange.end + colon[0].length, end: range.end } : null;
}

const NOTE_HEAD = /^note\s+(?:left|right)\s+of\s+(?:"[^"]*"|\S+?)(?=\s*:|\s*$)/im;

/** メモの文字の場所。`A : 文字` の形と、`end note` までの行に書く形がある。 */
function notePlace(source: string, { start, end }: Range, label: string): TextPlace {
  const reason = text(
    'Change a note written this way in the code',
    'この書き方のメモは、コードで変えてください',
  );
  const written = source.slice(start, end);
  const head = NOTE_HEAD.exec(written)?.[0];
  if (head === undefined) return { kind: 'locked', reason };
  const locked = lockedNote(false, label);
  if (locked) return locked;
  const body = written.slice(head.length);
  const at = start + head.length;

  const lines = /^([ \t]*\r?\n)([\s\S]*?)[ \t]*end note$/i.exec(body);
  if (lines) {
    const [, first = '', content = ''] = lines;
    if (/^[ \t]*%%/m.test(content))
      return {
        kind: 'locked',
        reason: text(
          'This note contains a comment, so change it in the code',
          'コメントの入ったメモは、コードで変えてください',
        ),
      };
    const eol = eolOf(source);
    const from = at + first.length;
    if (content.trim() === '') {
      const before = `${indentAt(source, start)}  `;
      const range = { start: from, end: from };
      return { kind: 'place', range, before, after: eol, lineBreak: eol + before };
    }
    const textStart = from + content.length - content.trimStart().length;
    const range = { start: textStart, end: from + content.trimEnd().length };
    const lineBreak = eol + indentAt(source, textStart);
    return { kind: 'place', range, before: '', after: '', lineBreak };
  }
  const colon = /^\s*:\s*/.exec(body)?.[0] ?? '';
  // `A:文字` と詰めると、Mermaid は文字を読まない。書き直すときに、間を空ける
  return label === ''
    ? { kind: 'place', range: { start: at, end }, before: ' : ', after: '' }
    : { kind: 'place', range: { start: at + colon.length, end }, before: '', after: '' };
}

function notesIn(statements: readonly Statement[]): StateNoteStmt[] {
  return statements.flatMap((s) => {
    if (s.type === 'Note') return [s];
    return s.type === 'Composite' || s.type === 'Region' ? notesIn(s.children) : [];
  });
}

// @trace SPEC-NOTE-001
/** 図に出るメモ。付いた相手のないものは出ない。 */
function toNotes(source: string, { model, ast }: Result): Map<string, Note> {
  const states = new Map(model.states.map((s) => [s.id, s]));
  const ranges = new Map(
    notesIn(ast.children).map((n): [string, Range] => [n.id, copyRange(n.range)]),
  );
  return new Map(
    model.notes.flatMap((n): [string, Note][] => {
      const [target, range] = [states.get(n.target), ranges.get(n.ast)];
      if (!target || !range) return [];
      const note: Note = {
        id: n.ast,
        label: toNoteLabel(n.text),
        targets: [n.target],
        side: n.side === 'left' ? 'left' : 'right',
        parent: target.parent ?? null,
        range,
        place: notePlace(source, range, n.text),
      };
      return [[n.ast, note]];
    }),
  );
}

function readStatements(
  source: string,
  { model, ast }: Result,
  notes: ReadonlyMap<string, Note>,
): StateStatement[] {
  const ids = new Map(model.states.map((s) => [s.ast as string, s.id]));
  const toMention = ({ id, name, range, nameRange }: StateStmt): ChainMention => ({
    // 2 回目からは `n:A@2` のように番号が付く
    id: ids.get(id.replace(/@\d+$/, '')) ?? name,
    range: copyRange(range),
    idRange: copyRange(nameRange),
  });
  const edgeIds = new Set(model.transitions.map((t) => t.ast as string));

  const read = (statements: readonly Statement[], parent: string | null): StateStatement[] =>
    statements.flatMap((s): StateStatement[] => {
      const range = copyRange(s.range);
      switch (s.type) {
        case 'State':
          return [
            {
              kind: 'state',
              range,
              parent,
              mention: toMention(s),
              description: descriptionRange(source, s),
            },
          ];
        case 'Transition': {
          const [from, to] = s.children;
          if (!edgeIds.has(s.id)) return [];
          return [
            {
              kind: 'transition',
              range,
              parent,
              edgeId: s.id,
              from: toMention(from),
              to: toMention(to),
            },
          ];
        }
        case 'Note':
          return [{ kind: 'note', range, parent, target: s.target, note: notes.get(s.id) ?? null }];
        case 'Composite':
          return read(s.children, s.name);
        case 'Region':
          return read(s.children, parent);
        case 'Class':
        case 'Style':
        case 'Click': {
          const [whole, targets] = REFERENCE.exec(source.slice(range.start, range.end)) ?? [];
          if (whole === undefined || targets === undefined) return [];
          const end = range.start + whole.length;
          return [{ kind: 'reference', range, targets: { start: end - targets.length, end } }];
        }
        default:
          return [];
      }
    });
  return read(ast.children, null);
}

function toLabelPlace(
  source: string,
  state: StateNode,
  statements: readonly StateStatement[],
): LabelPlace {
  if (state.kind !== 'plain') {
    return {
      kind: 'locked',
      reason: text(
        'Start, end, choice, fork and join cannot have text',
        '開始・終了・分岐などには、文字を付けられません',
      ),
    };
  }
  if (state.descriptions.length > 1) {
    return {
      kind: 'locked',
      reason: text(
        'Change a state with two or more descriptions in the code',
        '説明が 2 つ以上ある状態は、コードで変えてください',
      ),
    };
  }
  const own = statements.filter((s) =>
    s.kind === 'state'
      ? s.mention.id === state.id
      : s.kind === 'transition' && (s.from.id === state.id || s.to.id === state.id),
  );
  for (const s of own) {
    if (s.kind === 'state' && s.description) {
      return (
        lockedLabel(Boolean(state.markdown?.length), state.descriptions[0] ?? '') ?? {
          kind: 'written',
          range: s.description,
        }
      );
    }
  }
  const alone = own.find((s) => s.kind === 'state');
  // 矢印より後に書いた `<<choice>>` は効かず、ふつうの状態になる。文字は足せない
  if (alone && source.slice(alone.range.start, alone.range.end).includes('<<')) {
    return {
      kind: 'locked',
      reason: text(
        'Change the text of a state written with << >> in the code',
        '<< >> の付いた状態の文字は、コードで変えてください',
      ),
    };
  }
  const place = alone ?? own[0];
  if (!place)
    return {
      kind: 'locked',
      reason: text(
        'Could not find where this state is written',
        'この状態の書かれた場所が分かりません',
      ),
    };
  return { kind: 'absent', insertAt: place.range.end };
}

type Composite = Extract<Statement, { type: 'Composite' }>;

function compositesIn(statements: readonly Statement[]): Composite[] {
  return statements.flatMap((s): Composite[] => {
    if (s.type === 'Composite') return [s, ...compositesIn(s.children)];
    return s.type === 'Region' ? compositesIn(s.children) : [];
  });
}

/** 入れ子の状態の書き方。`--` で区切ったものは扱わない。 */
function toPlace(
  source: string,
  { range, nameRange, children }: Composite,
  state: StateNode,
  statements: readonly StateStatement[],
): FramePlace | null {
  if (children.some((c) => c.type === 'Region')) return null;
  const place = framePlace(source, range, /^state(?:"[^"]*"|[^{"])*\{/i, '}', children);
  if (!place) return null;
  if (state.descriptions.length > 1) {
    const reason = text(
      'Change a state with two or more descriptions in the code',
      '説明が 2 つ以上ある状態は、コードで変えてください',
    );
    return { ...place, title: { kind: 'locked', reason } };
  }
  const locked = lockedLabel(Boolean(state.markdown?.length), state.descriptions[0] ?? '');
  if (locked?.kind === 'locked') return { ...place, title: locked };
  const quoted = /^state\s+"([^"]*)"/i.exec(source.slice(range.start, nameRange.start));
  if (quoted) {
    const end = range.start + quoted[0].length - 1;
    const title = { start: end - (quoted[1]?.length ?? 0), end };
    return { ...place, title: { kind: 'place', range: title, before: '', after: '' } };
  }
  for (const s of statements) {
    if (s.kind !== 'state' || s.mention.id !== state.id || !s.description) continue;
    return { ...place, title: { kind: 'place', range: s.description, before: '', after: '' } };
  }
  const at = { start: nameRange.start, end: nameRange.start };
  return { ...place, title: { kind: 'place', range: at, before: '"', after: '" as ' } };
}

function toGraph(source: string, result: Result): FlowGraph {
  const { model, ast } = result;
  const notes = toNotes(source, result);
  const statements = readStatements(source, result, notes);
  const composites = Map.groupBy(compositesIn(ast.children), (s) => s.name);
  const colors = paintReader(model.classes);
  const isFrame = (s: (typeof model.states)[number]) => s.kind === 'composite';
  const nodesIn = (id: string) =>
    model.states.filter((s) => !isFrame(s) && s.parent === id).map((s) => s.id);
  const frames = outerFirst([
    ...model.states.filter(isFrame).map((s): Frame => {
      const [block, ...others] = composites.get(s.id) ?? [];
      const place = block && others.length === 0 && toPlace(source, block, s, statements);
      return {
        id: s.id,
        kind: 'state',
        title: toPlainLabel(s.descriptions.length === 1 ? (s.descriptions[0] ?? '') : s.id),
        parent: s.parent ?? null,
        nodeIds: nodesIn(s.id),
        // 向きを書かない入れ子は、Mermaid では上から下になる
        direction: s.dir ?? 'TB',
        ...(place ? { place } : {}),
        ...colors.paint(s.classes, s.styles),
      };
    }),
    ...model.regions.map(
      (r): Frame => ({
        id: r.id,
        kind: 'region',
        title: '',
        parent: r.parent,
        nodeIds: nodesIn(r.id),
        direction: r.dir ?? null,
      }),
    ),
  ]);

  const nodes = model.states
    .filter((s) => !isFrame(s))
    .map((s): FlowNode => {
      const shape = SHAPES[s.kind] ?? 'other';
      const [title] = s.descriptions;
      return {
        id: s.id,
        // 説明が 2 つ以上あれば、Mermaid は 1 つの箱に並べる
        label:
          s.kind === 'plain' || shape === 'other'
            ? toPlainLabel(title ? s.descriptions.join('\n') : s.id)
            : '',
        shape,
        // 開始と終了の印は、いつも同じ色で描く
        ...(shape === 'start' || shape === 'end' ? {} : colors.paint(s.classes, s.styles)),
        labelPlace: toLabelPlace(source, s, statements),
        position: { value: null, blocks: [], mixed: false },
        mentions: statements
          .flatMap((statement) => {
            if (statement.kind === 'state') return [statement.mention];
            return statement.kind === 'transition' ? [statement.from, statement.to] : [];
          })
          .filter((m) => m.id === s.id),
      };
    });

  const edges = statements.flatMap((s): FlowEdge[] => {
    if (s.kind !== 'transition') return [];
    const transition = model.transitions.find((t) => t.ast === s.edgeId);
    if (!transition) return [];
    const colon = /^\s*:\s*/.exec(source.slice(s.to.range.end, s.range.end));
    const start = s.to.range.end + (colon?.[0].length ?? 0);
    return [
      {
        id: s.edgeId,
        from: transition.from,
        to: transition.to,
        label: toPlainLabel(transition.label),
        kind: 'arrow',
        labelPlace: colon
          ? (lockedLabel(false, transition.label) ?? {
              kind: 'written',
              range: { start, end: s.range.end },
            })
          : { kind: 'absent', insertAt: s.to.range.end },
        arrowRange: { start: s.from.range.end, end: s.to.range.start },
      },
    ];
  });

  const header = ast.children.find((s) => s.type === 'Header');
  const last = ast.children.findLast((s) => s.type !== 'Header');
  const { direction } = model;
  return {
    direction: direction === 'LR' || direction === 'RL' || direction === 'BT' ? direction : 'TB',
    nodes,
    edges,
    frames,
    statements: [],
    notes: [...notes.values()],
    ...colors.unpainted(),
    state: {
      statements,
      traits: Object.fromEntries(
        model.states.map((s) => [s.id, [s.parent ?? '', ...s.classes, ...s.styles].join('\n')]),
      ),
    },
    lastStatement: last ? copyRange(last.range) : null,
    header: header ? copyRange(header.range) : null,
  };
}

// @trace SPEC-STATE-001 SPEC-STATE-002
/** 状態遷移図を、フローチャートと同じ図のモデルにする。 */
export function parseStateDiagram(source: string) {
  const result = parseState(source);
  return { graph: toGraph(source, result), diagnostics: result.diagnostics };
}
