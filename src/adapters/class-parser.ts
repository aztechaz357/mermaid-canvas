import { type ClassMember as Member, parseClass } from '@mermaid-js/diagram-class/language';
import { mentionsIn } from '../domain/class-edit.ts';
import { outerFirst } from '../domain/frames.ts';
import type {
  AnnotationPlace,
  ChainMention,
  ClassBox,
  ClassMember,
  ClassStatement,
  FlowEdge,
  FlowGraph,
  FlowNode,
  Frame,
  FramePlace,
  LabelPlace,
  NodePosition,
  Note,
  Range,
} from '../domain/graph.ts';
import { namespaceId } from '../domain/namespace-edit.ts';
import { text } from '../domain/text.ts';
import { copyRange, lockedLabel, lockedNote, toNoteLabel, toPlainLabel } from './mermaid-text.ts';
import { paintReader } from './node-paint.ts';

type Result = ReturnType<typeof parseClass>;
type Statement = Result['ast']['children'][number];
type ClassNode = Result['model']['classes'][number];
type Relation = Extract<Statement, { type: 'Relation' }>;
type ClassStmt = Extract<Statement, { type: 'Class' }>;

/** 本文に書いた属性と操作の行と、`A : +x` と書いたときの文の全体。 */
type Lines = ReadonlyMap<string, { written: string; range: Range; statement: Range | null }>;

const ANNOTATION = /<<([^<>\r\n]*)>>/;

// @trace SPEC-CLASS-011
/** クラスごとの、種類を書いた場所。 */
function annotationsIn(source: string, statements: readonly Statement[]) {
  const places: Record<string, AnnotationPlace[]> = {};
  const add = (id: string, place: AnnotationPlace) => {
    places[id] = [...(places[id] ?? []), place];
  };
  /** `from` から `to` までの中の、はじめの `<<x>>` */
  const find = (from: number, to: number) => {
    const found = ANNOTATION.exec(source.slice(from, to));
    if (!found) return null;
    const start = from + found.index;
    const name = { start: start + 2, end: start + found[0].length - 2 };
    return { name, whole: { start, end: start + found[0].length } };
  };
  const read = (all: readonly Statement[]) => {
    for (const s of all) {
      if (s.type === 'Class') {
        const head = find(s.range.start, s.bodyRange?.start ?? s.range.end);
        if (head) {
          // 前の空白も一緒に消す
          const before = /[ \t]*$/.exec(source.slice(s.range.start, head.whole.start))?.[0] ?? '';
          const remove = { start: head.whole.start - before.length, end: head.whole.end };
          add(s.classId, { name: head.name, remove, kind: 'header' });
        }
        const body = s.bodyRange;
        if (body)
          for (const line of source.slice(body.start, body.end).matchAll(/^[ \t]*<<[^\r\n]*$/gm)) {
            const at = body.start + line.index;
            const found = find(at, at + line[0].length);
            if (found) add(s.classId, { name: found.name, remove: found.whole, kind: 'body' });
          }
      }
      const isAbout =
        s.type === 'Annotation' || (s.type === 'MemberStatement' && s.children.length === 1);
      if (isAbout) {
        const found = find(s.range.start, s.range.end);
        const id = s.children[0]?.classId;
        if (found && id)
          add(id, { name: found.name, remove: copyRange(s.range), kind: 'statement' });
      }
      if (s.type === 'Namespace') read(s.children);
    }
  };
  read(statements);
  return places;
}

// @trace SPEC-CLASS-009
function linesIn(source: string, statements: readonly Statement[]): Lines {
  const lines = new Map<string, { written: string; range: Range; statement: Range | null }>();
  // 解析器の `text` は文字参照を戻してあるので、本文から切り出す
  const add = ({ id, range }: { id: string; range: Range }, statement: Range | null) => {
    const written = source.slice(range.start, range.end).trim();
    lines.set(id, { written, range: copyRange(range), statement });
  };
  const read = (all: readonly Statement[]) => {
    for (const s of all) {
      if (s.type === 'Class') for (const m of s.children) add(m, null);
      if (s.type === 'MemberStatement' && s.children[1]) add(s.children[1], copyRange(s.range));
      if (s.type === 'Namespace') read(s.children);
    }
  };
  read(statements);
  return lines;
}

const NOWHERE: NodePosition = { value: null, blocks: [], mixed: false };
const LOOKS = { '': 'normal', '*': 'italic', $: 'underline' } as const;

/** 丸で書いたインターフェースを、クラスと区別できる ID にする。 */
const interfaceId = (ast: string) => ast.replace(/^i:/, '()');

/** `List~int~` を `List<int>` にする。組にならない `~` は、そのまま残す。 */
function readGenerics(written: string): string {
  let depth = 0;
  let isPaired = true;
  const replaced = written.replace(/~/g, (_, at: number) => {
    const opens = /[\p{L}\p{N}_]/u.test(written[at + 1] ?? '');
    depth += opens ? 1 : -1;
    if (depth < 0) isPaired = false;
    return opens ? '<' : '>';
  });
  return isPaired && depth === 0 ? replaced : written;
}

const NO_LINE = { written: '', range: { start: 0, end: 0 }, statement: null };

function toMember(m: Member & { readonly ast?: string }, lines: Lines): ClassMember {
  const parameters = m.kind === 'method' ? `(${m.parameters})` : '';
  const result = m.returnType ? ` : ${m.returnType}` : '';
  const shown = toPlainLabel(readGenerics(m.name.trim() + parameters + result));
  const id = m.ast ?? '';
  return {
    id,
    text: m.visibility + shown,
    look: LOOKS[m.classifier],
    ...(lines.get(id) ?? NO_LINE),
  };
}

type BoxParts = Pick<ClassNode, 'annotations' | 'type' | 'attributes' | 'methods'>;

const toBox = (c: BoxParts, lines: Lines = new Map()): ClassBox => ({
  annotation: toPlainLabel(c.annotations[0] ?? ''),
  type: toPlainLabel(c.type),
  attributes: c.attributes.map((m) => toMember(m, lines)),
  methods: c.methods.map((m) => toMember(m, lines)),
});

const bodyOf = (s: ClassStmt) =>
  s.bodyRange
    ? { range: copyRange(s.bodyRange), members: s.children.map((m) => copyRange(m.range)) }
    : null;

/** `style A` や `cssClass "A,B"` の、ID の並び。 */
const REFERENCE = /^(?:style|click|link|callback|cssClass)\s+"?([^\s",]+(?:\s*,\s*[^\s",]+)*)/;

function notesIn(statements: readonly Statement[]): Extract<Statement, { type: 'Note' }>[] {
  return statements.flatMap((s) => {
    if (s.type === 'Note') return [s];
    return s.type === 'Namespace' ? notesIn(s.children) : [];
  });
}

// @trace SPEC-NOTE-001
function toNotes({ model, ast }: Result): Map<string, Note> {
  const written = new Map(notesIn(ast.children).map((n) => [n.id, n]));
  const classes = new Set(model.classes.map((c) => c.id));
  return new Map(
    model.notes.flatMap((n): [string, Note][] => {
      const statement = written.get(n.ast);
      if (!statement) return [];
      const name = n.class?.replace(/~.*$/, '');
      const note: Note = {
        id: n.ast,
        label: toNoteLabel(n.text),
        // 本文のどこにもないクラスへのメモには、Mermaid は線を引かない
        targets: name !== undefined && classes.has(name) ? [name] : [],
        side: 'left',
        parent: n.parent === undefined ? null : namespaceId(n.parent),
        range: copyRange(statement.range),
        place: lockedNote(n.markdown === true || /^`[\s\S]*`$/.test(n.text), n.text) ?? {
          kind: 'place',
          range: copyRange(statement.text.range),
          before: '',
          after: '',
        },
      };
      return [[n.ast, note]];
    }),
  );
}

function readStatements(
  source: string,
  { ast }: Result,
  notes: ReadonlyMap<string, Note>,
): ClassStatement[] {
  const toMention = (end: Relation['children'][number]): ChainMention => {
    const range = copyRange(end.range);
    const id = end.type === 'ClassRef' ? end.classId : interfaceId(end.id);
    return { id, range, idRange: range };
  };
  const read = (
    statements: readonly Statement[],
    parent: string | null,
    outer = '',
  ): ClassStatement[] =>
    statements.flatMap((s): ClassStatement[] => {
      const base = { range: copyRange(s.range), parent };
      switch (s.type) {
        case 'Class': {
          const range = copyRange(s.nameRange);
          const mention = { id: s.classId, range, idRange: range };
          const label = s.label ? copyRange(s.label.range) : null;
          return [{ ...base, kind: 'class', mention, label, body: bodyOf(s) }];
        }
        case 'Relation': {
          const [from, to] = s.children.map(toMention);
          if (!from || !to) return [];
          const startLabel = s.startLabel ? copyRange(s.startLabel.range) : null;
          const endLabel = s.endLabel ? copyRange(s.endLabel.range) : null;
          return [{ ...base, kind: 'relation', edgeId: s.id, from, to, startLabel, endLabel }];
        }
        case 'MemberStatement':
          return [{ ...base, kind: 'member', mention: toMention(s.children[0]) }];
        case 'Note': {
          const note = notes.get(s.id);
          const target = s.children[0]?.classId ?? null;
          return [{ ...base, kind: 'about', target, ...(note ? { note } : {}) }];
        }
        case 'Annotation':
          return [{ ...base, kind: 'about', target: s.children[0]?.classId ?? null }];
        case 'ClassRef':
          return [{ ...base, kind: 'about', target: s.classId }];
        case 'Namespace': {
          const { start, end } = base.range;
          const [head = '', written = ''] =
            /^namespace\s+((?:`[^`]*`|[^\s{[`])+)/i.exec(source.slice(start, end)) ?? [];
          const path = outer + written.replaceAll('`', '');
          const label = s.label ? copyRange(s.label.range) : null;
          const nameEnd = start + head.length;
          const last = s.children.at(-1);
          return [
            {
              ...base,
              ...{ kind: 'namespace', key: s.id, frameId: namespaceId(path), label },
              name: { start: nameEnd - written.length, end: nameEnd },
              header: { start, end: source.indexOf('{', label?.end ?? nameEnd) + 1 },
              close: { start: end - 1, end },
              last: last ? copyRange(last.range) : null,
            },
            ...read(s.children, s.id, `${path}.`),
          ];
        }
        case 'Style':
        case 'CssClass':
        case 'Click': {
          const written = source.slice(base.range.start, base.range.end);
          const [whole, targets] = REFERENCE.exec(written) ?? [];
          if (whole === undefined || targets === undefined) return [];
          const end = base.range.start + whole.length;
          return [{ ...base, kind: 'reference', targets: { start: end - targets.length, end } }];
        }
        default:
          return [];
      }
    });
  return read(ast.children, null);
}

/** 図から変えられる枠の場所。ほかの名前の一部としてだけ書いた namespace では `null` */
function toFramePlace(
  statements: readonly ClassStatement[],
  frameId: string,
  written: string,
): FramePlace | null {
  const own = statements.flatMap((s) =>
    s.kind === 'namespace' && s.frameId === frameId ? [s] : [],
  );
  const block = own.at(-1);
  if (!block) return null;
  // 表示名を何か所にも書くと、最後のものが使われる
  const labeled = own.findLast((s) => s.label) ?? block;
  const range = labeled.label ?? { start: labeled.name.end, end: labeled.name.end };
  return {
    header: block.header,
    close: block.close,
    directions: [],
    last: block.last,
    title: (labeled.label && lockedNote(/^`[\s\S]*`$/.test(written), written)) ?? {
      kind: 'place',
      range,
      before: '',
      after: '',
    },
  };
}

function toLabelPlace(node: ClassNode, statements: readonly ClassStatement[]): LabelPlace {
  const own = statements.flatMap((s) =>
    s.kind === 'class' && s.mention.id === node.id ? [s] : [],
  );
  // 表示名を 2 か所に書くと、後のほうが使われる
  const written = own.findLast((s) => s.label)?.label;
  if (!written) return { kind: 'absent', insertAt: own[0]?.mention.range.end ?? 0 };
  const isMarkdown = node.markdown === true || /^`[\s\S]*`$/.test(node.label);
  return lockedLabel(isMarkdown, node.label) ?? { kind: 'written', range: written };
}

function toEdges({ model, ast }: Result): FlowEdge[] {
  const interfaces = new Map(model.interfaces.map((i) => [i.id, interfaceId(i.ast)]));
  const idOf = ({ id, type }: Result['model']['relations'][number]['start']) =>
    (type === 'lollipop' ? interfaces.get(id) : undefined) ?? id;
  // Mermaid は、`none` と書いた多重度を出さない
  const textOf = (written = '') => (written === 'none' ? '' : toPlainLabel(written));
  return model.relations.flatMap((r): FlowEdge[] => {
    const s = ast.children.find((c): c is Relation => c.type === 'Relation' && c.id === r.ast);
    if (!s) return [];
    // 文字を消すと、前の空白も消えるようにする
    const start = s.children[1].range.end;
    const dotted = r.line === 'dotted';
    return [
      {
        id: r.ast,
        from: idOf(r.start),
        to: idOf(r.end),
        label: toPlainLabel(r.label ?? ''),
        kind: dotted ? 'dottedLine' : 'line',
        labelPlace: s.label
          ? (lockedLabel(false, r.label ?? '') ?? {
              kind: 'written',
              range: { start, end: s.range.end },
            })
          : { kind: 'absent', insertAt: s.range.end },
        arrowRange: copyRange(s.arrowRange),
        relation: {
          start: r.start.type,
          end: r.end.type,
          dotted,
          startText: textOf(r.start.multiplicity),
          endText: textOf(r.end.multiplicity),
        },
      },
    ];
  });
}

/** 書き換えても変わらないはずの、クラスの性質。属性・操作・種類・型引数は、操作によって変わるので別に見る */
function toTrait(c: Partial<ClassNode>): string {
  return JSON.stringify([
    (c.classes ?? []).filter((name) => name !== 'default'),
    c.styles ?? [],
    [c.link ?? '', c.linkTarget ?? '', c.tooltip ?? ''],
  ]);
}

function toGraph(source: string, result: Result): FlowGraph {
  const { model, ast } = result;
  const notes = toNotes(result);
  const statements = readStatements(source, result, notes);
  const mentions = statements.flatMap(mentionsIn);
  const mentionsOf = (id: string) => mentions.filter((m) => m.id === id);
  const lines = linesIn(source, ast.children);
  const parents = new Map(model.classes.map((c) => [c.id, c.parent]));
  const placeOf = (frameId: string, written: string) => {
    const place = toFramePlace(statements, frameId, written);
    return place ? { place } : {};
  };
  const frames = outerFirst(
    model.namespaces.map(
      (n): Frame => ({
        id: namespaceId(n.id),
        kind: 'namespace',
        title: toPlainLabel(n.label),
        parent: n.parent === undefined ? null : namespaceId(n.parent),
        // 何か所にも書いたクラスは、最後の namespace に入る
        nodeIds: n.classes.filter((id) => parents.get(id) === n.id),
        direction: null,
        ...placeOf(namespaceId(n.id), n.label),
      }),
    ),
  );
  const colors = paintReader(model.styleClasses);
  const classes = model.classes.map(
    (c): FlowNode => ({
      id: c.id,
      label: toPlainLabel(c.label),
      shape: 'class',
      labelPlace: toLabelPlace(c, statements),
      position: NOWHERE,
      mentions: mentionsOf(c.id),
      classBox: toBox(c, lines),
      ...colors.paint(c.classes, c.styles),
    }),
  );
  const interfaces = model.interfaces.map((i): FlowNode => {
    const id = interfaceId(i.ast);
    const reason = text(
      'Change the name of an interface written with () in the code',
      '() で書いたインターフェースの名前は、コードで変えてください',
    );
    return {
      id,
      label: toPlainLabel(i.label),
      shape: 'other',
      labelPlace: { kind: 'locked', reason },
      position: NOWHERE,
      mentions: mentionsOf(id),
    };
  });

  const header = ast.children.find((s) => s.type === 'Header');
  const last = ast.children.findLast((s) => s.type !== 'Header');
  const blank = { annotations: [], type: '', attributes: [], methods: [] };
  return {
    direction: model.direction,
    nodes: [...classes, ...interfaces],
    edges: toEdges(result),
    frames,
    statements: [],
    notes: [...notes.values()],
    ...colors.unpainted(),
    classes: {
      statements,
      traits: Object.fromEntries(model.classes.map((c) => [c.id, toTrait(c)])),
      annotations: annotationsIn(source, ast.children),
      annotationNames: Object.fromEntries(model.classes.map((c) => [c.id, c.annotations])),
      blankTrait: toTrait(blank),
    },
    lastStatement: last ? copyRange(last.range) : null,
    header: header ? copyRange(header.range) : null,
  };
}

// @trace SPEC-CLASS-001 SPEC-CLASS-002
/** クラス図を、フローチャートと同じ図のモデルにする。 */
export function parseClassDiagram(source: string) {
  const result = parseClass(source);
  const graph = toGraph(source, result);
  // 見出しだけの本文は Mermaid では誤りになるが、図からはじめのクラスを足せるようにする
  const isEmpty = graph.header && source.slice(graph.header.end).trim() === '';
  const diagnostics = isEmpty
    ? result.diagnostics.map((d) => ({ ...d, severity: 'warning' as const }))
    : result.diagnostics;
  return { graph, diagnostics };
}
